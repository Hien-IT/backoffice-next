// Backoffice (spec 042, T044): every save-time rule (data-model "Lỗi khi lưu", research R8, M-7, M-11).
import { describe, expect, test } from 'vitest';
import {
	bindingNames,
	checkDefinition,
	checkSql,
	scan,
	splitStatements,
	withoutTrailingSemicolon,
	type DefinitionInput,
} from './checks.js';
import type { EndpointParam } from './types.js';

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

	test('OWASP 2026-12-21: syntax the database reads another way than the scanner is refused', () => {
		// Postgres: dollar quoting, nested comments, backslash escapes, a backtick.
		expect(
			types("with a as (select $$'$$ as x), d as (delete from t returning 1 /* ' */) select * from d", 'step'),
		).toContain('custom_api_sql_forbidden:$$');
		expect(types("select $tag$ ' $tag$ as a")).toContain('custom_api_sql_forbidden:$$');
		expect(types("select 1 /* /* */ ' */ as a, '' /* ' */")).toContain('custom_api_sql_forbidden:/* /*');
		expect(types("select E'\\'' as a, 1 /* ' */")).toContain("custom_api_sql_forbidden:\\'");
		expect(types('select 1 as `a`')).toContain('custom_api_sql_forbidden:`');

		// MySQL: text that runs inside a comment, # comments, -- without a space, backslash escapes.
		expect(types("select 1 /*! into outfile '/x' */", 'step', 'mysql')).toContain('custom_api_sql_forbidden:/*!');
		expect(types("select 1 /*M! into outfile '/x' */", 'step', 'mysql')).toContain('custom_api_sql_forbidden:/*M!');
		expect(types("select '\\'' as a, 2 into outfile '/x' -- '", 'step', 'mysql')).toContain(
			"custom_api_sql_forbidden:\\'",
		);
		expect(types("select 1 # '\n into outfile '/x' -- '", 'step', 'mysql')).toContain('custom_api_sql_forbidden:#');
		expect(types("select 1 --1 into outfile '/x'", 'step', 'mysql')).toContain('custom_api_sql_forbidden:--1');

		// SQLite: a quote inside a [bracket] name.
		expect(types("select 1 as [a'b], 2 as [c'd]", 'get', 'sqlite')).toContain('custom_api_sql_forbidden:[');

		// Postgres ends a line comment at \r: what follows is code.
		expect(types('select 1 -- c\rfrom t; commit')).toContain('custom_api_sql_forbidden:commit');

		// Still allowed: an even run of backslashes, a backslash away from the quote, plain comments, hints.
		expect(types("select 'a\\\\' as a, '%\\_%' as b, `c` /*+ hint */ from t -- d", 'get', 'mysql')).toEqual([]);
		expect(types("select '%\\_%' as b, \"c\" /* d */ from t -- e")).toEqual([]);
		expect(types("select 'a$$b' as a, json_extract(j, '$[0]') as b from t", 'get', 'sqlite')).toEqual([]);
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

	test('OWASP 2026-12-21: a Postgres U& name or string is refused, since it hides a blocked name', () => {
		expect(types(`select U&"pg\\005fread\\005ffile"('/etc/hostname')`)).toEqual(['custom_api_sql_forbidden:U&']);
		expect(types(`select u&'\\0041' as a`)).toEqual(['custom_api_sql_forbidden:U&']);
		expect(types(`select 'U&"x"' as a, u & 1 as b from t`)).toEqual([]);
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

const def = (over: Partial<DefinitionInput>): DefinitionInput => ({
	method: 'GET',
	path: '/orders',
	params: [p({})],
	sql: 'select id from orders where status = :status',
	row_limit: 100,
	timeout: 5,
	...over,
});

const issues = (input: DefinitionInput, vendor: 'postgres' | 'mysql' | 'sqlite' = 'postgres') =>
	checkDefinition(input, vendor).map((i) => `${i.field}${i.statement ? `.${i.statement}` : ''}:${i.type}`);

const script = (sql: string, params: EndpointParam[] = []) => def({ method: 'POST', params, sql });

describe('splitStatements', () => {
	test('splits at each ; outside literals and comments, drops blank pieces', () => {
		expect(
			splitStatements(`insert into t (a) values (';') returning id;\n-- note; here\nupdate t set a = 1;\n`),
		).toEqual([`insert into t (a) values (';') returning id`, `-- note; here\nupdate t set a = 1`]);
		expect(splitStatements('select 1')).toEqual(['select 1']);
		expect(splitStatements(' ; -- only a comment ;')).toEqual([]);
	});
});

describe('bindingNames', () => {
	test('names as Knex reads them: no escape, identifier, cast or number', () => {
		expect([...bindingNames(`select :a, \\:b, :c:, x::int, :1, :order_id`)]).toEqual(['a', 'order_id']);
	});
});

describe('checkDefinition', () => {
	test('a valid GET and a valid POST script', () => {
		expect(issues(def({}))).toEqual([]);
		expect(
			issues(
				script(
					`insert into orders (total) values (:total) returning id as order_id;
					insert into lines (o) values (:order_id)`,
					[p({ name: 'total', in: 'body', type: 'number' })],
				),
			),
		).toEqual([]);
	});

	test('OWASP 2026-12-21: SQL longer than 20 000 characters is refused before any other SQL rule', () => {
		const long = 'select 1 ' + '/*'.repeat(10_000);
		expect(issues(def({ sql: long }))).toEqual(['sql:custom_api_sql_length']);
		expect(issues(script(long, []))).toEqual(['sql:custom_api_sql_length']);
		expect(issues(def({ sql: 'select 1 -- ' + 'x'.repeat(19_988) }))).toEqual([]);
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
					sql: 'select :status',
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

	test('a script: 1 to 10 statements, each checked with its number', () => {
		expect(issues(script(''))).toEqual(['sql:custom_api_sql_required']);
		expect(issues(script(Array.from({ length: 11 }, () => 'select 1').join(';')))).toEqual([
			'sql:custom_api_statements_count',
		]);
		expect(issues(script('select 1; delete from t'))).toEqual([
			'sql.2:custom_api_sql_kind',
			'sql.2:custom_api_sql_forbidden',
		]);
		// A GET keeps one statement.
		expect(issues(def({ sql: 'select 1; select 2' }))).toEqual(['sql:custom_api_sql_multiple']);
	});

	test('a later statement may use a word of an earlier one, never a name nothing mentions before it', () => {
		expect(issues(script('select :order_id; insert into t (a) values (1) returning id as order_id'))).toEqual([
			'sql.1:custom_api_sql_unknown_name',
		]);
		expect(issues(script('insert into t (a) values (1) returning ID AS Order_Id; update t set b = :order_id'))).toEqual(
			[],
		);
		expect(issues(script('select last_insert_id() as order_id; update t set b = :order_idd'))).toEqual([
			'sql.2:custom_api_sql_unknown_name',
		]);
		// A cast may take a returned word (each statement only gets the values it names), not a parameter (M-11).
		expect(issues(script('select 1 as text; select id::text from t'))).toEqual([]);
		expect(issues(script('select id::status from t', [p({ name: 'status', in: 'body' })]))).toEqual([
			'sql.1:custom_api_sql_cast_name',
		]);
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
