// Backoffice (feature 011, T011): generateSchema caches by `scope_type_role_user`, generates at most
// GRAPHQL_SCHEMA_GENERATION_MAX_CONCURRENT schemas at a time (the rest wait, errors reach the caller) and checks the
// cache again inside the queue (spec FR-044, FR-045). The admin schema is built for real from a SchemaBuilder schema,
// which also exercises read.ts, write.ts, get-types.ts and the system resolvers.
import { useEnv } from '@backoffice/env';
import { SchemaBuilder } from '@backoffice/schema-builder';
import { GraphQLInputObjectType, GraphQLSchema } from 'graphql';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchAllowedFieldMap } from '../../../permissions/modules/fetch-allowed-field-map/fetch-allowed-field-map.js';
import { fetchInconsistentFieldMap } from '../../../permissions/modules/fetch-inconsistent-field-map/fetch-inconsistent-field-map.js';
import type { GraphQLService } from '../index.js';
import { cache } from '../schema-cache.js';
import { sanitizeGraphqlSchema } from '../utils/sanitize-gql-schema.js';
import { generateSchema } from './index.js';

vi.mock('@backoffice/env', () => ({
	useEnv: vi.fn(() => ({ GRAPHQL_SCHEMA_GENERATION_MAX_CONCURRENT: 1, GRAPHQL_SCHEMA_CACHE_CAPACITY: 100 })),
}));
vi.mock('../../../logger/index.js', () => ({ useLogger: () => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn() }) }));
vi.mock('../../bus/index.js', () => ({ useBus: () => ({ subscribe: vi.fn() }) }));
vi.mock('../../../database/index.js', () => ({ default: vi.fn(), getDatabase: vi.fn() }));
vi.mock('../../../permissions/modules/fetch-allowed-field-map/fetch-allowed-field-map.js');
vi.mock('../../../permissions/modules/fetch-inconsistent-field-map/fetch-inconsistent-field-map.js');
vi.mock('../utils/sanitize-gql-schema.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../utils/sanitize-gql-schema.js')>();
	return { sanitizeGraphqlSchema: vi.fn(original.sanitizeGraphqlSchema) };
});

const schema = new SchemaBuilder()
	.collection('articles', (c) => {
		c.field('id').integer().primary();
		c.field('title').string();
		c.field('author').m2o('directus_users');
		c.field('details').json();
		c.field('total').integer();
		c.field('published_at').timestamp();
		c.field('active').boolean();
		c.field('secret').hash();
		c.field('tags').o2m('article_tags', 'article_id');
		c.field('title_field').string();
	})
	.collection('directus_users', (c) => {
		c.field('id').uuid().primary();
		c.field('email').string();
	})
	.build();

function gql(overrides: Partial<GraphQLService> = {}): GraphQLService {
	return {
		scope: 'items',
		schema,
		knex: {} as any,
		accountability: { admin: true, role: 'r', user: 'u', app: true, roles: ['r'], ip: null },
		...overrides,
	} as GraphQLService;
}

beforeEach(() => {
	vi.clearAllMocks();
	cache.clear();
	vi.mocked(useEnv).mockReturnValue({
		GRAPHQL_SCHEMA_GENERATION_MAX_CONCURRENT: 1,
		GRAPHQL_SCHEMA_CACHE_CAPACITY: 100,
	});
	vi.mocked(sanitizeGraphqlSchema).mockClear();
	vi.mocked(fetchAllowedFieldMap).mockResolvedValue({ articles: ['id', 'title'] });
	vi.mocked(fetchInconsistentFieldMap).mockResolvedValue({});
});

describe('generateSchema', () => {
	test('admin: a real schema with the collection types, cached under scope_type_role_user', async () => {
		const built = await generateSchema(gql());

		expect(built).toBeInstanceOf(GraphQLSchema);
		const s = built as GraphQLSchema;
		expect(s.getQueryType()!.getFields()['articles']).toBeDefined();
		expect(s.getQueryType()!.getFields()['articles_by_id']).toBeDefined();
		expect(s.getQueryType()!.getFields()['articles_aggregated']).toBeDefined();
		expect(s.getQueryType()!.getFields()['articles_by_version']).toBeDefined();
		expect(s.getMutationType()!.getFields()['create_articles_item']).toBeDefined();
		expect(s.getMutationType()!.getFields()['delete_articles_items']).toBeDefined();
		// Items scope: no system collection at the top level, but its type exists for the relation.
		expect(s.getQueryType()!.getFields()['directus_users']).toBeUndefined();
		expect(s.getType('directus_users')).toBeDefined();
		// FR-047: the Subscription type stays, named after the full collection name.
		expect(s.getSubscriptionType()!.getFields()['articles_mutated']).toBeDefined();
		expect(s.getSubscriptionType()!.getFields()['directus_users_mutated']).toBeDefined();

		expect(cache.get('items_schema_r_u')).toBe(built);
		expect(fetchAllowedFieldMap).not.toHaveBeenCalled();
	});

	test('sdl: a string, cached separately; the system scope strips the directus_ prefix', async () => {
		const sdl = await generateSchema(gql({ scope: 'system' }), 'sdl');

		expect(typeof sdl).toBe('string');
		expect(sdl).toContain('users_by_id');
		expect(sdl).toContain('server_ping');
		expect(sdl).not.toContain('articles_by_id');
		expect(cache.get('system_sdl_r_u')).toBe(sdl);
	});

	// Backoffice (spec 023, D-186): <f>_json on the filter of json fields, items scope only.
	test('json fields get <f>_json: json_path_filter_operators in the items scope only', async () => {
		const s = (await generateSchema(gql())) as GraphQLSchema;
		const filter = s.getType('articles_filter') as GraphQLInputObjectType;

		expect(String(filter.getFields()['details_json']!.type)).toBe('json_path_filter_operators');
		expect(filter.getFields()['title_json']).toBeUndefined();
		const operators = s.getType('json_path_filter_operators') as GraphQLInputObjectType;
		expect(Object.fromEntries(Object.values(operators.getFields()).map((f) => [f.name, String(f.type)]))).toEqual({
			path: 'String!',
			text: 'string_filter_operators',
			number: 'number_filter_operators',
			boolean: 'boolean_filter_operators',
		});

		const sdl = await generateSchema(gql({ scope: 'system' }), 'sdl');
		expect(sdl).not.toContain('json_path_filter_operators');
		expect(sdl).not.toContain('_json:');
	});

	// Backoffice (spec 028, D-205): <f>_field on the filter of the columns of a type group, items scope only.
	test('columns of a type group get <f>_field: field_compare_operators in the items scope only', async () => {
		const s = (await generateSchema(gql())) as GraphQLSchema;
		const filter = s.getType('articles_filter') as GraphQLInputObjectType;
		const fields = filter.getFields();

		for (const field of ['total', 'published_at', 'active', 'author']) {
			expect(String(fields[`${field}_field`]!.type), field).toBe('field_compare_operators');
		}
		// A real field named title_field: no compare input for title; json, hash and alias fields have none.
		expect(String(fields['title_field']!.type)).toBe('string_filter_operators');
		for (const field of ['details', 'secret', 'tags', 'id']) {
			expect(fields[`${field}_field`], field).toBe(field === 'id' ? fields['id_field'] : undefined);
		}
		expect(String(fields['id_field']!.type)).toBe('field_compare_operators');

		const operators = s.getType('field_compare_operators') as GraphQLInputObjectType;
		expect(Object.fromEntries(Object.values(operators.getFields()).map((f) => [f.name, String(f.type)]))).toEqual({
			_eq: 'field_ref',
			_neq: 'field_ref',
			_gt: 'field_ref',
			_gte: 'field_ref',
			_lt: 'field_ref',
			_lte: 'field_ref',
		});
		const ref = s.getType('field_ref') as GraphQLInputObjectType;
		expect(String(ref.getFields()['field']!.type)).toBe('String!');

		const sdl = await generateSchema(gql({ scope: 'system' }), 'sdl');
		expect(sdl).not.toContain('field_compare_operators');
		expect(sdl).not.toContain('input field_ref');
	});

	// Backoffice (spec 044, D-250.3): three more operators for strings and ids, in both scopes.
	test.each(['items', 'system'] as const)('%s: _ieq, _nieq, _nicontains on strings and ids only', async (scope) => {
		const s = (await generateSchema(gql({ scope }))) as GraphQLSchema;
		const added = ['_ieq', '_nicontains', '_nieq'];

		const operators = Object.values(s.getTypeMap())
			.filter((type): type is GraphQLInputObjectType => type instanceof GraphQLInputObjectType)
			.map((type) => {
				const fields = Object.values(type.getFields()).filter((field) => added.includes(field.name));
				return [type.name, fields.map((field) => `${field.name}: ${field.type}`).sort()] as const;
			})
			.filter(([, fields]) => fields.length > 0);

		expect(Object.fromEntries(operators)).toEqual({
			id_filter_operators: added.map((name) => `${name}: ID`),
			string_filter_operators: added.map((name) => `${name}: String`),
		});
	});

	test('a cached schema is returned without generating again', async () => {
		await generateSchema(gql());
		await generateSchema(gql());
		expect(sanitizeGraphqlSchema).toHaveBeenCalledTimes(1);
	});

	test('a non-admin user gets the schema reduced by the allowed field map of each action', async () => {
		const built = (await generateSchema(
			gql({ accountability: { admin: false, role: 'r2', user: 'u2', app: true, roles: ['r2'], ip: null } }),
		)) as GraphQLSchema;

		expect(fetchAllowedFieldMap).toHaveBeenCalledTimes(4);
		expect(fetchInconsistentFieldMap).toHaveBeenCalled();
		expect(built.getQueryType()!.getFields()['articles']).toBeDefined();
		expect(cache.get('items_schema_r2_u2')).toBe(built);
	});

	test('the public (no accountability) gets the whole sanitized schema under the undefined key', async () => {
		await generateSchema(gql({ accountability: null }));
		expect(cache.get('items_schema_undefined_undefined')).toBeInstanceOf(GraphQLSchema);
		expect(fetchAllowedFieldMap).not.toHaveBeenCalled();
	});

	test('concurrent requests for the same key generate once (second cache check inside the queue)', async () => {
		const [a, b] = await Promise.all([generateSchema(gql()), generateSchema(gql())]);
		expect(a).toBe(b);
		expect(sanitizeGraphqlSchema).toHaveBeenCalledTimes(1);
	});

	test('a failing generation rejects the caller and caches nothing', async () => {
		vi.mocked(sanitizeGraphqlSchema).mockImplementationOnce(() => {
			throw new Error('boom');
		});

		await expect(generateSchema(gql())).rejects.toThrow('boom');
		expect(cache.size).toBe(0);

		// The next request generates again.
		await expect(generateSchema(gql())).resolves.toBeInstanceOf(GraphQLSchema);
	});
});
