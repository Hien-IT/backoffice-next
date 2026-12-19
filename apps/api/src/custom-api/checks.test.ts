// Backoffice (spec 042, T044): every save-time rule (data-model "Lỗi khi lưu", research R8, M-7, M-11).
import { describe, expect, test } from 'vitest';
import { checkDefinition, checkSql, scan, withoutTrailingSemicolon, type DefinitionInput } from './checks.js';
import type { EndpointParam, EndpointStep } from './types.js';

const NAMES = new Set(['status', 'ids', 'current_user', 'current_role']);
const types = (sql: string, usage: 'get' | 'step' = 'get', vendor: 'postgres' | 'mysql' | 'sqlite' = 'postgres') =>
	checkSql(sql, usage, vendor, NAMES).map((i) => (i.invalid ? `${i.type}:${i.invalid}` : i.type));

describe('scan', () => {
	test('blanks literals, quoted identifiers and comments, keeps the length', () => {
		const sql = `select 'a;b''c' as "x;y", \`z\` -- c;\n/* d; */ from t`;
		const out = scan(sql);

		expect(out).toHaveLength(sql.length);
		expect(out).not.toContain(';');
		expect(out).toContain('select');
		expect(out).toContain('from t');
	});

	test('an unclosed literal runs to the end', () => {
		expect(scan("select 'a;")).toBe("select '  ");
	});

	test('one trailing ; is dropped, a comment after it stays', () => {
		expect(withoutTrailingSemicolon('select 1; ')).toBe('select 1 ');
		expect(withoutTrailingSemicolon('select 1; -- end')).toBe('select 1 -- end');
		expect(withoutTrailingSemicolon("select ';'")).toBe("select ';'");
	});
});

describe('checkSql', () => {
	test('valid selects', () => {
		expect(types('select id from orders where status = :status')).toEqual([]);
		expect(types('with x as (select 1 as a) select a from x;')).toEqual([]);
		expect(types('select id from orders where owner = :current_user and id in (:ids)')).toEqual([]);
		expect(types("select '10:30' as t, x::int, 'a\\:b' from t")).toEqual([]);
	});

	test('required, multiple, kind', () => {
		expect(types('  ')).toEqual(['custom_api_sql_required']);
		expect(types('select 1; select 2')).toContain('custom_api_sql_multiple');
		expect(types('insert into t values (1)')).toEqual(
			expect.arrayContaining(['custom_api_sql_kind:insert', 'custom_api_sql_forbidden:insert']),
		);
		expect(types('update t set a = 1', 'step')).toEqual([]);
		expect(types('vacuum', 'step')).toContain('custom_api_sql_kind:vacuum');
	});

	test('forbidden words, in code only', () => {
		expect(types('select 1 from t where x in (select 1); commit')).toContain('custom_api_sql_forbidden:commit');
		expect(types('with x as (delete from t returning *) select * from x')).toContain('custom_api_sql_forbidden:delete');
		expect(types("select 'drop table t' as a, release_date from t")).toEqual([]);
		expect(types('select * from t for update')).toContain('custom_api_sql_forbidden:update');
		expect(types('with x as (update t set a = 1 returning a) select a from x', 'step')).toContain(
			'custom_api_sql_forbidden:update',
		);
		expect(types('insert into t (a) select a from s', 'step')).toEqual([]);
	});

	test('M-7: into outfile and into dumpfile are refused', () => {
		expect(types("select * from t into outfile '/tmp/x'", 'get', 'mysql')).toContain(
			'custom_api_sql_forbidden:into outfile',
		);
		expect(types("select a from t into   dumpfile '/tmp/x'", 'get', 'mysql')).toContain(
			'custom_api_sql_forbidden:into dumpfile',
		);
	});

	test('M-11: ? by vendor', () => {
		// Postgres turns every bare ? into $n, in literals too.
		expect(types("select 'a?b'", 'get', 'postgres')).toContain('custom_api_sql_placeholder:?');
		expect(types("select data \\? 'k' from t", 'get', 'postgres')).toEqual([]);
		// MySQL, SQLite: a ? in a literal is text; outside it is a positional placeholder.
		expect(types("select 'a?b'", 'get', 'mysql')).toEqual([]);
		expect(types('select a from t where b = ?', 'get', 'mysql')).toContain('custom_api_sql_placeholder:?');
		expect(types("select 'a?b'", 'get', 'sqlite')).toEqual([]);
		// SQLite keeps the \ of \?.
		expect(types("select 'a\\?b'", 'get', 'sqlite')).toContain('custom_api_sql_placeholder:\\?');
		expect(types("select 'a\\?b'", 'get', 'mysql')).toEqual([]);
	});

	test(':name: (identifier binding) is refused', () => {
		expect(types('select :status: from t')).toContain('custom_api_sql_placeholder::status:');
	});

	test('unknown names; server names (__limit) are unknown too', () => {
		expect(types('select a from t where b = :other')).toEqual(['custom_api_sql_unknown_name:other']);
		expect(types('select a from t limit :__limit')).toEqual(['custom_api_sql_unknown_name:__limit']);
		expect(types("select 'a:b' from t")).toEqual(['custom_api_sql_unknown_name:b']);
	});

	test('a declared name right after :: is refused', () => {
		expect(types('select a::status from t')).toEqual(['custom_api_sql_cast_name:status']);
	});

	test('blocklist', () => {
		expect(types('select id from directus_sessions')).toEqual(['custom_api_sql_secret_table:directus_sessions']);
		expect(types('select u.email from orders o join directus_users u on u.id = o.owner')).toEqual([]);
		expect(types('select * from directus_users')).toEqual(['custom_api_sql_secret_column:directus_users.*']);
		expect(types('select count(*) from directus_users')).toEqual(['custom_api_sql_secret_column:directus_users.*']);
		expect(types('select token from directus_users')).toEqual(['custom_api_sql_secret_column:directus_users.token']);
		expect(types('select auth_data from directus_users')).toEqual([
			'custom_api_sql_secret_column:directus_users.auth_data',
		]);
		expect(types('select password from directus_shares')).toEqual([
			'custom_api_sql_secret_column:directus_shares.password',
		]);
	});
});

const p = (over: Partial<EndpointParam>): EndpointParam => ({
	name: 'status',
	in: 'query',
	type: 'string',
	array: false,
	max_items: null,
	required: false,
	default: null,
	min: null,
	max: null,
	max_length: null,
	...over,
});

const s = (over: Partial<EndpointStep>): EndpointStep => ({
	name: 'order',
	sql: 'insert into orders (total) values (:total) returning id',
	min_rows: null,
	max_rows: null,
	outputs: [],
	...over,
});

const def = (over: Partial<DefinitionInput>): DefinitionInput => ({
	method: 'GET',
	path: '/orders',
	params: [p({})],
	sql: 'select id from orders where status = :status',
	steps: null,
	row_limit: 100,
	timeout: 5,
	...over,
});

const issues = (input: DefinitionInput, vendor: 'postgres' | 'mysql' | 'sqlite' = 'postgres') =>
	checkDefinition(input, vendor).map((i) => `${i.field}:${i.type}`);

describe('checkDefinition', () => {
	test('a valid GET and a valid POST', () => {
		expect(issues(def({}))).toEqual([]);
		expect(
			issues(
				def({
					method: 'POST',
					path: '/orders',
					params: [p({ name: 'total', in: 'body', type: 'number' })],
					sql: null,
					steps: [
						s({ outputs: ['id'], min_rows: 1, max_rows: 1 }),
						s({ name: 'line', sql: 'insert into lines (o) values (:order_id)' }),
					],
				}),
			),
		).toEqual([]);
	});

	test('path format and path params', () => {
		expect(issues(def({ path: '/Orders' }))).toEqual(['path:custom_api_path_format']);
		expect(issues(def({ path: '/orders/:id' }))).toEqual(['path:custom_api_path_params']);
		expect(issues(def({ path: '/orders/:status', params: [p({ in: 'path' })] }))).toEqual([]);
	});

	test('names: format, reserved, duplicate', () => {
		expect(issues(def({ params: [p({ name: 'Status' })], sql: 'select 1' }))).toEqual([
			'params.0.name:custom_api_name_format',
		]);
		expect(issues(def({ params: [p({ name: 'current_user' })], sql: 'select 1' }))).toEqual([
			'params.0.name:custom_api_name_reserved',
		]);
		expect(issues(def({ params: [p({ name: 'access_token' })], sql: 'select 1' }))).toEqual([
			'params.0.name:custom_api_name_reserved',
		]);
		expect(issues(def({ params: [p({}), p({})] }))).toEqual(['params.1.name:custom_api_name_duplicate']);
		expect(issues(def({ params: [p({ name: 'filter' })], sql: 'select :filter' }))).toEqual([]);
	});

	test('param rules', () => {
		const rule = (param: Partial<EndpointParam>, method = 'GET') =>
			issues(
				def({
					method,
					params: [p(param)],
					sql: method === 'GET' ? 'select :status' : null,
					steps: method === 'GET' ? null : [s({ sql: 'select :status' })],
				}),
			);

		expect(rule({ in: 'body' })).toEqual(['params.0.in:custom_api_param_rule']);
		expect(rule({ in: 'body' }, 'POST')).toEqual([]);
		expect(rule({ type: 'json' })).toEqual(['params.0.type:custom_api_param_rule']);
		expect(rule({ array: true, in: 'path' })).toContain('params.0.array:custom_api_param_rule');
		expect(rule({ max_items: 5 })).toEqual(['params.0.max_items:custom_api_param_rule']);
		expect(rule({ array: true, max_items: 5, default: ['a'] })).toEqual([]);
		expect(rule({ default: 3 })).toEqual(['params.0.default:custom_api_param_rule']);
		expect(rule({ type: 'integer', default: 3, min: 1, max: 5 })).toEqual([]);
		expect(rule({ type: 'integer', default: 9, min: 1, max: 5 })).toEqual(['params.0.default:custom_api_param_rule']);
		expect(rule({ type: 'integer', min: 5, max: 1 })).toEqual(['params.0.max:custom_api_param_rule']);
		expect(rule({ min: 1 })).toEqual(['params.0.min:custom_api_param_rule']);
		expect(rule({ type: 'integer', max_length: 3 })).toEqual(['params.0.max_length:custom_api_param_rule']);
		expect(rule({ type: 'date', default: '2026-12-19' })).toEqual([]);
		expect(rule({ type: 'uuid', default: 'x' })).toEqual(['params.0.default:custom_api_param_rule']);
	});

	test('steps count and SQL by method', () => {
		expect(issues(def({ steps: [s({})] }))).toContain('steps:custom_api_steps_count');
		expect(issues(def({ method: 'POST', steps: [], params: [], sql: null }))).toEqual(['steps:custom_api_steps_count']);
		expect(issues(def({ method: 'POST', params: [], sql: 'select 1', steps: [s({ sql: 'select 1' })] }))).toEqual([
			'sql:custom_api_steps_count',
		]);
		expect(
			issues(
				def({
					method: 'PATCH',
					params: [],
					sql: null,
					steps: Array.from({ length: 11 }, (_, i) => s({ name: `s${i}`, sql: 'select 1' })),
				}),
			),
		).toEqual(['steps:custom_api_steps_count']);
	});

	test('step outputs: names of later steps only, unique', () => {
		const later = issues(
			def({
				method: 'POST',
				params: [],
				sql: null,
				steps: [s({ name: 'a', sql: 'select :b_id' }), s({ name: 'b', sql: 'select 1 as id', outputs: ['id'] })],
			}),
		);

		expect(later).toEqual(['steps.0.sql:custom_api_sql_unknown_name']);

		const clash = issues(
			def({
				method: 'POST',
				params: [p({ name: 'a_id', in: 'body' })],
				sql: null,
				steps: [s({ name: 'a', sql: 'select 1 as id', outputs: ['id'] })],
			}),
		);

		expect(clash).toEqual(['steps.0.outputs:custom_api_name_duplicate']);
	});

	test('step rows: none on a select, min not above max', () => {
		const one = (step: Partial<EndpointStep>) =>
			issues(def({ method: 'POST', params: [], sql: null, steps: [s({ sql: 'update t set a = 1', ...step })] }));

		expect(one({ min_rows: 2, max_rows: 1 })).toEqual(['steps.0.min_rows:custom_api_param_rule']);
		expect(one({ min_rows: 2, max_rows: -1 })).toEqual([]);
		expect(one({ sql: 'select 1', min_rows: 1 })).toEqual(['steps.0.min_rows:custom_api_param_rule']);
	});

	test('row_limit and timeout: positive or -1', () => {
		expect(issues(def({ row_limit: 0, timeout: 0 }))).toEqual([
			'row_limit:custom_api_row_limit',
			'timeout:custom_api_timeout',
		]);
		expect(issues(def({ row_limit: -1, timeout: -1 }))).toEqual([]);
		expect(issues(def({ row_limit: 1.5, timeout: -2 }))).toEqual([
			'row_limit:custom_api_row_limit',
			'timeout:custom_api_timeout',
		]);
	});
});
