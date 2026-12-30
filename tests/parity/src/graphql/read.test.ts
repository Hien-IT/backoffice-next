// Feature 011, US1 (spec FR-010 to FR-016, contracts/parity.md §2): reads of user data through /graphql at both apps,
// compared verbatim. The data model covers m2o, o2m, m2m, m2a and a singleton; each document runs as the admin and,
// where it tells permissions apart, as the users A, B, C of helpers.ts, the public and a share token. One document per
// group is also compared with the REST read of the same query at the new app, as the blackbox files do.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb } from '../auth/db-effects.js';
import { appRequest, appUrl } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { VERSION_READS } from '../history/helpers.js';
import { capture, type Captured } from '../parity.js';
import {
	attachPolicy,
	cleanup,
	CreateRole,
	createField,
	createPolicy,
	createShare,
	createUserCollection,
	uniqueName,
} from '../permissions/fixtures.js';
import {
	adminJwt,
	createGraphqlModel,
	createGraphqlUsers,
	type GraphqlModel,
	type GraphqlUsers,
	gql,
	sameGql,
	seedGraphqlModel,
} from './helpers.js';

const run = Math.random().toString(16).slice(2, 8);

let m: GraphqlModel;
let users: GraphqlUsers;
let admin: string;
let articles: number[];
let versionKey: string;

beforeAll(async () => {
	m = await createGraphqlModel(`gql_read_${run}`);
	({ articles } = await seedGraphqlModel(m));
	users = await createGraphqlUsers(m, `gql-read-${run}`);
	admin = await adminJwt();

	// A content version of the first article (feature 008) for <c>_by_version.
	versionKey = `v-${run}`;
	await appRequest('directus', 'POST', '/versions', {
		key: versionKey,
		name: 'draft',
		collection: m.articles,
		item: String(articles[0]),
	});
	const version = (await appRequest('directus', 'GET', `/versions?filter[key][_eq]=${versionKey}`)).data[0];
	await appRequest('directus', 'POST', `/versions/${version.id}/save`, { title: 'alpha (draft)' });
}, 300_000);

afterAll(async () => {
	await appRequest('directus', 'DELETE', '/versions', { query: { filter: { key: { _eq: versionKey } } } }).catch(
		() => {},
	);
	await cleanup();
	await closeHostDb();
}, 300_000);

describe('lists, filters, sort, pagination, search (US1.1)', () => {
	it('every filter operator family, _and, _or, through relations, _some, _none, functions', async () => {
		const filters = [
			'{ title: { _eq: "alpha" } }',
			'{ title: { _neq: "alpha" } }',
			'{ rating: { _lt: 4 } }',
			'{ rating: { _lte: 4, _gte: 3 } }',
			'{ rating: { _gt: 3 } }',
			'{ rating: { _in: [1, 5] } }',
			'{ rating: { _nin: [1, 5] } }',
			'{ rating: { _null: true } }',
			'{ price: { _nnull: true } }',
			'{ rating: { _between: [2, 4] } }',
			'{ rating: { _nbetween: [2, 4] } }',
			'{ title: { _contains: "lph" } }',
			'{ title: { _icontains: "LPH" } }',
			'{ title: { _ncontains: "a" } }',
			'{ title: { _starts_with: "al" } }',
			'{ title: { _istarts_with: "AL" } }',
			'{ title: { _nstarts_with: "al" } }',
			'{ title: { _ends_with: "ta" } }',
			'{ title: { _iends_with: "TA" } }',
			'{ title: { _nends_with: "ta" } }',
			'{ title: { _empty: false } }',
			'{ featured: { _eq: true } }',
			'{ published_on: { _gte: "2026-01-01T00:00:00" } }',
			'{ published_on_func: { year: { _eq: 2026 } } }',
			'{ _and: [{ status: { _eq: "published" } }, { rating: { _gte: 5 } }] }',
			'{ _or: [{ status: { _eq: "archived" } }, { title: { _eq: "beta" } }] }',
			'{ category: { name: { _eq: "tech" } } }',
			'{ comments: { _some: { body: { _eq: "c0-1" } } } }',
			'{ comments: { _none: { body: { _starts_with: "c" } } } }',
			'{ tags: { tags_id: { label: { _eq: "b" } } } }',
			'{ comments_func: { count: { _gt: 1 } } }',
		];

		for (const filter of filters) {
			await sameGql('items', `{ ${m.articles}(filter: ${filter}, sort: ["id"]) { id title } }`, { token: admin });
		}
	});

	it('sort on several fields and through a relation, limit, offset, page, search', async () => {
		for (const args of [
			'sort: ["-rating", "title"]',
			'sort: ["category.name", "-id"]',
			'sort: ["id"], limit: 2',
			'sort: ["id"], limit: 2, offset: 1',
			'sort: ["id"], limit: 2, page: 2',
			'sort: ["id"], limit: -1',
			'search: "alp"',
			'search: "5"',
		]) {
			await sameGql('items', `{ ${m.articles}(${args}) { id title rating } }`, { token: admin });
		}
	});

	it('nested relations with their own arguments, scalars of every kind (ids as strings, dates, json, csv)', async () => {
		const document = `{
			${m.articles}(sort: ["id"]) {
				id title status rating price published_on featured details keywords
				published_on_func { year month week day weekday hour minute second }
				category { id name }
				comments(sort: ["-id"], limit: 1) { id body article { id } }
				comments_func { count }
				tags(filter: { tags_id: { label: { _neq: "c" } } }) { id tags_id { id label } }
				blocks { id collection item { __typename ... on ${m.text} { id body } ... on ${m.quote} { id author } } }
			}
		}`;

		const result = await sameGql('items', document, { token: admin });
		const rows = (result.backoffice.json as any).data[m.articles];
		expect(rows).toHaveLength(5);
		expect(typeof rows[0].id).toBe('string');

		// Same data as REST at the new app (blackbox style).
		const rest = await capture(appUrl('backoffice'), {
			path: `/items/${m.articles}?sort=id&fields=id,title,category.name`,
			headers: { authorization: `Bearer ${admin}` },
		});

		expect(rows.map((r: any) => [r.id, r.title, r.category?.name ?? null])).toEqual(
			(rest.json as any).data.map((r: any) => [String(r.id), r.title, r.category?.name ?? null]),
		);
	});
});

describe('one item, versions, singleton (US1.2)', () => {
	it('<c>_by_id, with and without version; a missing id; <c>_by_version; the singleton', async () => {
		const id = String(articles[0]);

		await sameGql('items', `{ ${m.articles}_by_id(id: "${id}") { id title category { name } } }`, { token: admin });
		if (VERSION_READS) {
			for (const field of ['id', 'version']) {
				const document = `{ ${m.articles}_by_${field}(id: "${id}", version: "${versionKey}") { id title } }`;
				await sameGql('items', document, { token: admin });
			}
		}

		await sameGql('items', `{ ${m.articles}_by_id(id: "999999") { id } }`, { token: admin });
		await sameGql('items', `{ ${m.articles}_by_version(version: "nope", id: "${id}") { id } }`, { token: admin });
		await sameGql('items', `{ ${m.settings} { id headline } }`, { token: admin });
		await sameGql('items', `{ ${m.settings}_by_version(version: "nope") { headline } }`, { token: admin });
	});
});

describe('aggregates (US1.3)', () => {
	it('every function, groupBy, filter, sort, limit, date functions in groupBy', async () => {
		for (const document of [
			`{ ${m.articles}_aggregated { count { id rating } countDistinct { status } countAll } }`,
			`{ ${m.articles}_aggregated { sum { rating price } sumDistinct { rating } avg { rating } avgDistinct { rating } } }`,
			`{ ${m.articles}_aggregated { min { rating published_on } max { rating published_on } } }`,
			`{ ${m.articles}_aggregated(groupBy: ["status"], sort: ["status"]) { group count { id } } }`,
			`{ ${m.articles}_aggregated(groupBy: ["category"], filter: { rating: { _gte: 3 } }, sort: ["category"], limit: 2) { group countAll } }`,
			`{ ${m.articles}_aggregated(groupBy: ["year(published_on)"]) { group count { id } } }`,
			`{ ${m.comments}_aggregated(groupBy: ["article"], sort: ["article"]) { group count { id } } }`,
		]) {
			await sameGql('items', document, { token: admin });
		}
	});
});

describe('permissions (US1.4)', () => {
	it('users A, B, C and the public: fields, rows and collections they may read; validation errors otherwise', async () => {
		const tokens = { a: users.a.token, b: users.b.token, c: users.c.token, public: null };

		for (const token of Object.values(tokens)) {
			await sameGql('items', `{ ${m.articles}(sort: ["id"]) { id title } }`, { token });
			await sameGql('items', `{ ${m.articles}(sort: ["id"]) { id rating } }`, { token });
			await sameGql('items', `{ ${m.articles}_by_id(id: "${articles[1]}") { id title } }`, { token });
			await sameGql('items', `{ ${m.categories} { id name } }`, { token });
			await sameGql('items', `{ ${m.tags} { id label } }`, { token });
			await sameGql('items', `{ ${m.articles}(sort: ["id"]) { id category { name } } }`, { token });
		}
	});

	it('a share token: the shared item and its allowed relations, another item refused (FR-040)', async () => {
		const role = await CreateRole('directus', { name: uniqueName(`gql-share-${run}`) });
		const policy = await createPolicy('directus', `gql-share-${run}`, {
			permissions: [
				{ collection: m.articles, action: 'read', fields: ['*'] },
				{ collection: m.categories, action: 'read', fields: ['*'] },
			],
		});
		await attachPolicy('directus', policy, { role: role.id });

		const share = await createShare(m.articles, articles[0]!, { role: role.id });
		const login = await capture(appUrl('directus'), { method: 'POST', path: '/shares/auth', body: { share } });
		const token = (login.json as any).data.access_token as string;

		await sameGql('items', `{ ${m.articles}_by_id(id: "${articles[0]}") { id title category { name } } }`, { token });
		await sameGql('items', `{ ${m.articles}_by_id(id: "${articles[1]}") { id title } }`, { token });
		await sameGql('items', `{ ${m.articles}(sort: ["id"]) { id } }`, { token });
	});
});

describe('documents (US1.5, US1.6)', () => {
	it('aliases, fragments, inline fragments, __typename, variables, operationName', async () => {
		const id = String(articles[0]);

		await sameGql(
			'items',
			`{ first: ${m.articles}_by_id(id: "${id}") { name: title } all: ${m.articles}(sort: ["id"], limit: 2) { id __typename } }`,
			{ token: admin },
		);

		await sameGql(
			'items',
			`fragment A on ${m.articles} { id title category { ...C } } fragment C on ${m.categories} { name }
			 query { ${m.articles}(sort: ["id"]) { ...A } }`,
			{ token: admin },
		);

		await sameGql(
			'items',
			`query Q($id: ID!, $limit: Int) { ${m.articles}_by_id(id: $id) { id } ${m.comments}(limit: $limit, sort: ["id"]) { id } }`,
			{ token: admin, variables: { id, limit: 1 } },
		);

		const two = `query One { ${m.articles}(limit: 1, sort: ["id"]) { id } } query Two { ${m.categories}(sort: ["id"]) { name } }`;
		await sameGql('items', two, { token: admin, operationName: 'Two' });
		await sameGql('items', two, { token: admin });
		await sameGql('items', two, { token: admin, operationName: 'Three' });
	});

	it('GET gives the result of POST; variables from the query string', async () => {
		const document = `query Q($n: Int) { ${m.articles}(sort: ["id"], limit: $n) { id title } }`;

		const get = await sameGql('items', document, { token: admin, method: 'GET', variables: { n: 2 } });
		const post = await gql('backoffice', 'items', document, { token: admin, variables: { n: 2 } });
		expect(get.backoffice.json).toEqual(post.json);
	});
});

// Spec 023 (US4, D-186, SC-004): `<f>_json` filters exist at Backoffice only (Directus has no such input), so these
// documents go to Backoffice and are checked against the REST json(...) key of the same filter at Backoffice.
const [vendor] = getDbsToTest();
const JSON_PATHS = ['postgres', 'postgres10', 'sqlite3'].includes(vendor!);

describe('spec 023 D-186: json path filters (Backoffice only)', () => {
	const ids = (captured: Captured, key: string): string[] => {
		expect((captured.json as any).errors).toBeUndefined();
		return (captured.json as any).data[key].map((row: { id: string | number }) => String(row.id));
	};

	const restIds = async (collection: string, filter: unknown) => {
		const rest = await capture(appUrl('backoffice'), {
			path: `/items/${collection}?sort=id&fields=id&filter=${encodeURIComponent(JSON.stringify(filter))}`,
			headers: { authorization: `Bearer ${admin}`, 'cache-control': 'no-store' },
		});
		expect(rest.status).toBe(200);
		return (rest.json as any).data.map((row: { id: number }) => String(row.id));
	};

	it.skipIf(!JSON_PATHS)('top level, _or, through m2o, aggregate: the ids of the REST json(...) key', async () => {
		const cases: [string, string, unknown][] = [
			[
				m.articles,
				'{ details_json: { path: "order", number: { _gt: 2 } } }',
				{ 'json(details, order, number)': { _gt: 2 } },
			],
			[
				m.articles,
				'{ _or: [{ details_json: { path: "nested.flag", boolean: { _eq: true } } }, { title: { _eq: "beta" } }] }',
				{ _or: [{ 'json(details, nested.flag, boolean)': { _eq: true } }, { title: { _eq: 'beta' } }] },
			],
			[
				m.comments,
				'{ article: { details_json: { path: "order", number: { _eq: 1 } } } }',
				{ article: { 'json(details, order, number)': { _eq: 1 } } },
			],
		];

		for (const [collection, filter, rest] of cases) {
			const result = await gql('backoffice', 'items', `{ ${collection}(filter: ${filter}, sort: ["id"]) { id } }`, {
				token: admin,
			});
			const got = ids(result, collection);
			expect(got.length).toBeGreaterThan(0);
			expect(got).toEqual(await restIds(collection, rest));
		}

		const aggregated = await gql(
			'backoffice',
			'items',
			`{ ${m.articles}_aggregated(filter: { details_json: { path: "nested.flag", boolean: { _eq: true } } }) { count { id } } }`,
			{ token: admin },
		);
		expect((aggregated.json as any).data[`${m.articles}_aggregated`][0].count.id).toBe(
			(await restIds(m.articles, { 'json(details, nested.flag, boolean)': { _eq: true } })).length,
		);

		// A mutation: `ids` picks the item written (title unchanged), the json path filter the items returned.
		const update = (order: number) =>
			gql(
				'backoffice',
				'items',
				`mutation { update_${m.articles}_items(ids: ["${articles[4]}"], filter: { details_json: { path: "order", number: { _eq: ${order} } } }, data: { title: "epsilon" }) { id title } }`,
				{ token: admin },
			);
		expect((await update(4)).json).toEqual({
			data: { [`update_${m.articles}_items`]: [{ id: String(articles[4]), title: 'epsilon' }] },
		});
		expect((await update(3)).json).toEqual({ data: { [`update_${m.articles}_items`]: [] } });
	});

	it('none or two value types, a wrong path; outside Postgres and SQLite the vendor gate', async () => {
		const error = async (filter: string) => {
			const result = await gql('backoffice', 'items', `{ ${m.articles}(filter: ${filter}) { id } }`, { token: admin });
			return (result.json as any).errors?.[0];
		};

		const none = await error('{ details_json: { path: "order" } }');
		expect(none.extensions.code).toBe('INVALID_QUERY');
		expect(none.message).toContain('"details_json" needs exactly one of text, number, boolean');
		expect(
			(await error('{ details_json: { path: "order", text: { _eq: "1" }, number: { _eq: 1 } } }')).extensions.code,
		).toBe('INVALID_QUERY');

		const wrong = await error('{ details_json: { path: "items[", text: { _eq: "1" } } }');
		expect(wrong.extensions.code).toBe('INVALID_QUERY');

		if (!JSON_PATHS) {
			const gate = await error('{ details_json: { path: "order", number: { _eq: 1 } } }');
			expect(gate.extensions.code).toBe('INVALID_QUERY');
			expect(gate.message).toContain('not supported');
		}
	});
});

// Spec 028 (US3, D-205, SC-004): `<f>_field` compare inputs exist at Backoffice only (Directus has no such input), so
// these documents go to Backoffice and are checked against the REST `$FIELD(b)` value of the same filter at Backoffice.
describe('spec 028 D-205: field compare filters (Backoffice only)', () => {
	const INVOICES = `gql_cmp_${run}`;
	const CUSTOMERS = `gql_cmp_customers_${run}`;
	const A = 'aaaaaaaa-0000-4000-8000-000000000001';
	const B = 'bbbbbbbb-0000-4000-8000-000000000002';
	let invoices: number[] = [];

	beforeAll(async () => {
		await createUserCollection(CUSTOMERS, [
			{ field: 'credit', type: 'integer' },
			{ field: 'balance', type: 'integer' },
		]);

		await createUserCollection(INVOICES, [
			{ field: 'title', type: 'string' },
			{ field: 'slug', type: 'string' },
			{ field: 'total', type: 'integer' },
			{ field: 'paid_amount', type: 'integer' },
			{ field: 'price', type: 'decimal' },
			// SQLite: Directus adds the special `cast-timestamp` to the field meta, which must exist.
			{ field: 'published_at', type: 'timestamp', meta: { interface: 'datetime' } },
			{ field: 'updated_at', type: 'timestamp', meta: { interface: 'datetime' } },
			{ field: 'active', type: 'boolean' },
			{ field: 'featured', type: 'boolean' },
			{ field: 'owner', type: 'uuid' },
			{ field: 'reviewer', type: 'uuid' },
		]);

		await createField(INVOICES, { field: 'customer', type: 'integer', meta: { special: ['m2o'] } });
		await appRequest('directus', 'POST', '/relations', {
			collection: INVOICES,
			field: 'customer',
			related_collection: CUSTOMERS,
		});

		const customers = (
			await appRequest('directus', 'POST', `/items/${CUSTOMERS}`, [
				{ credit: 10, balance: 5 },
				{ credit: 5, balance: 10 },
			])
		).data as { id: number }[];

		invoices = (
			(
				await appRequest('directus', 'POST', `/items/${INVOICES}`, [
					// prettier-ignore
					{ title: 'Alpha', slug: 'Alpha', total: 100, paid_amount: 60, price: 100, published_at: '2026-01-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z', active: true, featured: true, owner: A, reviewer: A, customer: customers[0]!.id },
					// prettier-ignore
					{ title: 'Beta', slug: 'beta', total: 50, paid_amount: 60, price: 49.5, published_at: '2026-03-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z', active: true, featured: false, owner: A, reviewer: B, customer: customers[1]!.id },
					// prettier-ignore
					{ title: 'Gamma', slug: 'gamma', total: 70, paid_amount: null, price: 70, published_at: null, updated_at: '2026-02-01T00:00:00Z', active: null, featured: false, owner: null, reviewer: B, customer: customers[0]!.id },
					// prettier-ignore
					{ title: 'Delta', slug: 'Delta', total: 60, paid_amount: 60, price: 60, published_at: '2026-02-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z', active: false, featured: false, owner: B, reviewer: B, customer: null },
				])
			).data as { id: number }[]
		).map((row) => row.id);
	}, 300_000);

	const ids = (captured: Captured, key: string): string[] => {
		expect((captured.json as any).errors, JSON.stringify((captured.json as any).errors)).toBeUndefined();
		return (captured.json as any).data[key].map((row: { id: string | number }) => String(row.id));
	};

	const restIds = async (filter: unknown) => {
		const rest = await capture(appUrl('backoffice'), {
			path: `/items/${INVOICES}?sort=id&fields=id&filter=${encodeURIComponent(JSON.stringify(filter))}`,
			headers: { authorization: `Bearer ${admin}`, 'cache-control': 'no-store' },
		});
		expect(rest.status, rest.text).toBe(200);
		return (rest.json as any).data.map((row: { id: number }) => String(row.id));
	};

	it('each type group, _or, merged with plain operators, through m2o, aggregate, a mutation: the ids of the REST $FIELD(b) value', async () => {
		const cases: [string, unknown][] = [
			['{ total_field: { _gt: { field: "paid_amount" } } }', { total: { _gt: '$FIELD(paid_amount)' } }],
			['{ total_field: { _lte: { field: "price" } } }', { total: { _lte: '$FIELD(price)' } }],
			['{ updated_at_field: { _gt: { field: "published_at" } } }', { updated_at: { _gt: '$FIELD(published_at)' } }],
			['{ title_field: { _eq: { field: "slug" } } }', { title: { _eq: '$FIELD(slug)' } }],
			['{ active_field: { _neq: { field: "featured" } } }', { active: { _neq: '$FIELD(featured)' } }],
			['{ owner_field: { _eq: { field: "reviewer" } } }', { owner: { _eq: '$FIELD(reviewer)' } }],
			[
				'{ _or: [{ total_field: { _gt: { field: "paid_amount" } } }, { title: { _eq: "Gamma" } }] }',
				{ _or: [{ total: { _gt: '$FIELD(paid_amount)' } }, { title: { _eq: 'Gamma' } }] },
			],
			[
				'{ total: { _gte: 60 }, total_field: { _gte: { field: "paid_amount" } } }',
				{ total: { _gte: '$FIELD(paid_amount)' } },
			],
			[
				'{ customer: { credit_field: { _gt: { field: "balance" } } } }',
				{ customer: { credit: { _gt: '$FIELD(balance)' } } },
			],
		];

		for (const [filter, rest] of cases) {
			const result = await gql('backoffice', 'items', `{ ${INVOICES}(filter: ${filter}, sort: ["id"]) { id } }`, {
				token: admin,
			});
			const got = ids(result, INVOICES);
			expect(got.length, filter).toBeGreaterThan(0);
			expect(got, filter).toEqual(await restIds(rest));
		}

		const aggregated = await gql(
			'backoffice',
			'items',
			`{ ${INVOICES}_aggregated(filter: { total_field: { _gt: { field: "paid_amount" } } }) { count { id } } }`,
			{ token: admin },
		);
		expect(Number((aggregated.json as any).data[`${INVOICES}_aggregated`][0].count.id)).toBe(1);

		// A mutation: the filter keeps the items written to those that match.
		const update = (field: string) =>
			gql(
				'backoffice',
				'items',
				`mutation { update_${INVOICES}_items(ids: ["${invoices[0]}", "${invoices[3]}"], filter: { total_field: { _gt: { field: "${field}" } } }, data: { slug: "written" }) { id } }`,
				{ token: admin },
			);
		expect((await update('paid_amount')).json).toEqual({
			data: { [`update_${INVOICES}_items`]: [{ id: String(invoices[0]) }] },
		});
		expect((await update('price')).json).toEqual({ data: { [`update_${INVOICES}_items`]: [] } });
	});

	it('another type group, a relation name, an unknown field, an operator the type lacks: an error', async () => {
		const error = async (filter: string) => {
			const result = await gql('backoffice', 'items', `{ ${INVOICES}(filter: ${filter}) { id } }`, { token: admin });
			return (result.json as any).errors?.[0];
		};

		const group = await error('{ total_field: { _gt: { field: "title" } } }');
		expect(group.extensions.code).toBe('INVALID_QUERY');
		expect(group.message).toContain('must be a number field like "total"');
		expect((await error('{ total_field: { _eq: { field: "customer.credit" } } }')).extensions.code).toBe(
			'INVALID_QUERY',
		);
		// An unknown field b fails the path check like an unknown filter key (FR-006).
		expect((await error('{ total_field: { _eq: { field: "nope" } } }')).extensions.code).toBe('FORBIDDEN');
		// Oracle has no boolean columns: the two are integers there, which can be compared this way.
		if (getDbsToTest()[0] === 'oracle') return;
		expect((await error('{ active_field: { _gt: { field: "featured" } } }')).extensions.code).toBe('INVALID_QUERY');
	});

	it('the compare inputs are in the Backoffice schema of the items scope only', async () => {
		const type = await gql(
			'backoffice',
			'items',
			'{ __type(name: "field_compare_operators") { name inputFields { name type { name } } } }',
			{
				token: admin,
			},
		);
		expect((type.json as any).data.__type.inputFields).toEqual(
			['_eq', '_neq', '_gt', '_gte', '_lt', '_lte'].map((name) => ({ name, type: { name: 'field_ref' } })),
		);

		const filter = await gql('backoffice', 'items', `{ __type(name: "${INVOICES}_filter") { inputFields { name } } }`, {
			token: admin,
		});
		const names = (filter.json as any).data.__type.inputFields.map((f: { name: string }) => f.name);
		for (const field of ['total', 'title', 'published_at', 'active', 'owner', 'customer']) {
			expect(names, field).toContain(`${field}_field`);
		}

		const system = await gql('backoffice', 'system', '{ __type(name: "field_compare_operators") { name } }', {
			token: admin,
		});
		expect((system.json as any).data.__type).toBeNull();
	});
});

// Spec 044 (US4, D-250.3, SC-006): _ieq, _nieq and _nicontains exist in the Backoffice inputs only, so these documents
// go to Backoffice and are checked against the REST filter with the same operators at Backoffice.
describe('spec 044 D-250.3: case-insensitive operators (Backoffice only)', () => {
	const COUNTRIES = `gql_ins_countries_${run}`;
	const CITIES = `gql_ins_cities_${run}`;
	const TAGS = `gql_ins_tags_${run}`;

	beforeAll(async () => {
		const collection = (name: string, fields: Record<string, unknown>[]) =>
			appRequest('directus', 'POST', '/collections', { collection: name, schema: {}, meta: { hidden: true }, fields });

		await collection(COUNTRIES, [
			{ field: 'iso', type: 'string', meta: {}, schema: { is_primary_key: true } },
			{ field: 'label', type: 'string' },
		]);
		await collection(TAGS, [
			{ field: 'id', type: 'uuid', meta: { special: ['uuid'] }, schema: { is_primary_key: true } },
			{ field: 'label', type: 'string' },
		]);
		await collection(CITIES, [
			{ field: 'id', type: 'integer', meta: {}, schema: { is_primary_key: true, has_auto_increment: true } },
			{ field: 'code', type: 'string' },
			{ field: 'meta', type: 'json', meta: { special: ['cast-json'] } },
			{ field: 'country', type: 'string', meta: { special: ['m2o'] } },
		]);
		await appRequest('directus', 'POST', '/relations', {
			collection: CITIES,
			field: 'country',
			related_collection: COUNTRIES,
		});

		await appRequest('directus', 'POST', `/items/${COUNTRIES}`, [
			{ iso: 'Vn', label: 'Vietnam' },
			{ iso: 'us', label: 'USA' },
		]);
		await appRequest('directus', 'POST', `/items/${TAGS}`, { label: 'x' });
		await appRequest('directus', 'POST', `/items/${CITIES}`, [
			{ code: 'HAN', country: 'Vn', meta: { sku: 'X1' } },
			{ code: 'han', country: 'us', meta: { sku: 'x2' } },
			{ code: 'SGN', country: 'Vn', meta: null },
			{ code: null, country: null, meta: null },
		]);
	}, 300_000);

	afterAll(async () => {
		for (const name of [CITIES, TAGS, COUNTRIES]) await appRequest('directus', 'DELETE', `/collections/${name}`);
	}, 300_000);

	const read = (collection: string, filter: string, key = 'id') =>
		gql('backoffice', 'items', `{ ${collection}(filter: ${filter}, sort: ["${key}"]) { ${key} } }`, { token: admin });

	const rest = async (collection: string, filter: unknown, key = 'id') => {
		const captured = await capture(appUrl('backoffice'), {
			path: `/items/${collection}?sort=${key}&fields=${key}&filter=${encodeURIComponent(JSON.stringify(filter))}`,
			headers: { authorization: `Bearer ${admin}`, 'cache-control': 'no-store' },
		});
		expect(captured.status, captured.text).toBe(200);
		return (captured.json as any).data.map((row: Record<string, unknown>) => String(row[key]));
	};

	it('strings, null, _or, through m2o, a string key, a json path, aggregate: the ids of the REST filter', async () => {
		const cases: [string, string, unknown, string?][] = [
			[CITIES, '{ code: { _ieq: "hAn" } }', { code: { _ieq: 'hAn' } }],
			[CITIES, '{ code: { _nieq: "hAn" } }', { code: { _nieq: 'hAn' } }],
			[CITIES, '{ code: { _nicontains: "G" } }', { code: { _nicontains: 'G' } }],
			[CITIES, '{ code: { _ieq: null } }', { code: { _ieq: null } }],
			[
				CITIES,
				'{ _or: [{ code: { _ieq: "sgn" } }, { country: { label: { _ieq: "usa" } } }] }',
				{ _or: [{ code: { _ieq: 'sgn' } }, { country: { label: { _ieq: 'usa' } } }] },
			],
			[COUNTRIES, '{ iso: { _ieq: "VN" } }', { iso: { _ieq: 'VN' } }, 'iso'],
			[COUNTRIES, '{ iso: { _nicontains: "V" } }', { iso: { _nicontains: 'V' } }, 'iso'],
		];

		if (JSON_PATHS) {
			cases.push([
				CITIES,
				'{ meta_json: { path: "sku", text: { _ieq: "x1" } } }',
				{ 'json(meta, sku, text)': { _ieq: 'x1' } },
			]);
		}

		for (const [collection, filter, same, key = 'id'] of cases) {
			const result = await read(collection, filter, key);
			expect((result.json as any).errors, filter).toBeUndefined();
			const got = (result.json as any).data[collection].map((row: Record<string, unknown>) => String(row[key]));
			expect(got.length, filter).toBeGreaterThan(0);
			expect(got, filter).toEqual(await rest(collection, same, key));
		}

		const aggregated = await gql(
			'backoffice',
			'items',
			`{ ${CITIES}_aggregated(filter: { code: { _ieq: "han" } }) { count { id } } }`,
			{ token: admin },
		);
		expect(Number((aggregated.json as any).data[`${CITIES}_aggregated`][0].count.id)).toBe(2);
	});

	it('a uuid key: INVALID_QUERY as in REST; a number key: refused as at Directus; a variable left out', async () => {
		const uuid = await read(TAGS, '{ id: { _ieq: "1" } }');
		expect((uuid.json as any).errors[0]).toMatchObject({
			message: 'Invalid query. "uuid" field type does not contain the "_ieq" filter operator.',
			extensions: { code: 'INVALID_QUERY' },
		});

		// A number key has the input of numbers, without the operators at both apps.
		await sameGql('items', `{ ${CITIES}(filter: { id: { _ieq: 1 } }) { id } }`, { token: admin });
		expect(((await read(CITIES, '{ id: { _ieq: 1 } }')).json as any).errors[0].extensions.code).toBe(
			'GRAPHQL_VALIDATION',
		);

		const optional = await gql(
			'backoffice',
			'items',
			`query ($code: String) { ${CITIES}(filter: { code: { _ieq: $code } }) { id } }`,
			{ token: admin },
		);
		// As every one-value operator at both apps: the condition is not left out.
		expect((optional.json as any).errors[0]).toMatchObject({
			message: 'Invalid query. The filter value for "_ieq" has to be a string, number, or boolean.',
			extensions: { code: 'INVALID_QUERY' },
		});
	});

	it('/graphql/system has them too; Directus answers GRAPHQL_VALIDATION in both scopes', async () => {
		const email = '{ users(filter: { email: { _ieq: "ADMIN@Example.com" } }) { email } }';
		const system = await gql('backoffice', 'system', email, { token: admin });
		expect((system.json as any).data.users).toEqual([{ email: 'admin@example.com' }]);

		for (const [scope, document] of [
			['system', email],
			['items', `{ ${CITIES}(filter: { code: { _ieq: "han" } }) { id } }`],
		] as const) {
			const refused = await gql('directus', scope, document, { token: admin });
			expect(refused.status).toBe(400);
			expect((refused.json as any).errors[0].extensions.code).toBe('GRAPHQL_VALIDATION');
		}
	});
});
