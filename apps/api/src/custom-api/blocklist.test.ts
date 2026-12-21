// Backoffice (spec 042, T044, FR-044..FR-046, R9b): the secret tables and columns, a guard against mistakes.
import { expect, test } from 'vitest';
import { checkBlocklist, SECRET_TABLES, secretColumns } from './blocklist.js';

const hits = (sql: string) => checkBlocklist(sql).map((i) => `${i.type}:${i.invalid}`);

test('the four secret tables, whatever the case or quoting', () => {
	for (const table of SECRET_TABLES) {
		expect(hits(`select id from "${table.toUpperCase()}"`)).toEqual([`custom_api_sql_secret_table:${table}`]);
	}
});

test('OWASP 2026-12-21: names only a superuser may use on Postgres, also quoted, in a string or with a schema', () => {
	expect(hits(`select pg_read_file('/etc/hostname')`)).toEqual(['custom_api_sql_forbidden:pg_read_file']);
	expect(hits(`select "PG_READ_FILE"('/etc/hostname')`)).toEqual(['custom_api_sql_forbidden:pg_read_file']);
	expect(hits(`select pg_catalog.pg_read_binary_file('/etc/hostname')`)).toEqual([
		'custom_api_sql_forbidden:pg_read_binary_file',
	]);
	expect(hits(`select * from pg_ls_dir('.')`)).toEqual(['custom_api_sql_forbidden:pg_ls_dir']);
	expect(hits(`select set_config('role', 'x', false)`)).toEqual(['custom_api_sql_forbidden:set_config']);
	expect(hits('select rolpassword from pg_authid')).toEqual(['custom_api_sql_forbidden:pg_authid']);
	expect(hits(`select query_to_xml('select 1', false, true, '')`)).toEqual(['custom_api_sql_forbidden:query_to_xml']);
	expect(hits(`select query_to_xml_and_xmlschema('select 1', false, true, '')`)).toEqual([
		'custom_api_sql_forbidden:query_to_xml_and_xmlschema',
	]);
	expect(hits(`select word from ts_stat('select 1')`)).toEqual(['custom_api_sql_forbidden:ts_stat']);

	// Whole names only; the statistics views and current_setting stay.
	expect(hits('select pid, query from pg_stat_activity')).toEqual([]);
	expect(hits(`select current_setting('timezone'), my_set_config, pg_stat_file_count from orders`)).toEqual([]);
});

test('secret columns come from system data (special conceal) plus auth_data', () => {
	expect(secretColumns().get('directus_users')?.sort()).toEqual(['auth_data', 'password', 'tfa_secret', 'token']);
	expect(secretColumns().get('directus_shares')).toEqual(['password']);
});

test('a table with secret columns: refused with * (count(*) too) or a secret column, even in a literal or comment', () => {
	expect(hits('select * from directus_users')).toEqual(['custom_api_sql_secret_column:directus_users.*']);
	expect(hits('select count(*) from directus_users')).toEqual(['custom_api_sql_secret_column:directus_users.*']);
	expect(hits('select u.tfa_secret from directus_users u')).toEqual([
		'custom_api_sql_secret_column:directus_users.tfa_secret',
	]);
	expect(hits("select 'password' as label from directus_users")).toEqual([
		'custom_api_sql_secret_column:directus_users.password',
	]);
	expect(hits('select id from directus_users -- token')).toEqual(['custom_api_sql_secret_column:directus_users.token']);
	expect(hits('select * from directus_shares')).toEqual(['custom_api_sql_secret_column:directus_shares.*']);
});

test('names, emails through a join pass; a secret column name of another table passes; prefixes do not count', () => {
	expect(hits('select o.id, u.first_name, u.email from orders o join directus_users u on u.id = o.owner')).toEqual([]);
	expect(hits('select token from orders')).toEqual([]);
	expect(hits('select id from directus_users_archive')).toEqual([]);
	expect(hits('select password_hint from directus_users')).toEqual([]);
});
