// Spec 042 (T061, contracts/tests.md, SC-007, R13): POST and PATCH endpoints at Backoffice on every supported vendor.
// Since the owner change of 2026-12-21 the endpoint holds a script: its statements run in one transaction, a column a
// statement returns is a value for the later ones under its name or alias (RETURNING ... AS on Postgres and SQLite,
// select last_insert_id() AS on MySQL), no affected-row range (the SQL decides), a name no earlier statement returned
// rolls back with CUSTOM_API_STEP_MISSING_COLUMN, the answer of the last statement, unique and foreign key errors
// without names, no activity or revision, and the shared response cache cleared after a commit only (every main pair
// sets CACHE_AUTO_PURGE). Postgres and MySQL: two calls locking each other, the database cancels one (M-6).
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
const J = `parity_ca_json_${run}`;
const base = prefix('write');
const MYSQL = !POSTGRES && VENDOR !== 'sqlite3';

/** Inserts an order and hands its id to the later statements as `:created_id`. */
const created = (code = ':code') =>
	MYSQL
		? `insert into ${T} (code, qty) values (${code}, :qty);\nselect last_insert_id() as created_id`
		: `insert into ${T} (code, qty) values (${code}, :qty) returning id as created_id`;
const script = (...statements: string[]) => statements.join(';\n');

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
	await appRequest('directus', 'POST', '/collections', {
		collection: J,
		schema: {},
		meta: { hidden: true },
		fields: [
			{
				field: 'id',
				type: 'integer',
				meta: { hidden: true },
				schema: { is_primary_key: true, has_auto_increment: true },
			},
			{ field: 'tags', type: 'json', meta: { special: ['cast-json'] }, schema: {} },
		],
	});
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
		await dropTable(J);
		await dropTable(N);
		await dropTable(T);
	}
	await closeHostDb();
}, 60_000);

describe.skipIf(!SUPPORTED)(`POST, PATCH endpoints on ${VENDOR}`, () => {
	it('statements commit together; a returned column feeds the later ones; the last one answers with its rows', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/orders`,
			params: [...body, { name: 'text', in: 'body', type: 'string', required: true }],
			sql: script(
				created(),
				`insert into ${N} (order_id, text) values (:created_id, :text)`,
				`select o.code, o.qty, n.text from ${T} o join ${N} n on n.order_id = o.id where o.id = :created_id`,
			),
		});

		const answer = await bo('POST', `/api${path}`, { body: { code: 'w1', qty: 3, text: 'first' } });
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({ data: [{ code: 'w1', qty: 3, text: 'first' }] });
		expect(await count(N, { text: 'first' })).toBe(1);
	});

	// A form of another site can post text/plain or a form with the session cookie, never JSON without a preflight.
	it('OWASP 2026-12-21: a call signed in by the session cookie needs a JSON content type, a token call does not', async () => {
		const { path } = await createEndpoint({ method: 'POST', path: `${base}/cookie`, sql: 'select 1 as one' });
		const login = await fetch(new URL('/auth/login', appUrl('backoffice')), {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ email: 'admin@example.com', password: 'password', mode: 'session' }),
		});
		const cookie = login.headers
			.getSetCookie()
			.map((pair) => pair.split(';')[0]!)
			.find((pair) => pair.startsWith('directus_session_token='))!;
		expect(cookie).toBeTruthy();

		const post = async (headers: Record<string, string>, text?: string) => {
			const res = await fetch(new URL(`/api${path}`, appUrl('backoffice')), {
				method: 'POST',
				headers,
				...(text === undefined ? {} : { body: text }),
			});
			return { status: res.status, json: (await res.json()) as any };
		};

		for (const type of ['text/plain', 'application/x-www-form-urlencoded']) {
			const refused = await post({ cookie, 'content-type': type }, '{}');
			expect(refused.status, type).toBe(415);
			expect(refused.json.errors[0].extensions.code).toBe('UNSUPPORTED_MEDIA_TYPE');
		}

		expect((await post({ cookie })).status).toBe(415);
		expect(await post({ cookie, 'content-type': 'application/json; charset=utf-8' }, '{}')).toEqual({
			status: 200,
			json: { data: [{ one: 1 }] },
		});
		expect((await post({ authorization: `Bearer ${await adminToken('backoffice')}` })).status).toBe(200);
	});

	it('SC-007: a failing statement rolls every statement back; the caller gets 500 with the filtered code only', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/broken`,
			params: body,
			sql: script(created(), `update ${T} set no_such_column = 1 where id = :created_id`),
		});

		const answer = await bo('POST', `/api${path}`, { body: { code: 'w-rolled' } });
		expect(answer.status).toBe(500);
		expect(errorOf(answer)?.extensions['code']).toBe('INTERNAL_SERVER_ERROR');
		expect(errorOf(answer)?.extensions['database_code']).toMatch(/^[A-Za-z0-9_]{1,40}$/);
		expect(JSON.stringify(answer.json)).not.toContain('no_such_column');
		expect(await count(T, { code: 'w-rolled' })).toBe(0);
	});

	it('the SQL decides the affected rows: an update of every row commits and answers {affected} (owner change 2026-12-21)', async () => {
		await bo(
			'POST',
			`/api${(await createEndpoint({ method: 'POST', path: `${base}/seed`, params: body, sql: `insert into ${T} (code, qty) values (:code, :qty)` })).path}`,
			{ body: { code: 'w2' } },
		);

		const all = await createEndpoint({
			method: 'PATCH',
			path: `${base}/many`,
			sql: `update ${T} set qty = qty + 1 where code in ('w1', 'w2')`,
		});
		const answer = await bo('PATCH', `/api${all.path}`, { body: {} });
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({ data: { affected: 2 } });
	});

	it('a name no earlier statement returned: 400 CUSTOM_API_STEP_MISSING_COLUMN with the statement and name, rolled back (FR-035)', async () => {
		const { path } = await createEndpoint({
			method: 'PATCH',
			path: `${base}/stock`,
			params: [{ name: 'code', in: 'body', type: 'string', required: true }],
			sql: script(
				`update ${T} set qty = qty + 100 where code = 'w1'`,
				`select id as found_id from ${T} where code = :code and qty > 0`,
				`update ${T} set qty = qty - 1 where id = :found_id`,
			),
		});

		const missing = await bo('PATCH', `/api${path}`, { body: { code: 'missing' } });
		expect(missing.status).toBe(400);
		expect(errorOf(missing)).toEqual({
			message: 'Statement 3 uses :found_id, which no earlier statement returned.',
			extensions: { code: 'CUSTOM_API_STEP_MISSING_COLUMN', statement: 3, name: 'found_id' },
		});
		expect(await count(T, { code: 'w1', qty: 104 })).toBe(0);

		expect((await bo('PATCH', `/api${path}`, { body: { code: 'w2' } })).json).toEqual({ data: { affected: 1 } });
	});

	it('unique and foreign key errors: 400 without collection, field or value (FR-050)', async () => {
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/dup`,
			params: body,
			sql: `insert into ${T} (code, qty) values (:code, :qty)`,
		});
		const duplicate = await bo('POST', `/api${path}`, { body: { code: 'w1' } });
		expect(duplicate.status).toBe(400);
		expect(duplicate.json).toEqual({
			errors: [{ message: 'Value has to be unique.', extensions: { code: 'RECORD_NOT_UNIQUE' } }],
		});

		const orphan = await createEndpoint({
			method: 'POST',
			path: `${base}/orphan`,
			sql: `insert into ${N} (order_id, text) values (999999, 'orphan')`,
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

	it('a returned JSON array is bound as its text for the later statements, never split like a list (audit 2026-12-21)', async () => {
		await hostDb()(J).insert({ tags: JSON.stringify(['x', 'y']) });
		const { path } = await createEndpoint({
			method: 'POST',
			path: `${base}/json-copy`,
			params: [],
			sql: script(`select tags as copied from ${J} order by id limit 1`, `insert into ${J} (tags) values (:copied)`),
		});

		const answer = await bo('POST', `/api${path}`);
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({ data: { affected: 1 } });

		const rows = await hostDb()(J).select('tags').orderBy('id');
		expect(rows.map(({ tags }) => (typeof tags === 'string' ? JSON.parse(tags) : tags))).toEqual([
			['x', 'y'],
			['x', 'y'],
		]);
	});

	it('FR-055: the shared response cache is cleared after a commit, never after a rollback', async () => {
		const ok = await createEndpoint({
			method: 'POST',
			path: `${base}/cache-ok`,
			params: body,
			sql: `insert into ${T} (code, qty) values (:code, :qty)`,
		});
		const bad = await createEndpoint({
			method: 'PATCH',
			path: `${base}/cache-bad`,
			sql: script(
				`update ${T} set qty = qty + 1`,
				`select id as none_id from ${T} where code = 'nobody'`,
				`update ${T} set qty = 0 where id = :none_id`,
			),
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
				sql: script(
					`update ${T} set qty = qty + 1 where code = :first`,
					sleep,
					`update ${T} set qty = qty + 1 where code = :second`,
				),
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
