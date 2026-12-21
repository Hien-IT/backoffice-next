// Backoffice (spec 042, T024, T062): the GET runner and the steps of POST/PATCH on a real SQLite database (Postgres and MySQL: parity
// tests/parity/src/custom-api/read.test.ts and research M-1..M-12).
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	asBinding,
	CustomApiRunError,
	databaseCode,
	effectiveLimit,
	runSelect,
	runWrite,
	selectSql,
	type StepCount,
	StepMissingColumnError,
} from './runner.js';

let db: Knex;

// About 1 s of work on SQLite, enough to outlast a 0.2 s timeout.
const SLOW =
	'with recursive r(i) as (select 1 union all select i + 1 from r where i < 50000000) select count(*) as n from r';

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await db.schema.createTable('orders', (t) => {
		t.increments('id');
		t.string('status');
		t.integer('total');
	});
	await db('orders').insert(Array.from({ length: 30 }, (_, i) => ({ status: i % 2 ? 'paid' : 'open', total: i })));
});

afterEach(async () => {
	await db.destroy();
});

const run = (sql: string, over: Partial<Parameters<typeof runSelect>[2]> = {}) =>
	runSelect(db, 'sqlite', { sql, bindings: {}, limit: 100, timeout: 5, ...over });

const failure = async (promise: Promise<unknown>) => {
	try {
		await promise;
	} catch (error) {
		return error as CustomApiRunError;
	}

	throw new Error('expected a failure');
};

describe('runSelect (SQLite)', () => {
	test('named bindings, arrays split (M-10), trailing ; and -- comment (M-9)', async () => {
		const rows = await run('select id from orders where status = :status and id in (:ids) order by id; -- end', {
			bindings: { status: 'paid', ids: [2, 4, 5] },
		});

		expect(rows).toEqual([{ id: 2 }, { id: 4 }]);
	});

	test('the row limit caps the result; null = all rows', async () => {
		expect(await run('select id from orders', { limit: 3 })).toHaveLength(3);
		expect(await run('select id from orders', { limit: null })).toHaveLength(30);
	});

	test('FR-020 (M-8): the select runs with query_only on; a second statement does not run (M-2)', async () => {
		expect(await run('select query_only as q from pragma_query_only')).toEqual([{ q: 1 }]);
		expect(await failure(run("select 1; insert into orders (status) values ('x')"))).toBeInstanceOf(CustomApiRunError);
		expect(await db('orders').count({ n: '*' })).toEqual([{ n: 30 }]);
	});

	test('M-8: query_only is set off again, the connection writes after a read', async () => {
		await run('select id from orders', { limit: 1 });
		expect(await db.raw('PRAGMA query_only')).toEqual([{ query_only: 0 }]);
		await db('orders').insert({ status: 'after', total: 1 });
		expect(await db('orders').where({ status: 'after' }).count({ n: '*' })).toEqual([{ n: 1 }]);
	});

	test('a database error keeps its message (log, test run) and gives a filtered code', async () => {
		const error = await failure(run('select nope from orders'));

		expect(error.databaseCode).toBe('SQLITE_ERROR');
		expect(error.message).toContain('nope');
	});

	test('FR-022: a statement past its timeout stops with TIMEOUT', async () => {
		const started = Date.now();
		const error = await failure(run(SLOW, { timeout: 0.2 }));

		expect(error.databaseCode).toBe('TIMEOUT');
		expect(Date.now() - started).toBeLessThan(2000);
		expect(await run('select 1 as one')).toEqual([{ one: 1 }]);
	});

	test('FR-037: an abort (the caller left) stops the statement; not counted as a timeout', async () => {
		const abort = new AbortController();
		setTimeout(() => abort.abort(), 100);

		const error = await failure(run(SLOW, { timeout: -1, signal: abort.signal }));
		expect(error.databaseCode).toBe('CLIENT_CLOSED');
	});

	test('an abort before the statement runs runs nothing', async () => {
		const abort = new AbortController();
		abort.abort();

		expect((await failure(run('select 1', { signal: abort.signal }))).databaseCode).toBe('CLIENT_CLOSED');
	});
});

const write = (statements: string[], over: Partial<Parameters<typeof runWrite>[2]> = {}, counts: StepCount[] = []) =>
	runWrite(db, 'sqlite', { statements, bindings: {}, limit: 100, timeout: 5, ...over }, counts);

const count = async () => Number((await db('orders').count({ n: '*' }).first())?.['n']);

describe('runWrite (SQLite)', () => {
	test('statements commit together; a returned column is a value for the later ones; the last one answers (FR-030, FR-034)', async () => {
		const counts: StepCount[] = [];

		const result = await write(
			[
				"insert into orders (status, total) values ('new', :total) returning id as order_id",
				"update orders set status = 'paid' where id = :order_id",
				'select id, status, total from orders where id = :order_id',
			],
			{ bindings: { total: 99 } },
			counts,
		);

		expect(result).toEqual([{ id: 31, status: 'paid', total: 99 }]);
		expect(counts).toEqual([
			{ statement: 1, rows: 1 },
			{ statement: 2, rows: 1 },
			{ statement: 3, rows: 1 },
		]);
		expect(await count()).toBe(31);
	});

	test('a returned column never overwrites a parameter or reserved value; a later one overwrites an earlier one', async () => {
		const result = await write(
			[
				'select 7 as total, 1 as n, 5 as current_user',
				'select 2 as n',
				'select :total as total, :n as n, :current_user as current_user',
			],
			{ bindings: { total: 99, current_user: 'u1' } },
		);

		expect(result).toEqual([{ total: 99, n: 2, current_user: 'u1' }]);
	});

	test('the affected rows are not limited: the SQL decides (owner change 2026-12-21)', async () => {
		expect(await write(['update orders set total = 0'])).toEqual({ affected: 30 });
		expect(await write(['update orders set total = 1 where id = 999'])).toEqual({ affected: 0 });
	});

	test('last statement: { affected } for an insert or update without rows, [] for a select without rows (FR-036)', async () => {
		expect(await write(["update orders set total = 0 where status = 'paid'"])).toEqual({ affected: 15 });
		expect(await write(["select id from orders where status = 'none'"])).toEqual([]);
	});

	test('the rows of the last statement are cut by row_limit', async () => {
		expect(await write(['select id from orders order by id'], { limit: 2 })).toEqual([{ id: 1 }, { id: 2 }]);
	});

	test('a failing statement rolls every statement back; the error keeps its database code (SC-007)', async () => {
		const counts: StepCount[] = [];

		const error = await failure(
			write(["insert into orders (status, total) values ('new', 1)", 'update nope set total = 1'], {}, counts),
		);

		expect(error).toBeInstanceOf(CustomApiRunError);
		expect(error.databaseCode).toBe('SQLITE_ERROR');
		expect(counts).toEqual([{ statement: 1, rows: 1 }]);
		expect(await count()).toBe(30);
	});

	test('a name no earlier statement returned: CUSTOM_API_STEP_MISSING_COLUMN with the statement, rolled back (FR-035)', async () => {
		const noRow = await failure(
			write([
				"insert into orders (status) values ('x')",
				'select id as found_id from orders where id = 999',
				'update orders set total = 1 where id = :found_id',
			]),
		);
		expect(noRow).toBeInstanceOf(StepMissingColumnError);
		expect(noRow).toMatchObject({
			code: 'CUSTOM_API_STEP_MISSING_COLUMN',
			status: 400,
			extensions: { statement: 3, name: 'found_id' },
		});
		expect(await count()).toBe(30);
	});

	test('a select and a with statement run as written', async () => {
		expect(await write(['select id from orders'], { limit: null })).toHaveLength(30);
		expect(await write(['with x as (select id from orders) select count(*) as n from x'])).toEqual([{ n: 30 }]);
	});

	test('FR-037: the timeout holds for each statement; TIMEOUT rolls back the earlier ones', async () => {
		const error = await failure(write(["insert into orders (status) values ('x')", SLOW], { timeout: 0.2 }));

		expect(error.databaseCode).toBe('TIMEOUT');
		expect(await count()).toBe(30);
	});

	test('a unique violation keeps the database error for the caller to translate', async () => {
		await db.schema.createTable('codes', (t) => t.string('code').unique());
		await db('codes').insert({ code: 'a' });

		const error = await failure(write(["insert into codes (code) values ('a')"]));
		expect(error.databaseCode).toBe('SQLITE_CONSTRAINT');
	});
});

test('selectSql: on the mysql client a select is cut in parentheses (MariaDB keeps its order by); with, other vendors wrap', () => {
	expect(selectSql('mysql', 'select 1 order by 1', true)).toBe('(\nselect 1 order by 1\n) limit :__limit');
	expect(selectSql('mysql', 'select 1 order by 1', false)).toBe('select 1 order by 1');
	expect(selectSql('mysql', 'with x as (select 1) select * from x', true)).toBe(
		'select * from (\nwith x as (select 1) select * from x\n) as t limit :__limit',
	);
	expect(selectSql('postgres', 'select 1', true)).toBe('select * from (\nselect 1\n) as t limit :__limit');
	expect(selectSql('sqlite', 'select 1', false)).toBe('select * from (\nselect 1\n) as t');
});

test('asBinding: a returned JSON value is bound as text, never split like a list; dates, buffers, scalars stay', () => {
	expect(asBinding(['x', 'y'])).toBe('["x","y"]');
	expect(asBinding({ a: 1 })).toBe('{"a":1}');
	const date = new Date(0);
	expect(asBinding(date)).toBe(date);
	const buffer = Buffer.from('a');
	expect(asBinding(buffer)).toBe(buffer);
	expect(asBinding(null)).toBeNull();
	expect(asBinding(3)).toBe(3);
});

test('databaseCode: the code when it looks like one, else ERROR (FR-051)', () => {
	expect(databaseCode({ code: '57014' })).toBe('57014');
	expect(databaseCode({ code: 'ER_DUP_FIELDNAME' })).toBe('ER_DUP_FIELDNAME');
	expect(databaseCode({ code: 'relation "x" does not exist' })).toBe('ERROR');
	expect(databaseCode({ code: 42 })).toBe('ERROR');
	expect(databaseCode(null)).toBe('ERROR');
});

test('effectiveLimit: QUERY_LIMIT_MAX lowers -1 and larger numbers (FR-021)', () => {
	expect(effectiveLimit(100, {})).toBe(100);
	expect(effectiveLimit(-1, {})).toBeNull();
	expect(effectiveLimit(-1, { QUERY_LIMIT_MAX: 500 })).toBe(500);
	expect(effectiveLimit(1000, { QUERY_LIMIT_MAX: '500' })).toBe(500);
	expect(effectiveLimit(10, { QUERY_LIMIT_MAX: 500 })).toBe(10);
	expect(effectiveLimit(10, { QUERY_LIMIT_MAX: 'x' })).toBe(10);
});

// OWASP run 2026-12-21: a session setting a statement changed outlived the commit on the pooled connection. No real
// Postgres in this file, and since `set_config` is refused at save no saved definition reaches it: a fake transaction.
describe('Postgres: the session is reset before the commit', () => {
	function fakePostgres(calls: string[]): Knex {
		const conn = {};
		const raw = (sql: string) => {
			calls.push(sql);
			const result: any = sql.includes('boom')
				? Promise.reject(Object.assign(new Error('column "boom" does not exist'), { code: '42703' }))
				: Promise.resolve({ rows: [{ n: 1 }] });
			result.options = () => result;
			return result;
		};
		const client = {
			acquireConnection: async () => conn,
			setSchemaSearchPath: async (given: unknown) => void calls.push(given === conn ? 'search path' : 'other'),
			cancelQuery: async () => undefined,
		};
		return { client, transaction: async (work: any) => work({ raw, client }) } as unknown as Knex;
	}

	test('after the statements: reset all, the role, the session authorization, then the search path of Knex', async () => {
		const calls: string[] = [];
		const rows = await runSelect(fakePostgres(calls), 'postgres', {
			sql: 'select 1 as n',
			bindings: {},
			limit: 100,
			timeout: 5,
		});
		expect(rows).toEqual([{ n: 1 }]);
		expect(calls[0]).toContain('statement_timeout');
		expect(calls[1]).toContain('select 1 as n');
		expect(calls.slice(2)).toEqual(['reset all; reset role; reset session authorization', 'search path']);
	});

	test('a failed statement: no reset, the rollback undoes the settings', async () => {
		const calls: string[] = [];
		const run = runSelect(fakePostgres(calls), 'postgres', { sql: 'select boom', bindings: {}, limit: 100, timeout: 5 });
		await expect(run).rejects.toMatchObject({ databaseCode: '42703' });
		expect(calls.some((sql) => sql.startsWith('reset'))).toBe(false);
	});
});
