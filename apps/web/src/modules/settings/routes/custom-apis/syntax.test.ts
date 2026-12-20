// Backoffice (spec 042, owner change 2026-12-21): the hint of the SQL editor with the real parser: a syntax error with
// its place; tables and columns the schema lacks, without flagging aliases, CTE names or the columns of a table it
// cannot see.
import { expect, test } from 'vitest';
import { syntaxHint } from './syntax.ts';

const SCHEMA = new Map([
	['orders', new Set(['id', 'status', 'total'])],
	['notes', new Set(['id', 'order_id', 'text'])],
]);

const hint = (sql: string, vendor: string | null = 'postgres', schema = SCHEMA) => syntaxHint(sql, vendor, schema);

test('a syntax error gives its line and column; no vendor, an unknown vendor or empty SQL give nothing', async () => {
	expect(await hint('select 1 as a;\nselect a frm orders')).toMatchObject({ kind: 'syntax', line: 2 });
	expect(await hint('select frm', null)).toBeNull();
	expect(await hint('select frm', 'oracle')).toBeNull();
	expect(await hint('  ')).toBeNull();
});

test('names in the schema, aliases, CTE names, parameters and * give nothing', async () => {
	for (const vendor of ['postgres', 'mysql', 'sqlite']) {
		expect(
			await hint(
				'select o.id, total as t, n.text from orders o join notes n on n.order_id = o.id where o.status = :status order by t',
				vendor,
			),
		).toBeNull();
	}

	expect(await hint('select n from (select count(*) n from orders) x order by n')).toBeNull();
	expect(await hint('with x as (select id from orders) select count(*) as c from x')).toBeNull();
	expect(await hint("insert into orders (status) values ('new') returning id as order_id")).toBeNull();
	expect(await hint('select * from Orders')).toBeNull();
	expect(await hint('select * from information_schema.tables')).toBeNull();
});

test('a table or a column the schema lacks is named; columns of an unknown table are not checked one by one', async () => {
	expect(await hint('select id from order_lines')).toEqual({ kind: 'names', names: ['order_lines'] });
	expect(await hint('select o.nope, statu from orders o')).toEqual({ kind: 'names', names: ['orders.nope', 'statu'] });
	expect(await hint("update orders set state = 'x' where id = :id")).toEqual({ kind: 'names', names: ['state'] });
	expect(await hint('select o.id from orders o join gone g on g.id = o.id where x = 1')).toEqual({
		kind: 'names',
		names: ['gone'],
	});
});

test('without a schema names are not checked', async () => {
	expect(await hint('select id from order_lines', 'postgres', new Map())).toBeNull();
});
