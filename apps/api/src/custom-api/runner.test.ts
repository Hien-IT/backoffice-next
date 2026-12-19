// Backoffice (spec 042, T024, T062): the GET runner and the steps of POST/PATCH on a real SQLite database (Postgres and MySQL: parity
// tests/parity/src/custom-api/read.test.ts and research M-1..M-12).
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	CustomApiRunError,
	databaseCode,
	effectiveLimit,
	runSelect,
	runWrite,
	type StepCount,
	StepMissingColumnError,
	StepNoRowError,
	StepRejectedError,
} from './runner.js';
import type { EndpointStep } from './types.js';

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

const step = (name: string, sql: string, over: Partial<EndpointStep> = {}): EndpointStep => ({
	name,
	sql,
	min_rows: null,
	max_rows: null,
	outputs: [],
	...over,
});

const write = (steps: EndpointStep[], over: Partial<Parameters<typeof runWrite>[2]> = {}, counts: StepCount[] = []) =>
	runWrite(db, 'sqlite', { steps, bindings: {}, limit: 100, timeout: 5, ...over }, counts);

const count = async () => Number((await db('orders').count({ n: '*' }).first())?.['n']);

describe('runWrite (SQLite)', () => {
	test('steps commit together; outputs of a step bind into the next; the last step answers (FR-030, FR-034)', async () => {
		const counts: StepCount[] = [];

		const result = await write(
			[
				step('order', "insert into orders (status, total) values ('new', :total) returning id", { outputs: ['id'] }),
				step('paid', "update orders set status = 'paid' where id = :order_id", { min_rows: 1 }),
				step('read', 'select id, status, total from orders where id = :order_id'),
			],
			{ bindings: { total: 99 } },
			counts,
		);

		expect(result).toEqual([{ id: 31, status: 'paid', total: 99 }]);
		expect(counts).toEqual([
			{ step: 'order', rows: 1 },
			{ step: 'paid', rows: 1 },
			{ step: 'read', rows: 1 },
		]);
		expect(await count()).toBe(31);
	});

	test('last step: { affected } for an insert or update without rows, [] for a select without rows (FR-036)', async () => {
		expect(await write([step('u', "update orders set total = 0 where status = 'paid'", { max_rows: -1 })])).toEqual({
			affected: 15,
		});
		expect(await write([step('s', "select id from orders where status = 'none'")])).toEqual([]);
	});

	test('the rows of the last step are cut by row_limit', async () => {
		expect(await write([step('s', 'select id from orders order by id')], { limit: 2 })).toEqual([{ id: 1 }, { id: 2 }]);
	});

	test('a failing step rolls every step back; the error keeps its database code (SC-007)', async () => {
		const counts: StepCount[] = [];

		const error = await failure(
			write(
				[
					step('order', "insert into orders (status, total) values ('new', 1)"),
					step('broken', 'update nope set total = 1'),
				],
				{},
				counts,
			),
		);

		expect(error).toBeInstanceOf(CustomApiRunError);
		expect(error.databaseCode).toBe('SQLITE_ERROR');
		expect(counts).toEqual([{ step: 'order', rows: 1 }]);
		expect(await count()).toBe(30);
	});

	test('affected rows outside min_rows..max_rows: CUSTOM_API_STEP_REJECTED with the step, rolled back (FR-033)', async () => {
		// Default range 0..1: an update without where touches 30 rows.
		const above = await failure(
			write([step('first', "insert into orders (status) values ('x')"), step('all', 'update orders set total = 0')]),
		);
		expect(above).toBeInstanceOf(StepRejectedError);
		expect(above).toMatchObject({ code: 'CUSTOM_API_STEP_REJECTED', status: 400, extensions: { step: 'all' } });
		expect(await count()).toBe(30);
		expect(await db('orders').where({ total: 0 }).count({ n: '*' }).first()).toEqual({ n: 1 });

		const below = await failure(write([step('none', 'update orders set total = 1 where id = 999', { min_rows: 1 })]));
		expect(below).toMatchObject({ code: 'CUSTOM_API_STEP_REJECTED', extensions: { step: 'none' } });

		expect(await write([step('many', 'update orders set total = 1', { max_rows: -1 })])).toEqual({ affected: 30 });
	});

	test('a select step and a with step have no range (plan point 16)', async () => {
		expect(await write([step('s', 'select id from orders')], { limit: null })).toHaveLength(30);
		expect(await write([step('w', 'with x as (select id from orders) select count(*) as n from x')])).toEqual([
			{ n: 30 },
		]);
	});

	test('outputs without a row: CUSTOM_API_STEP_NO_ROW; a missing column: CUSTOM_API_STEP_MISSING_COLUMN (FR-035)', async () => {
		const noRow = await failure(
			write([
				step('first', "insert into orders (status) values ('x')"),
				step('find', 'select id from orders where id = 999', { outputs: ['id'] }),
			]),
		);
		expect(noRow).toBeInstanceOf(StepNoRowError);
		expect(noRow).toMatchObject({ extensions: { step: 'find' } });

		const missing = await failure(write([step('find', 'select id from orders where id = 1', { outputs: ['total2'] })]));
		expect(missing).toBeInstanceOf(StepMissingColumnError);
		expect(missing).toMatchObject({ code: 'CUSTOM_API_STEP_MISSING_COLUMN', extensions: { step: 'find' } });
		expect(await count()).toBe(30);
	});

	test('FR-037: the timeout holds for each step; TIMEOUT rolls back the earlier steps', async () => {
		const error = await failure(
			write([step('first', "insert into orders (status) values ('x')"), step('slow', SLOW)], { timeout: 0.2 }),
		);

		expect(error.databaseCode).toBe('TIMEOUT');
		expect(await count()).toBe(30);
	});

	test('a unique violation keeps the database error for the caller to translate', async () => {
		await db.schema.createTable('codes', (t) => t.string('code').unique());
		await db('codes').insert({ code: 'a' });

		const error = await failure(write([step('dup', "insert into codes (code) values ('a')")]));
		expect(error.databaseCode).toBe('SQLITE_CONSTRAINT');
	});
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
