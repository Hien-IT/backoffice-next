// Spec 042 (T021, T045, T057, contracts/tests.md): the definitions at Backoffice. CRUD by the admin only, one
// FAILED_VALIDATION per broken save rule with the box (`field`) and the rule (`type`), unique (method, path) and path shape,
// and backoffice_endpoints kept out of /items like every backoffice_* table (D-237.2). The /collections, /fields, OAS and
// GraphQL comparisons of the two apps drop backoffice_* through the normalizers (schema/overview, graphql/schema).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, createUser, type TestUser } from '../permissions/fixtures.js';
import {
	bo,
	call,
	cleanupEndpoints,
	createEndpoint,
	errorOf,
	failures,
	MANAGE,
	POSTGRES,
	prefix,
	SUPPORTED,
	VENDOR,
} from './helpers.js';

const base = prefix('definitions');
const MYSQL = !POSTGRES && VENDOR !== 'sqlite3';

// OWASP run 2026-12-21 (spec 042 Clarifications): [case, sql, what the error names]. The syntax a database reads another
// way than the save scanner, per vendor, then the names only a Postgres superuser may use, refused on every vendor.
const REFUSED: [string, string, string][] = [
	...((POSTGRES
		? [
				['dollar-quoted string', 'select $$a$$ as a', '$$'],
				['nested comment', 'select 1 as a /* x /* y */ z */', '/* /*'],
				['backtick', 'select 1 as `a`', '`'],
				['string ending in a backslash', "select 'a\\' as a", "\\'"],
				['U& string', "select U&'\\0041' as a", 'U&'],
			]
		: MYSQL
			? [
					['executable comment', 'select 1 /*! as a */', '/*!'],
					['# comment', 'select 1 as a # c', '#'],
					['-- without a space', 'select 1 as a --c', '--c'],
					['backslash before a quote', "select 'a\\'' as a", "\\'"],
				]
			: [['bracket identifier', 'select 1 as [a]', '[']]) as [string, string, string][]),
	['server file function', "select pg_read_file('/etc/hostname') as f", 'pg_read_file'],
	['quoted function name', `select "PG_LS_DIR"('.') as f`, 'pg_ls_dir'],
	['session setting', "select set_config('a.b', 'c', false) as s", 'set_config'],
	['SQL from a string', "select query_to_xml('select 1', false, true, '') as x", 'query_to_xml'],
	['role passwords', 'select rolname from pg_authid', 'pg_authid'],
];
let user: TestUser;

beforeAll(async () => {
	user = await createUser('backoffice', 'custom-api-definitions');
}, 60_000);

afterAll(async () => {
	await cleanupEndpoints();
	await cleanup();
}, 60_000);

describe.skipIf(!SUPPORTED)(`definitions on ${VENDOR}`, () => {
	it('create, read, list, update, delete; defaults filled, path_shape written, id a uuid v4', async () => {
		const created = await bo('POST', MANAGE, {
			body: {
				name: 'Orders',
				method: 'GET',
				path: `${base}/orders/:status`,
				params: [{ name: 'status', in: 'path', type: 'string' }],
				sql: 'select :status as s',
			},
		});
		expect(created.status, JSON.stringify(created.json)).toBe(200);
		const row = created.json.data;
		expect(row).toMatchObject({
			status: 'active',
			path_shape: `${base}/orders/:`,
			policies: [],
			steps: null,
			row_limit: 100,
			timeout: 5,
			params: [{ name: 'status', in: 'path', type: 'string', required: false, array: false }],
		});
		expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

		expect((await bo('GET', `${MANAGE}/${row.id}`)).json.data.name).toBe('Orders');
		const list = (await bo('GET', MANAGE)).json.data as { id: string }[];
		expect(list.map((r) => r.id)).toContain(row.id);

		const updated = await bo('PATCH', `${MANAGE}/${row.id}`, { body: { status: 'inactive', row_limit: -1 } });
		expect(updated.json.data).toMatchObject({ status: 'inactive', row_limit: -1, sql: 'select :status as s' });

		expect((await bo('DELETE', `${MANAGE}/${row.id}`)).status).toBe(204);
		expect((await bo('GET', `${MANAGE}/${row.id}`)).status).toBe(403);
	});

	it('a user who is not admin gets 403 on every route, even with an id that exists', async () => {
		const { id } = await createEndpoint({ path: `${base}/admin-only`, sql: 'select 1 as one' });
		for (const [method, path] of [
			['GET', MANAGE],
			['GET', `${MANAGE}/${id}`],
			['PATCH', `${MANAGE}/${id}`],
			['DELETE', `${MANAGE}/${id}`],
			['POST', `${MANAGE}/test`],
		] as const) {
			expect((await bo(method, path, { token: user.token, body: { name: 'x' } })).status, `${method} ${path}`).toBe(
				403,
			);
		}
	});

	it('same (method, path) and same path shape: 400 on the path; another method may share the path', async () => {
		await createEndpoint({
			path: `${base}/dup/:id`,
			params: [{ name: 'id', in: 'path', type: 'integer' }],
			sql: 'select :id as id',
		});

		const same = await bo('POST', MANAGE, {
			body: {
				name: 'x',
				method: 'GET',
				path: `${base}/dup/:id`,
				params: [{ name: 'id', in: 'path', type: 'integer' }],
				sql: 'select :id as id',
			},
		});
		expect(same.status).toBe(400);
		expect(errorOf(same)?.extensions).toMatchObject({ code: 'RECORD_NOT_UNIQUE', field: 'path' });

		const shape = await bo('POST', MANAGE, {
			body: {
				name: 'x',
				method: 'GET',
				path: `${base}/dup/:key`,
				params: [{ name: 'key', in: 'path', type: 'integer' }],
				sql: 'select :key as id',
			},
		});
		expect(failures(shape)).toEqual(['FAILED_VALIDATION:path:custom_api_path_shape']);

		await createEndpoint({
			method: 'POST',
			path: `${base}/dup/:id`,
			params: [{ name: 'id', in: 'path', type: 'integer' }],
			sql: 'select :id as id',
		});
	});

	it.each<[string, Record<string, unknown>, string[]]>([
		['path format', { path: '/Upper/case' }, ['FAILED_VALIDATION:path:custom_api_path_format']],
		[
			'path parameter not declared',
			{ path: `${base}/rule/:missing` },
			['FAILED_VALIDATION:path:custom_api_path_params'],
		],
		[
			'parameter name format',
			{ params: [{ name: 'Bad-Name', in: 'query', type: 'string' }], sql: 'select 1' },
			['FAILED_VALIDATION:params.0.name:custom_api_name_format'],
		],
		[
			'reserved name',
			{ params: [{ name: 'current_user', in: 'query', type: 'string' }], sql: 'select 1' },
			['FAILED_VALIDATION:params.0.name:custom_api_name_reserved'],
		],
		[
			'duplicate name',
			{
				params: [
					{ name: 'a', in: 'query', type: 'string' },
					{ name: 'a', in: 'query', type: 'string' },
				],
				sql: 'select :a as a',
			},
			['FAILED_VALIDATION:params.1.name:custom_api_name_duplicate'],
		],
		[
			'body parameter on GET',
			{ params: [{ name: 'a', in: 'body', type: 'string' }], sql: 'select :a as a' },
			['FAILED_VALIDATION:params.0.in:custom_api_param_rule'],
		],
		['sql required', { sql: '' }, ['FAILED_VALIDATION:sql:custom_api_sql_required']],
		['two statements', { sql: 'select 1; select 2' }, ['FAILED_VALIDATION:sql:custom_api_sql_multiple']],
		[
			'not a select',
			{ sql: 'update t set a = 1' },
			['FAILED_VALIDATION:sql:custom_api_sql_kind', 'FAILED_VALIDATION:sql:custom_api_sql_forbidden'],
		],
		[
			'write inside a with',
			{ sql: 'with x as (delete from t returning 1) select * from x' },
			['FAILED_VALIDATION:sql:custom_api_sql_forbidden'],
		],
		[
			'into outfile (M-7)',
			{ sql: "select 1 into outfile '/tmp/x'" },
			['FAILED_VALIDATION:sql:custom_api_sql_forbidden'],
		],
		[
			'positional placeholder (M-11)',
			{ sql: 'select 1 where 1 = ?' },
			['FAILED_VALIDATION:sql:custom_api_sql_placeholder'],
		],
		['identifier binding', { sql: 'select 1 from :table:' }, ['FAILED_VALIDATION:sql:custom_api_sql_placeholder']],
		['unknown name', { sql: 'select :nope as x' }, ['FAILED_VALIDATION:sql:custom_api_sql_unknown_name']],
		[
			'secret table',
			{ sql: 'select id from directus_sessions' },
			['FAILED_VALIDATION:sql:custom_api_sql_secret_table'],
		],
		[
			'secret column',
			{ sql: 'select password from directus_users' },
			['FAILED_VALIDATION:sql:custom_api_sql_secret_column'],
		],
		[
			'star on directus_users',
			{ sql: 'select * from directus_users' },
			['FAILED_VALIDATION:sql:custom_api_sql_secret_column'],
		],
		[
			'eleven statements in a POST script',
			{ method: 'POST', sql: Array(11).fill('select 1 as a').join(';\n') },
			['FAILED_VALIDATION:sql:custom_api_statements_count'],
		],
		[
			'SQL over 20 000 characters',
			{ sql: `select 1 as a /* ${'x'.repeat(20_000)} */` },
			['FAILED_VALIDATION:sql:custom_api_sql_length'],
		],
		['row limit 0', { row_limit: 0 }, ['FAILED_VALIDATION:row_limit:custom_api_row_limit']],
		['timeout 0', { timeout: 0 }, ['FAILED_VALIDATION:timeout:custom_api_timeout']],
	])('SC-009 %s: 400 with the box and the rule', async (_case, change, expected) => {
		const answer = await bo('POST', MANAGE, {
			body: {
				name: 'x',
				method: 'GET',
				path: `${base}/rule/${Math.random().toString(16).slice(2, 8)}`,
				sql: 'select 1 as one',
				...change,
			},
		});
		expect(answer.status, JSON.stringify(answer.json)).toBe(400);
		expect(failures(answer).sort()).toEqual([...expected].sort());
	});

	it.each(REFUSED)('OWASP 2026-12-21 %s: 400 custom_api_sql_forbidden naming it', async (_case, sql, invalid) => {
		const answer = await bo('POST', MANAGE, {
			body: { name: 'x', method: 'GET', path: `${base}/refused/${Math.random().toString(16).slice(2, 8)}`, sql },
		});
		expect(answer.status, JSON.stringify(answer.json)).toBe(400);
		const named = (answer.json.errors as { extensions: { type?: string; invalid?: string } }[])
			.filter((error) => error.extensions.type === 'custom_api_sql_forbidden')
			.map((error) => error.extensions.invalid);
		expect(named).toContain(invalid);
	});

	it('a join to directus_users for names and emails is saved (FR-046)', async () => {
		await createEndpoint({
			path: `${base}/names`,
			sql: 'select u.first_name, u.email from directus_users u where u.id = :current_user',
		});
	});

	it('path_shape sent from outside: 400 INVALID_PAYLOAD', async () => {
		const answer = await bo('POST', MANAGE, {
			body: { name: 'x', method: 'GET', path: `${base}/shape`, sql: 'select 1 as one', path_shape: '/x' },
		});
		expect(answer.status).toBe(400);
		expect(errorOf(answer)?.extensions['code']).toBe('INVALID_PAYLOAD');
	});
});

describe('D-237.2: backoffice_endpoints is a hidden system collection at Backoffice', () => {
	it('403 on /items and no GraphQL type at Backoffice; the Directus admin reads it like any table it does not manage', async () => {
		expect((await call('backoffice', 'GET', '/items/backoffice_endpoints')).status).toBe(403);

		const schema = await call('backoffice', 'POST', '/graphql/system', {
			body: { query: '{ __schema { types { name } } }' },
		});
		expect(schema.status).toBe(200);
		expect(JSON.stringify(schema.json)).not.toMatch(/backoffice_endpoints/);

		expect((await call('directus', 'GET', '/items/backoffice_endpoints?limit=1')).status).toBe(200);
	});
});
