// Backoffice (spec 042, T024): the GET runner on a real SQLite database (Postgres and MySQL: parity
// tests/parity/src/custom-api/read.test.ts and research M-1..M-12).
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CustomApiRunError, databaseCode, effectiveLimit, runSelect } from './runner.js';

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
		expect(error.databaseCode).toBe('SQLITE_INTERRUPT');
	});

	test('an abort before the statement runs runs nothing', async () => {
		const abort = new AbortController();
		abort.abort();

		expect((await failure(run('select 1', { signal: abort.signal }))).databaseCode).toBe('ERROR');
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
