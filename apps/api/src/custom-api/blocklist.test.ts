// Backoffice (spec 042, T044, FR-044..FR-046, R9b): the secret tables and columns, a guard against mistakes.
import { expect, test } from 'vitest';
import { checkBlocklist, SECRET_TABLES, secretColumns } from './blocklist.js';

const hits = (sql: string) => checkBlocklist(sql).map((i) => `${i.type}:${i.invalid}`);

test('the four secret tables, whatever the case or quoting', () => {
	for (const table of SECRET_TABLES) {
		expect(hits(`select id from "${table.toUpperCase()}"`)).toEqual([`custom_api_sql_secret_table:${table}`]);
	}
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
