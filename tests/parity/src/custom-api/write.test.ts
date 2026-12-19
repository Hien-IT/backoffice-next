// Spec 042 (T061, contracts/tests.md, SC-007, R13): POST and PATCH endpoints at Backoffice on every supported vendor.
// The steps run in one transaction: values between steps (RETURNING on Postgres and SQLite, last_insert_id() on MySQL),
// the affected-row range, the answer of the last step, rollback of every step, unique and foreign key errors without
// names, no activity or revision, and the shared response cache cleared after a commit only (every main pair sets
// CACHE_AUTO_PURGE). Postgres and MySQL: two calls locking each other, the database cancels one (M-6).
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
	POSTGRES,
	prefix,
	SUPPORTED,
	VENDOR,
} from './helpers.js';

const run = randomUUID().slice(0, 8);
const T = `parity_ca_orders_${run}`;
const N = `parity_ca_notes_${run}`;
const base = prefix('write');
const MYSQL = !POSTGRES && VENDOR !== 'sqlite3';

/** Step 1 inserts an order and hands its id to the next steps under `created_id`. */
const createdSteps = (code = ':code') =>
	MYSQL
		? [
				{ name: 'put', sql: `insert into ${T} (code, qty) values (${code}, :qty)` },
				{ name: 'created', sql: 'select last_insert_id() as id', outputs: ['id'] },
			]
		: [{ name: 'created', sql: `insert into ${T} (code, qty) values (${code}, :qty) returning id`, outputs: ['id'] }];

const body = [
	{ name: 'code', in: 'body', type: 'string', required: true },
	{ name: 'qty', in: 'body', type: 'integer', default: 1 },
];

const count = async (table: string, where: Record<string, unknown> = {}) =>
	Number((await hostDb()(table).where(where).count({ n: '*' }).first())?.['n']);

const cacheStatus = async (path: string) =>
	(
		await fetch(new URL(path, appUrl('backoffice')), {
			headers: { authorization: `Bearer ${await adminToken('backoffice')}` },
		})
	).headers.get('x-cache-status');

beforeAll(async () => {
	if (!SUPPORTED) return;
	await appRequest('directus', 'POST', '/collections', {
		collection: T,
		schema: {},
		meta: { hidden: true },
		fields: [
			{
				field: 'id',
				type: 'integer',
				meta: { hidden: true },
				schema: { is_primary_key: true, has_auto_increment: true },
			},
			{ field: 'code', type: 'string', schema: { is_unique: true } },
			{ field: 'qty', type: 'integer' },
		],
	});
	await createTable(N, { order_id: 'integer', text: 'string' });
	await appRequest('directus', 'POST', '/relations', {
		collection: N,
		field: 'order_id',
		related_collection: T,
		schema: { on_delete: 'NO ACTION' },
	});
}, 60_000);

afterAll(async () => {
	await cleanupEndpoints();
	if (SUPPORTED) {
		await dropTable(N);
		await dropTable(T);
	}
	await closeHostDb();
}, 60_000);

describe.skipIf(!SUPPORTED)(`POST, PATCH endpoints on ${VENDOR}`, () => {
	it('steps commit together; a value of one step feeds the next; the last step answers with its rows', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/orders`,
			params: [...body, { name: 'text', in: 'body', type: 'string', required: true }],
			steps: [
				...createdSteps(),
				{ name: 'note', sql: `insert into ${N} (order_id, text) values (:created_id, :text)` },
				{
					name: 'read',
					sql: `select o.code, o.qty, n.text from ${T} o join ${N} n on n.order_id = o.id where o.id = :created_id`,
				},
			],
		});

		const answer = await bo('POST', `/api${path}`, { body: { code: 'w1', qty: 3, text: 'first' } });
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({ data: [{ code: 'w1', qty: 3, text: 'first' }] });
		expect(await count(N, { text: 'first' })).toBe(1);
	});

	it('SC-007: a failing step rolls every step back; the caller gets 500 with the filtered code only', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/broken`,
			params: body,
			steps: [...createdSteps(), { name: 'bad', sql: `update ${T} set no_such_column = 1 where id = :created_id` }],
		});

		const answer = await bo('POST', `/api${path}`, { body: { code: 'w-rolled' } });
		expect(answer.status).toBe(500);
		expect(errorOf(answer)?.extensions['code']).toBe('INTERNAL_SERVER_ERROR');
		expect(errorOf(answer)?.extensions['database_code']).toMatch(/^[A-Za-z0-9_]{1,40}$/);
		expect(JSON.stringify(answer.json)).not.toContain('no_such_column');
		expect(await count(T, { code: 'w-rolled' })).toBe(0);
	});

	it('the affected-row range: 0..1 by default refuses an update of every row, min 1 refuses none (FR-032, FR-033)', async () => {
		await bo(
			'POST',
			`/api${(await createEndpoint({ method: 'POST', path: `${base}/seed`, params: body, steps: [{ name: 'add', sql: `insert into ${T} (code, qty) values (:code, :qty)` }] })).path}`,
			{ body: { code: 'w2' } },
		);

		const all = await createEndpoint({
			method: 'PATCH',
			path: `${base}/all`,
			steps: [{ name: 'bump', sql: `update ${T} set qty = qty + 100` }],
		});
		const refused = await bo('PATCH', `/api${all.path}`, { body: {} });
		expect(refused.status).toBe(400);
		expect(errorOf(refused)).toMatchObject({
			message: 'Step "bump" was rejected.',
			extensions: { code: 'CUSTOM_API_STEP_REJECTED', step: 'bump' },
		});
		expect(await count(T, { qty: 101 })).toBe(0);

		const none = await createEndpoint({
			method: 'PATCH',
			path: `${base}/stock`,
			params: [{ name: 'code', in: 'body', type: 'string', required: true }],
			steps: [{ name: 'take', sql: `update ${T} set qty = qty - 1 where code = :code and qty > 0`, min_rows: 1 }],
		});
		expect(errorOf(await bo('PATCH', `/api${none.path}`, { body: { code: 'missing' } }))?.extensions).toEqual({
			code: 'CUSTOM_API_STEP_REJECTED',
			step: 'take',
		});
		expect((await bo('PATCH', `/api${none.path}`, { body: { code: 'w2' } })).json).toEqual({ data: { affected: 1 } });
	});

	it('PATCH with max_rows -1 answers {affected}; a step with outputs and no row is a 400 naming it (FR-035, FR-036)', async () => {
		const many = await createEndpoint({
			method: 'PATCH',
			path: `${base}/many`,
			steps: [{ name: 'touch', sql: `update ${T} set qty = qty + 1 where code in ('w1', 'w2')`, max_rows: -1 }],
		});
		const answer = await bo('PATCH', `/api${many.path}`, { body: {} });
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({ data: { affected: 2 } });

		const empty = await createEndpoint({
			method: 'POST',
			path: `${base}/empty`,
			steps: [
				{ name: 'find', sql: `select id from ${T} where code = 'nobody'`, outputs: ['id'] },
				{ name: 'use', sql: `update ${T} set qty = 0 where id = :find_id` },
			],
		});
		expect(errorOf(await bo('POST', `/api${empty.path}`, { body: {} }))?.extensions).toEqual({
			code: 'CUSTOM_API_STEP_NO_ROW',
			step: 'find',
		});
	});

	it('unique and foreign key errors: 400 without collection, field or value (FR-050)', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/dup`,
			params: body,
			steps: [{ name: 'add', sql: `insert into ${T} (code, qty) values (:code, :qty)` }],
		});
		const duplicate = await bo('POST', `/api${path}`, { body: { code: 'w1' } });
		expect(duplicate.status).toBe(400);
		expect(duplicate.json).toEqual({
			errors: [{ message: 'Value has to be unique.', extensions: { code: 'RECORD_NOT_UNIQUE' } }],
		});

		const orphan = await createEndpoint({
			method: 'POST',
			path: `${base}/orphan`,
			steps: [{ name: 'note', sql: `insert into ${N} (order_id, text) values (999999, 'orphan')` }],
		});
		const fk = await bo('POST', `/api${orphan.path}`, { body: {} });
		expect(fk.status, JSON.stringify(fk.json)).toBe(400);
		expect(fk.json).toEqual({
			errors: [{ message: 'Invalid foreign key.', extensions: { code: 'INVALID_FOREIGN_KEY' } }],
		});
		expect(await count(N, { text: 'orphan' })).toBe(0);
	});

	it('no activity and no revision for the written collections (FR-053)', async () => {
		const activity = await hostDb()('directus_activity').whereIn('collection', [T, N]).count({ n: '*' }).first();
		const revisions = await hostDb()('directus_revisions').whereIn('collection', [T, N]).count({ n: '*' }).first();
		expect(Number(activity?.['n'])).toBe(0);
		expect(Number(revisions?.['n'])).toBe(0);
	});

	it('FR-055: the shared response cache is cleared after a commit, never after a rollback', async () => {
		const ok = await createEndpoint({
			method: 'POST',
			path: `${base}/cache-ok`,
			params: body,
			steps: [{ name: 'add', sql: `insert into ${T} (code, qty) values (:code, :qty)` }],
		});
		const bad = await createEndpoint({
			method: 'PATCH',
			path: `${base}/cache-bad`,
			steps: [{ name: 'bump', sql: `update ${T} set qty = qty + 1` }],
		});
		const items = `/items/${T}?fields=code&sort=code`;

		await cacheStatus(items);
		expect(await cacheStatus(items)).toBe('HIT');

		expect((await bo('PATCH', `/api${bad.path}`, { body: {} })).status).toBe(400);
		expect(await cacheStatus(items)).toBe('HIT');

		expect((await bo('POST', `/api${ok.path}`, { body: { code: 'w-cache' } })).status).toBe(200);
		expect(await cacheStatus(items)).not.toBe('HIT');
	});

	it.skipIf(VENDOR === 'sqlite3')(
		'M-6: two calls locking each other: the database cancels one (500, filtered code), the other commits',
		async () => {
			const sleep = POSTGRES ? 'select pg_sleep(1) as s' : 'select sleep(1) as s';
			const { path } = await createEndpoint({
				method: 'PATCH',
				path: `${base}/cross`,
				timeout: 10,
				params: [
					{ name: 'first', in: 'body', type: 'string', required: true },
					{ name: 'second', in: 'body', type: 'string', required: true },
				],
				steps: [
					{ name: 'a', sql: `update ${T} set qty = qty + 1 where code = :first`, min_rows: 1 },
					{ name: 'wait', sql: sleep },
					{ name: 'b', sql: `update ${T} set qty = qty + 1 where code = :second`, min_rows: 1 },
				],
			});

			const before = await hostDb()(T).whereIn('code', ['w1', 'w2']).sum({ s: 'qty' }).first();
			const answers = await Promise.all([
				bo('PATCH', `/api${path}`, { body: { first: 'w1', second: 'w2' } }),
				bo('PATCH', `/api${path}`, { body: { first: 'w2', second: 'w1' } }),
			]);
			const statuses = answers.map((a) => a.status).sort();
			expect(statuses, JSON.stringify(answers.map((a) => a.json))).toEqual([200, 500]);

			const failed = answers.find((a) => a.status === 500)!;
			expect(errorOf(failed)?.extensions).toEqual({
				code: 'INTERNAL_SERVER_ERROR',
				database_code: POSTGRES ? '40P01' : 'ER_LOCK_DEADLOCK',
			});
			const after = await hostDb()(T).whereIn('code', ['w1', 'w2']).sum({ s: 'qty' }).first();
			expect(Number(after?.['s']) - Number(before?.['s'])).toBe(2);
		},
		30_000,
	);
});
