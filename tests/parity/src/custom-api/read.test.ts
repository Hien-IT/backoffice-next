// Spec 042 (T020, T045, contracts/tests.md, SC-002, SC-003, SC-006): GET endpoints and the test run at Backoffice, on
// every supported vendor. A caller of /api/* never sees a database message (500 with `database_code` only); the admin's
// test run does (400 INVALID_QUERY). A write reached from a select is refused by the read-only transaction: Postgres
// (nextval) only, since the save checks refuse every write keyword and MySQL and SQLite have no write a select can reach
// (the runner unit test measures the SQLite PRAGMA, M-2 the MySQL read-only transaction).
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { adminToken, appRequest, appUrl } from '../directus-api.js';
import {
	bo,
	cleanupEndpoints,
	createEndpoint,
	createTable,
	dropTable,
	errorOf,
	failures,
	MANAGE,
	POSTGRES,
	prefix,
	SUPPORTED,
	VENDOR,
} from './helpers.js';

const T = `parity_ca_read_${randomUUID().slice(0, 8)}`;
const base = prefix('read');

const SLOW: Record<string, string> = {
	postgres: 'select pg_sleep(3) as slept',
	mysql: 'select sleep(3) as slept',
	// About 600 million rows: seconds on any runner, stopped by interrupt() at the timeout.
	sqlite: `select count(*) as c from ${T} a, ${T} b, ${T} c, ${T} d, ${T} e, ${T} f`,
};
const slow = POSTGRES ? SLOW['postgres']! : VENDOR === 'sqlite3' ? SLOW['sqlite']! : SLOW['mysql']!;

beforeAll(async () => {
	if (!SUPPORTED) return;
	await createTable(T, { code: 'string', status: 'string', total: 'integer' });
	const bulk = Array.from({ length: 25 }, (_, i) => ({
		code: `r${String(i + 1).padStart(2, '0')}`,
		status: 'bulk',
		total: i,
	}));
	await appRequest('directus', 'POST', `/items/${T}`, [
		{ code: 'a', status: 'paid', total: 10 },
		{ code: 'b', status: 'paid', total: 20 },
		{ code: 'c', status: 'open', total: 30 },
		...bulk,
	]);
}, 60_000);

afterAll(async () => {
	await cleanupEndpoints();
	if (SUPPORTED) await dropTable(T);
	await closeHostDb();
}, 60_000);

describe.skipIf(!SUPPORTED)(`GET endpoints on ${VENDOR}`, () => {
	it('a path parameter selects the rows', async () => {
		const { path } = await createEndpoint({
			path: `${base}/orders/:status`,
			params: [{ name: 'status', in: 'path', type: 'string', max_length: 10 }],
			sql: `select code, total from ${T} where status = :status order by code`,
		});
		const answer = await bo('GET', `/api${path.replace(':status', 'paid')}`);
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({
			data: [
				{ code: 'a', total: 10 },
				{ code: 'b', total: 20 },
			],
		});
		expect((await bo('GET', `/api${path.replace(':status', 'nothing')}`)).json).toEqual({ data: [] });
	});

	it('query parameters: an array for in (...), a default, 400 naming the parameter (FR-016, FR-019)', async () => {
		const { path } = await createEndpoint({
			path: `${base}/by-codes`,
			params: [
				{ name: 'codes', in: 'query', type: 'string', array: true, max_items: 5, required: true },
				{ name: 'min_total', in: 'query', type: 'integer', default: 0, min: 0 },
			],
			sql: `select code from ${T} where code in (:codes) and total >= :min_total order by code`,
		});

		expect((await bo('GET', `/api${path}?codes=a&codes=c`)).json).toEqual({ data: [{ code: 'a' }, { code: 'c' }] });
		expect((await bo('GET', `/api${path}?codes=a&codes=c&min_total=15`)).json).toEqual({ data: [{ code: 'c' }] });
		expect((await bo('GET', `/api${path}?codes=b`)).json).toEqual({ data: [{ code: 'b' }] });

		for (const [query, name] of [
			['', 'codes'],
			['?codes=a&min_total=x', 'min_total'],
			['?codes=a&min_total=-1', 'min_total'],
			['?codes=a&codes=b&codes=c&codes=d&codes=e&codes=f', 'codes'],
			['?codes=a&other=1', 'other'],
		] as const) {
			const answer = await bo('GET', `/api${path}${query}`);
			expect(answer.status, query).toBe(400);
			expect(errorOf(answer)?.extensions['code']).toBe('INVALID_QUERY');
			expect(errorOf(answer)?.message, query).toContain(name);
		}
	});

	it('the row limit cuts the answer (FR-021)', async () => {
		const { path } = await createEndpoint({
			path: `${base}/limited`,
			row_limit: 2,
			// Descending, so a dropped order by (MariaDB in a derived table, audit 2026-12-21) gives other rows.
			sql: `select code from ${T} order by code desc`,
		});
		expect((await bo('GET', `/api${path}`)).json).toEqual({ data: [{ code: 'r25' }, { code: 'r24' }] });
	});

	it.skipIf(VENDOR === 'sqlite3')(
		'a caller that leaves cancels the statement; the pool keeps answering (FR-037, audit 2026-12-21)',
		async () => {
			const marker = `left_${randomUUID().slice(0, 8)}`;
			const leave = await createEndpoint({
				path: `${base}/leave`,
				timeout: 60,
				sql: POSTGRES ? `select pg_sleep(20) as ${marker}` : `select sleep(20) as ${marker}`,
			});
			const quick = await createEndpoint({ path: `${base}/quick`, sql: `select code from ${T} where code = 'a'` });
			// Statements of other connections only: MySQL fills the binding into the text of this one.
			const running = async () =>
				Number(
					(
						await (POSTGRES
							? hostDb().raw(
									'select count(*) as n from pg_stat_activity where query like ? and pid <> pg_backend_pid()',
									[`%${marker}%`],
								)
							: hostDb().raw(
									'select count(*) as n from information_schema.processlist where info like ? and id <> connection_id()',
									[`%${marker}%`],
								))
					)[POSTGRES ? 'rows' : 0][0].n,
				);

			const caller = new AbortController();
			const call = fetch(new URL(`/api${leave.path}`, appUrl('backoffice')), {
				headers: { authorization: `Bearer ${await adminToken('backoffice')}` },
				signal: caller.signal,
			}).catch(() => undefined);
			await expect.poll(running, { timeout: 10_000 }).toBe(1);
			caller.abort();
			await call;

			await expect.poll(running, { timeout: 15_000 }).toBe(0);
			for (let i = 0; i < 5; i++)
				expect((await bo('GET', `/api${quick.path}`)).json).toEqual({ data: [{ code: 'a' }] });
		},
		60_000,
	);

	// Twelve calls of 3 s: on the pool of the other routes (10 connections) the list below waited for one of them.
	it.skipIf(VENDOR === 'sqlite3')(
		'OWASP 2026-12-21: slow calls keep to the pool of Custom API, another route answers meanwhile',
		async () => {
			const { path } = await createEndpoint({
				path: `${base}/hold`,
				timeout: 10,
				sql: POSTGRES ? 'select pg_sleep(3) as slept' : 'select sleep(3) as slept',
			});
			const token = await adminToken('backoffice');
			const flood = Array.from({ length: 12 }, () =>
				fetch(new URL(`/api${path}`, appUrl('backoffice')), { headers: { authorization: `Bearer ${token}` } }).then(
					(res) => res.status,
				),
			);
			await new Promise((resolve) => setTimeout(resolve, 500));

			const started = Date.now();
			const other = await bo('GET', `${MANAGE}?limit=1`);
			expect(other.status).toBe(200);
			expect(Date.now() - started).toBeLessThan(2000);
			expect(await Promise.all(flood)).toEqual(Array(12).fill(200));
		},
		60_000,
	);

	it('a database error and a timeout: 500 with the filtered code only (FR-051, SC-006)', async () => {
		const bad = await createEndpoint({ path: `${base}/bad`, sql: `select no_such_column from ${T}` });
		const failed = await bo('GET', `/api${bad.path}`);
		expect(failed.status).toBe(500);
		expect(errorOf(failed)).toMatchObject({
			message: 'An unexpected error occurred.',
			extensions: { code: 'INTERNAL_SERVER_ERROR' },
		});
		expect(errorOf(failed)?.extensions['database_code']).toMatch(/^[A-Za-z0-9_]{1,40}$/);
		expect(JSON.stringify(failed.json)).not.toContain('no_such_column');

		const timed = await createEndpoint({ path: `${base}/slow`, timeout: 1, sql: slow });
		const started = Date.now();
		const answer = await bo('GET', `/api${timed.path}`);
		expect(Date.now() - started).toBeLessThan(3000);
		expect(answer.status).toBe(500);
		expect(errorOf(answer)?.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR', database_code: 'TIMEOUT' });
	});

	it.skipIf(!POSTGRES)(
		'SC-003: a write reached from a select is refused by the database, the sequence stays',
		async () => {
			const sequence = `${T}_id_seq`;
			const before = await hostDb().raw(`select last_value from "${sequence}"`);
			const { path } = await createEndpoint({ path: `${base}/nextval`, sql: `select nextval('${sequence}') as n` });

			const answer = await bo('GET', `/api${path}`);
			expect(answer.status).toBe(500);
			expect(errorOf(answer)?.extensions['database_code']).toBe('25006');
			expect((await hostDb().raw(`select last_value from "${sequence}"`)).rows).toEqual(before.rows);
		},
	);
});

describe.skipIf(!SUPPORTED)(`test run on ${VENDOR} (FR-027)`, () => {
	const test = (body: Record<string, unknown>) => bo('POST', `${MANAGE}/test`, { body });

	it('at most 20 rows, with the run time; values of the declared parameters', async () => {
		const all = await test({ sql: `select code from ${T} order by code` });
		expect(all.status, JSON.stringify(all.json)).toBe(200);
		expect(all.json.data.rows).toHaveLength(20);
		expect(typeof all.json.data.duration_ms).toBe('number');
		expect(all.headers.get('cache-control')).toBe('no-store');

		const open = await test({
			sql: `select code from ${T} where status = :status`,
			params: [{ name: 'status', in: 'query', type: 'string' }],
			values: { status: 'open' },
		});
		expect(open.json.data.rows).toEqual([{ code: 'c' }]);
	});

	it('the database message reaches the admin here only: 400 INVALID_QUERY with it and the code', async () => {
		const answer = await test({ sql: `select no_such_column from ${T}` });
		expect(answer.status).toBe(400);
		expect(errorOf(answer)?.extensions['code']).toBe('INVALID_QUERY');
		expect(errorOf(answer)?.extensions['database_code']).toMatch(/^[A-Za-z0-9_]{1,40}$/);
		expect(errorOf(answer)?.message).toContain('no_such_column');
	});

	it('a statement the save checks refuse does not run (FR-027)', async () => {
		const answer = await test({ sql: 'select password from directus_users' });
		expect(answer.status).toBe(400);
		expect(failures(answer)).toEqual(['FAILED_VALIDATION:sql:custom_api_sql_secret_column']);
	});
});
