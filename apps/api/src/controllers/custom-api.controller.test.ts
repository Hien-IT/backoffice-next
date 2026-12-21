// Backoffice (spec 042, T025..T032, T036, T050..T052, T063, T069, D-237): /backoffice/custom-apis and /api/* end to end on the
// SQLite auth test database (DR 404s both; tests/parity/src/custom-api checks both apps on three vendors).
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { registerAuthProviders } from '../auth.js';
import { clearSystemCache, getCache } from '../cache.js';
import { _resetDefinitions } from '../custom-api/definitions.js';
import { shouldClearCache } from '../utils/should-clear-cache.js';
import { up as upEndpoints } from '../database/backoffice-migrations/20261219A-create-backoffice-endpoints.js';

const state = vi.hoisted(() => ({ db: undefined as unknown as Knex, client: 'sqlite' }));

vi.mock('../flows.js', async () => (await import('../test-utils/flows.js')).mockFlowManager());

vi.mock('../utils/should-clear-cache.js', () => ({ shouldClearCache: vi.fn(() => false) }));

vi.mock('@backoffice/env', async (importOriginal) => {
	const actual = await importOriginal<typeof env>();
	return { ...actual, useEnv: vi.fn(actual.useEnv) };
});

vi.mock('../database/index.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../database/index.js')>();
	return { ...original, default: () => state.db, getDatabase: () => state.db, getDatabaseClient: () => state.client };
});

vi.mock('../schema/get-database-schema.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../schema/get-database-schema.js')>();
	return { ...original, getSchema: () => original.getDatabaseSchema(state.db, createInspector(state.db)) };
});

const logger = vi.hoisted(() => ({
	warn: vi.fn(),
	debug: vi.fn(),
	error: vi.fn(),
	info: vi.fn(),
	fatal: vi.fn(),
	trace: vi.fn(),
}));

vi.mock('../logger/index.js', () => ({
	useLogger: () => logger,
	createExpressLogger: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));

const defaults = (await vi.importActual<typeof env>('@backoffice/env')).useEnv();

const SECRET = 'test-secret';
const ROLE = 'a0000000-0000-4000-8000-000000000001';
const OTHER_ROLE = 'a0000000-0000-4000-8000-000000000002';
const POLICY = 'b0000000-0000-4000-8000-000000000001';
const OTHER_POLICY = 'b0000000-0000-4000-8000-000000000002';
const ADMIN_ROLE = 'a0000000-0000-4000-8000-0000000000aa';
const ADMIN_POLICY = 'b0000000-0000-4000-8000-0000000000aa';
const ADMIN = 'd0000000-0000-4000-8000-0000000000aa';
const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const PATH = '/backoffice/custom-apis';

let app: App;

async function start(extra: Record<string, unknown> = {}) {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, BACKOFFICE_CUSTOM_API_ENABLED: true, ...extra });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, ...claims }, SECRET, { issuer: 'directus' })}`;

const adminToken = () => token({ id: ADMIN, role: ADMIN_ROLE, admin_access: true });
const userToken = () => token({ id: USER, role: ROLE });
const otherToken = () => token({ id: OTHER, role: OTHER_ROLE });
const shareToken = () => token({ id: null, role: null, share: 'e0000000-0000-4000-8000-000000000001' });

const param = (over: Record<string, unknown>) => ({ name: 'status', in: 'query', type: 'string', ...over });

const byStatus = {
	name: 'Orders by status',
	method: 'GET',
	path: '/orders/:status',
	params: [param({ in: 'path' })],
	sql: 'select id, total from orders where status = :status order by id',
	policies: [POLICY],
};

const codes = (body: any) => (body.errors ?? []).map((e: any) => e.extensions.type ?? e.extensions.code);

beforeEach(async () => {
	_resetDefinitions();
	state.client = 'sqlite';
	state.db = await createAuthDb();
	await upEndpoints(state.db);

	await state.db.schema.createTable('orders', (t) => {
		t.increments('id');
		t.string('status');
		t.integer('total');
		t.uuid('owner');
	});

	await state.db('orders').insert([
		{ status: 'paid', total: 10, owner: USER },
		{ status: 'paid', total: 20, owner: OTHER },
		{ status: 'open', total: 30, owner: USER },
	]);

	await state.db('directus_roles').insert([
		{ id: ROLE, name: 'Staff' },
		{ id: OTHER_ROLE, name: 'Other' },
		{ id: ADMIN_ROLE, name: 'Administrator' },
	]);
	await state.db('directus_policies').insert([
		{ id: POLICY, name: 'Staff', app_access: true, admin_access: false },
		{ id: OTHER_POLICY, name: 'Other', app_access: true, admin_access: false },
		{ id: ADMIN_POLICY, name: 'Administrator', app_access: true, admin_access: true },
	]);
	await state.db('directus_access').insert([
		{ id: 'c0000000-0000-4000-8000-000000000001', role: ROLE, policy: POLICY },
		{ id: 'c0000000-0000-4000-8000-000000000002', role: OTHER_ROLE, policy: OTHER_POLICY },
		{ id: 'c0000000-0000-4000-8000-0000000000aa', role: ADMIN_ROLE, policy: ADMIN_POLICY },
	]);
	await state.db('directus_users').insert([
		{ id: ADMIN, email: 'admin@example.com', role: ADMIN_ROLE },
		{ id: USER, email: 'user@example.com', role: ROLE },
		{ id: OTHER, email: 'other@example.com', role: OTHER_ROLE },
	]);
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
	vi.clearAllMocks();
});

type Agent = Awaited<ReturnType<typeof start>>;

async function create(agent: Agent, body: Record<string, unknown> = byStatus) {
	const res = await agent.post(PATH).set('Authorization', adminToken()).send(body);
	expect(res.status, JSON.stringify(res.body)).toBe(200);
	return res.body.data;
}

describe('flag off (D-237.3, SC-015)', () => {
	test('both groups of routes do not exist: the 404 handler answers', async () => {
		const agent = await start({ BACKOFFICE_CUSTOM_API_ENABLED: false });

		for (const res of [
			await agent.get(PATH).set('Authorization', adminToken()),
			await agent.post(`${PATH}/test`).set('Authorization', adminToken()).send({}),
			await agent.get('/api/orders/paid').set('Authorization', adminToken()),
		]) {
			expect(res.status).toBe(404);
			expect(codes(res.body)).toEqual(['ROUTE_NOT_FOUND']);
		}
	});

	test('FR-003: a definition saved while on stays while off and is served again when on', async () => {
		await create(await start());

		const off = await start({ BACKOFFICE_CUSTOM_API_ENABLED: false });
		expect((await off.get('/api/orders/paid').set('Authorization', userToken())).status).toBe(404);
		expect(await state.db('backoffice_endpoints').count({ n: '*' }).first()).toEqual({ n: 1 });

		const on = await start();
		expect((await on.get('/api/orders/paid').set('Authorization', userToken())).status).toBe(200);
	});

	test('FR-061: with the flag off the service still saves (the Environment Sync path), served once it is on', async () => {
		await start({ BACKOFFICE_CUSTOM_API_ENABLED: false });
		const { BackofficeEndpointsService } = await import('../services/backoffice-endpoints.service.js');
		const { getSchema } = await import('../schema/get-database-schema.js');
		const service = new BackofficeEndpointsService({
			knex: state.db,
			schema: await getSchema(),
			accountability: { admin: true, user: ADMIN, role: ADMIN_ROLE } as never,
		});

		await service.createOne(byStatus);
		expect(await state.db('backoffice_endpoints').count({ n: '*' }).first()).toEqual({ n: 1 });

		const on = await start();
		expect((await on.get('/api/orders/paid').set('Authorization', userToken())).status).toBe(200);
	});
});

describe('/backoffice/custom-apis', () => {
	test('401 without a user or with a share session; 403 for a user that is not an admin', async () => {
		const agent = await start();

		expect((await agent.get(PATH)).status).toBe(401);
		expect((await agent.get(PATH).set('Authorization', shareToken())).status).toBe(401);
		expect((await agent.get(PATH).set('Authorization', userToken())).status).toBe(403);
		expect((await agent.post(`${PATH}/test`).set('Authorization', userToken()).send({})).status).toBe(403);
	});

	test('503 on a database Custom API does not run on, after the 401 and 403 checks (FR-004)', async () => {
		const agent = await start();
		state.client = 'mssql';

		expect((await agent.get(PATH).set('Authorization', userToken())).status).toBe(403);

		const res = await agent.get(PATH).set('Authorization', adminToken());
		expect(res.status).toBe(503);
		expect(codes(res.body)).toEqual(['SERVICE_UNAVAILABLE']);
	});

	test('create, read, list, update, delete; defaults; no cache header kept', async () => {
		const agent = await start();
		const created = await create(agent);

		expect(created).toMatchObject({
			...byStatus,
			status: 'active',
			row_limit: 100,
			timeout: 5,
			steps: null,
			user_created: ADMIN,
		});
		expect(created.params[0]).toEqual({
			name: 'status',
			in: 'path',
			type: 'string',
			array: false,
			max_items: null,
			required: false,
			default: null,
			min: null,
			max: null,
			max_length: null,
		});
		expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		expect(created.path_shape).toBe('/orders/:');

		const list = await agent.get(PATH).set('Authorization', adminToken());
		expect(list.body.data.map((e: any) => e.id)).toEqual([created.id]);

		const updated = await agent
			.patch(`${PATH}/${created.id}`)
			.set('Authorization', adminToken())
			.send({ status: 'inactive', row_limit: -1 });
		expect(updated.body.data).toMatchObject({ status: 'inactive', row_limit: -1, user_updated: ADMIN });

		expect((await agent.get(`${PATH}/${created.id}`).set('Authorization', adminToken())).body.data.status).toBe(
			'inactive',
		);

		expect((await agent.delete(`${PATH}/${created.id}`).set('Authorization', adminToken())).status).toBe(204);
		expect(await state.db('backoffice_endpoints').count({ n: '*' })).toEqual([{ n: 0 }]);
	});

	test('unknown key: 403', async () => {
		const agent = await start();
		const res = await agent
			.patch(`${PATH}/f0000000-0000-4000-8000-000000000001`)
			.set('Authorization', adminToken())
			.send({ status: 'inactive' });

		expect(res.status).toBe(403);
	});

	test('save-time checks: one FAILED_VALIDATION per issue, nothing written', async () => {
		const agent = await start();
		const res = await agent
			.post(PATH)
			.set('Authorization', adminToken())
			.send({
				...byStatus,
				path: '/Orders/:status',
				sql: 'select password from directus_users where x = :y',
				row_limit: 0,
			});

		expect(res.status).toBe(400);
		expect(res.body.errors.map((e: any) => `${e.extensions.field}:${e.extensions.type}`)).toEqual([
			'path:custom_api_path_format',
			'sql:custom_api_sql_unknown_name',
			'sql:custom_api_sql_secret_column',
			'row_limit:custom_api_row_limit',
		]);
		expect(await state.db('backoffice_endpoints').count({ n: '*' })).toEqual([{ n: 0 }]);
	});

	test('wrong shape: 400 INVALID_PAYLOAD (unknown key, method, path_shape not writable)', async () => {
		const agent = await start();

		for (const body of [
			{ ...byStatus, method: 'DELETE' },
			{ ...byStatus, path_shape: '/x' },
			{ name: 'x', method: 'GET' },
			{ ...byStatus, params: [{ name: 'status', in: 'cookie', type: 'string' }] },
		]) {
			const res = await agent.post(PATH).set('Authorization', adminToken()).send(body);
			expect(codes(res.body), JSON.stringify(body)).toEqual(['INVALID_PAYLOAD']);
		}
	});

	test('same method and path: RECORD_NOT_UNIQUE on path; same shape: custom_api_path_shape; POST may reuse the path', async () => {
		const agent = await start();
		await create(agent);

		const same = await agent.post(PATH).set('Authorization', adminToken()).send(byStatus);
		expect(same.status).toBe(400);
		expect(same.body.errors[0].extensions).toMatchObject({ code: 'RECORD_NOT_UNIQUE', field: 'path' });

		const shape = await agent
			.post(PATH)
			.set('Authorization', adminToken())
			.send({
				...byStatus,
				path: '/orders/:state',
				params: [param({ name: 'state', in: 'path' })],
				sql: 'select :state',
			});
		expect(codes(shape.body)).toEqual(['custom_api_path_shape']);

		await create(agent, {
			name: 'New order',
			method: 'POST',
			path: '/orders/:status',
			params: [param({ in: 'path' })],
			sql: 'insert into orders (status) values (:status)',
		});
	});
});

describe('POST /backoffice/custom-apis/test (FR-026..FR-028)', () => {
	test('runs the unsaved select as the admin, at most 20 rows, with its duration', async () => {
		const agent = await start();
		await state.db('orders').insert(Array.from({ length: 30 }, () => ({ status: 'bulk', total: 1 })));

		const res = await agent
			.post(`${PATH}/test`)
			.set('Authorization', adminToken())
			.send({
				sql: 'select id, :current_user as me from orders where status = :status',
				params: [param({ required: true })],
				values: { status: 'bulk' },
			});

		expect(res.status, JSON.stringify(res.body)).toBe(200);
		expect(res.headers['cache-control']).toBe('no-store');
		expect(res.body.data.rows).toHaveLength(20);
		expect(res.body.data.rows[0].me).toBe(ADMIN);
		expect(res.body.data).toMatchObject({ error: null, duration_ms: expect.any(Number) });
		expect(await state.db('backoffice_endpoints').count({ n: '*' })).toEqual([{ n: 0 }]);
	});

	test('the save-time checks and the value checks run first; nothing runs', async () => {
		const agent = await start();

		const bad = await agent
			.post(`${PATH}/test`)
			.set('Authorization', adminToken())
			.send({ sql: 'delete from orders', params: [] });
		expect(codes(bad.body)).toEqual(expect.arrayContaining(['custom_api_sql_kind', 'custom_api_sql_forbidden']));

		const value = await agent
			.post(`${PATH}/test`)
			.set('Authorization', adminToken())
			.send({ sql: 'select :n as n', params: [param({ name: 'n', type: 'integer', required: true })], values: {} });
		expect(value.body.errors[0]).toMatchObject({ message: 'Invalid query. "n" is required.' });
	});

	test('a database error: 400 INVALID_QUERY with the database message and its code (plan point 7)', async () => {
		const agent = await start();
		const res = await agent
			.post(`${PATH}/test`)
			.set('Authorization', adminToken())
			.send({ sql: 'select nope from orders' });

		expect(res.status).toBe(400);
		expect(res.body.errors[0].message).toContain('nope');
		expect(res.body.errors[0].extensions).toEqual({ code: 'INVALID_QUERY', database_code: 'SQLITE_ERROR' });
	});
});

describe('/api/* (contracts/api.md "Thứ tự trả lời")', () => {
	test('reads with the path value; 401 for no user and a share session, before the path is looked up', async () => {
		const agent = await start();
		await create(agent);

		vi.clearAllMocks();
		const res = await agent.get('/api/orders/paid').set('Authorization', userToken());
		expect(res.status, JSON.stringify(res.body)).toBe(200);
		// FR-053: a GET writes no log line of its own.
		for (const level of ['info', 'warn', 'error'] as const) expect(logger[level]).not.toHaveBeenCalled();
		expect(res.body).toEqual({
			data: [
				{ id: 1, total: 10 },
				{ id: 2, total: 20 },
			],
		});

		const head = await agent.head('/api/orders/paid').set('Authorization', userToken());
		expect(head.status).toBe(200);
		expect(head.text).toBeUndefined();

		expect((await agent.get('/api/orders/paid/')).status).toBe(401);
		expect((await agent.get('/api/nothing')).status).toBe(401);
		expect((await agent.get('/api/orders/paid').set('Authorization', shareToken())).status).toBe(401);
	});

	test('404: unknown path, other method, inactive endpoint (also for an admin)', async () => {
		const agent = await start();
		const created = await create(agent);

		for (const [path, res] of [
			['/api/nothing', await agent.get('/api/nothing').set('Authorization', adminToken())],
			['/api', await agent.get('/api').set('Authorization', adminToken())],
			['/api/orders/paid', await agent.delete('/api/orders/paid').set('Authorization', adminToken())],
			['/api/orders/paid', await agent.put('/api/orders/paid').set('Authorization', adminToken())],
		] as const) {
			expect(res.status).toBe(404);
			// The same answer as the 404 handler (error-handler.filter.ts).
			expect(res.body.errors[0]).toEqual({
				message: `Route ${path} doesn't exist.`,
				extensions: { code: 'ROUTE_NOT_FOUND', path },
			});
		}

		await agent.patch(`${PATH}/${created.id}`).set('Authorization', adminToken()).send({ status: 'inactive' });
		expect((await agent.get('/api/orders/paid').set('Authorization', adminToken())).status).toBe(404);
	});

	test('403 without a shared policy; admin always; an endpoint with no policy is admin-only (FR-050, R10)', async () => {
		const agent = await start();
		await create(agent);
		await create(agent, {
			...byStatus,
			path: '/mine',
			params: [],
			sql: 'select id from orders where owner = :current_user',
			policies: [],
		});

		expect((await agent.get('/api/orders/paid').set('Authorization', otherToken())).status).toBe(403);
		expect((await agent.get('/api/orders/paid').set('Authorization', adminToken())).status).toBe(200);
		expect((await agent.get('/api/mine').set('Authorization', userToken())).status).toBe(403);
		expect((await agent.get('/api/mine').set('Authorization', adminToken())).body).toEqual({ data: [] });
	});

	test('the IP limit of a policy applies (R10)', async () => {
		await state.db('directus_policies').where({ id: POLICY }).update({ ip_access: '10.9.9.9' });
		const agent = await start();
		await create(agent);

		expect((await agent.get('/api/orders/paid').set('Authorization', userToken())).status).toBe(403);
	});

	test('a literal segment beats :name; current_user and current_role come from the session', async () => {
		const agent = await start();
		await create(agent);
		await create(agent, {
			...byStatus,
			path: '/orders/mine',
			params: [],
			sql: 'select id, :current_role as role from orders where owner = :current_user order by id',
		});

		const res = await agent.get('/api/orders/mine').set('Authorization', userToken());
		expect(res.body).toEqual({
			data: [
				{ id: 1, role: ROLE },
				{ id: 3, role: ROLE },
			],
		});
	});

	test('400 for wrong values, naming the parameter; no SQL runs (FR-014, SC-004)', async () => {
		const agent = await start();
		await create(agent, {
			...byStatus,
			path: '/orders',
			params: [
				param({ name: 'min', type: 'integer', min: 0 }),
				param({ name: 'ids', type: 'integer', array: true, max_items: 2 }),
			],
			sql: 'select id from orders where total >= coalesce(:min, 0) and id in (:ids) order by id',
		});

		const ok = await agent.get('/api/orders?min=15&ids=1&ids=2').set('Authorization', userToken());
		expect(ok.body).toEqual({ data: [{ id: 2 }] });

		for (const [query, reason] of [
			['min=x&ids=1', '"min" must be a number'],
			['min=-1&ids=1', '"min" must be greater than or equal to 0'],
			['ids=1&ids=2&ids=3', '"ids" must contain less than or equal to 2 items'],
			['ids=1&other=1', '"other" is not allowed'],
			['ids=1&current_user=x', '"current_user" is not allowed'],
		]) {
			const res = await agent.get(`/api/orders?${query}`).set('Authorization', userToken());
			expect(res.status, query).toBe(400);
			expect(res.body.errors[0]).toEqual({
				message: `Invalid query. ${reason}.`,
				extensions: { code: 'INVALID_QUERY', reason },
			});
		}
	});

	test('row_limit caps the rows and QUERY_LIMIT_MAX lowers it (FR-021)', async () => {
		const agent = await start({ QUERY_LIMIT_MAX: 2 });
		await create(agent, { ...byStatus, path: '/all', params: [], sql: 'select id from orders', row_limit: -1 });

		expect((await agent.get('/api/all').set('Authorization', userToken())).body.data).toHaveLength(2);
	});

	test('a database error: 500 with the filtered code only, the message in the log (FR-051)', async () => {
		const agent = await start();
		await create(agent);
		await state.db.schema.dropTable('orders');

		const res = await agent.get('/api/orders/paid').set('Authorization', adminToken());
		expect(res.status).toBe(500);
		expect(res.body).toEqual({
			errors: [
				{
					message: 'An unexpected error occurred.',
					extensions: { code: 'INTERNAL_SERVER_ERROR', database_code: 'SQLITE_ERROR' },
				},
			],
		});
		expect(JSON.stringify(logger.error.mock.calls)).toContain('orders');
	});

	test('a change of a definition is seen by the next call (R5)', async () => {
		const agent = await start();
		const created = await create(agent);

		expect((await agent.get('/api/orders/paid').set('Authorization', userToken())).body.data).toHaveLength(2);

		await agent
			.patch(`${PATH}/${created.id}`)
			.set('Authorization', adminToken())
			.send({ sql: 'select id from orders where status = :status and total > 15' });

		expect((await agent.get('/api/orders/paid').set('Authorization', userToken())).body.data).toEqual([{ id: 2 }]);
	});
});

describe('POST, PATCH /api/* (FR-030..FR-037, FR-052..FR-055)', () => {
	const newOrder = {
		name: 'New order',
		method: 'POST',
		path: '/orders',
		params: [
			param({ name: 'total', in: 'body', type: 'integer', required: true }),
			param({ name: 'meta', in: 'body', type: 'json' }),
		],
		sql: [
			"insert into orders (status, total, owner) values ('new', :total, :current_user) returning id as order_id;",
			'insert into notes (order_id, meta) values (:order_id, :meta);',
			'select o.id, o.total, n.meta from orders o join notes n on n.order_id = o.id where o.id = :order_id',
		].join('\n'),
		policies: [POLICY],
	};

	const infoLines = () => logger.info.mock.calls.map((call) => String(call[0]));
	const orderCount = async () => Number((await state.db('orders').count({ n: '*' }).first())?.['n']);

	beforeEach(async () => {
		await state.db.schema.createTable('notes', (t) => {
			t.increments('id');
			t.integer('order_id');
			t.text('meta');
			t.string('code').unique();
		});
	});

	test('statements commit in one transaction; one info line without body values; cache rule after the commit', async () => {
		const agent = await start();
		const created = await create(agent, newOrder);
		vi.clearAllMocks();

		const res = await agent
			.post('/api/orders')
			.set('Authorization', userToken())
			.send({ total: 987654, meta: { secret: 'note-7f3a' } });

		expect(res.status, JSON.stringify(res.body)).toBe(200);
		expect(res.body).toEqual({ data: [{ id: 4, total: 987654, meta: '{"secret":"note-7f3a"}' }] });
		expect(await state.db('orders').where({ id: 4 }).first()).toMatchObject({ status: 'new', owner: USER });

		expect(infoLines()).toHaveLength(1);
		const [line] = infoLines();
		expect(line).toContain(`Custom API ${created.id} POST /orders user=${USER}`);
		expect(line).toMatch(/steps=1=1,2=1,3=1 \d+ms commit$/);
		expect(line).not.toContain('note-7f3a');
		expect(line).not.toContain('987654');
		expect(vi.mocked(shouldClearCache)).toHaveBeenCalledTimes(1);
	});

	test('OWASP 2026-12-21: a write signed in by the session cookie needs a JSON content type, a token caller does not', async () => {
		const agent = await start();
		await create(agent, {
			...newOrder,
			path: '/orders/touch',
			params: [],
			sql: "update orders set total = total + 1 where status = 'open'",
		});
		const cookie = `directus_session_token=${userToken().slice('Bearer '.length)}`;
		const total = async () => (await state.db('orders').where({ status: 'open' }).first()).total;

		// What a form on another site can send: the cookie and a simple content type, or no body at all.
		const form = await agent.post('/api/orders/touch').set('Cookie', cookie).type('text/plain').send('x=1');
		expect(form.status).toBe(415);
		expect(codes(form.body)).toEqual(['UNSUPPORTED_MEDIA_TYPE']);
		expect((await agent.post('/api/orders/touch').set('Cookie', cookie)).status).toBe(415);
		expect(await total()).toBe(30);

		const json = await agent.post('/api/orders/touch').set('Cookie', cookie).send({});
		expect(json.status, JSON.stringify(json.body)).toBe(200);
		expect((await agent.post('/api/orders/touch').set('Authorization', userToken())).status).toBe(200);
		expect(await total()).toBe(32);
	});

	test('a cache clear that fails after the commit logs the commit only, never a rollback (audit 2026-12-21)', async () => {
		const agent = await start();
		await create(agent, newOrder);
		vi.clearAllMocks();
		vi.mocked(shouldClearCache).mockReturnValueOnce(true);
		const { cache } = getCache();
		// Without a cache the clear throws on null, which is a failing clear too.
		if (cache) vi.spyOn(cache, 'clear').mockRejectedValueOnce(new Error('cache down'));

		const res = await agent.post('/api/orders').set('Authorization', userToken()).send({ total: 5, meta: {} });

		expect(res.status).toBe(500);
		expect(await orderCount()).toBe(4);
		expect(infoLines()).toHaveLength(1);
		expect(infoLines()[0]).toMatch(/ commit$/);
	});

	test('a name no earlier statement returned rolls back: 400 with its code, statement and name, no cache clear (FR-035)', async () => {
		const agent = await start();
		await create(agent, {
			...newOrder,
			method: 'PATCH',
			path: '/orders/close',
			params: [],
			sql: "insert into orders (status) values ('x');\nselect id as open_id from orders where status = 'none';\nupdate orders set status = 'closed' where id = :open_id",
		});
		vi.clearAllMocks();

		const res = await agent.patch('/api/orders/close').set('Authorization', userToken());
		expect(res.status).toBe(400);
		expect(res.body.errors).toEqual([
			{
				message: 'Statement 3 uses :open_id, which no earlier statement returned.',
				extensions: { code: 'CUSTOM_API_STEP_MISSING_COLUMN', statement: 3, name: 'open_id' },
			},
		]);
		expect(await orderCount()).toBe(3);

		expect(infoLines()).toHaveLength(1);
		expect(infoLines()[0]).toMatch(/steps=1=1,2=0 \d+ms rollback \(CUSTOM_API_STEP_MISSING_COLUMN\)$/);
		expect(vi.mocked(shouldClearCache)).not.toHaveBeenCalled();
	});

	test('PATCH: { affected } when the last step returns no row (FR-036)', async () => {
		const agent = await start();
		await create(agent, {
			...newOrder,
			method: 'PATCH',
			path: '/orders/:status/total',
			params: [param({ in: 'path' }), param({ name: 'total', in: 'body', type: 'integer' })],
			sql: 'update orders set total = :total where status = :status',
		});

		const res = await agent.patch('/api/orders/paid/total').set('Authorization', userToken()).send({ total: 5 });
		expect(res.status, JSON.stringify(res.body)).toBe(200);
		expect(res.body).toEqual({ data: { affected: 2 } });
	});

	test('a unique violation: 400 RECORD_NOT_UNIQUE without collection, field or value (plan point 5)', async () => {
		const agent = await start();
		await create(agent, {
			...newOrder,
			path: '/notes',
			params: [param({ name: 'code', in: 'body' })],
			sql: 'insert into notes (code) values (:code)',
		});
		await state.db('notes').insert({ code: 'taken' });

		const res = await agent.post('/api/notes').set('Authorization', userToken()).send({ code: 'taken' });
		expect(res.status).toBe(400);
		expect(res.body.errors).toEqual([
			{ message: 'Value has to be unique.', extensions: { code: 'RECORD_NOT_UNIQUE' } },
		]);
		expect(JSON.stringify(res.body)).not.toContain('notes');
		expect(logger.error).not.toHaveBeenCalled();
	});

	test('a database error in a statement: 500 with the code only; earlier ones rolled back; message in the log', async () => {
		const agent = await start();
		await create(agent, {
			...newOrder,
			path: '/broken',
			params: [],
			sql: "insert into orders (status) values ('x'); update notes set meta = 1 where id = 1",
		});
		await state.db.schema.dropTable('notes');
		vi.clearAllMocks();

		const res = await agent.post('/api/broken').set('Authorization', userToken());
		expect(res.status).toBe(500);
		expect(res.body.errors[0].extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR', database_code: 'SQLITE_ERROR' });
		expect(await orderCount()).toBe(3);
		expect(infoLines()[0]).toMatch(/steps=1=1 \d+ms rollback \(SQLITE_ERROR\)$/);
		expect(String((logger.error.mock.calls[0]?.[0] as Error).message)).toContain('notes');
	});

	test('body values are checked first: unknown key or wrong type is 400 and no statement runs (FR-014)', async () => {
		const agent = await start();
		await create(agent, newOrder);

		const unknown = await agent.post('/api/orders').set('Authorization', userToken()).send({ total: 1, other: 1 });
		expect(unknown.status).toBe(400);
		expect(codes(unknown.body)).toEqual(['INVALID_PAYLOAD']);

		const wrong = await agent.post('/api/orders').set('Authorization', userToken()).send({ total: 'x' });
		expect(wrong.status).toBe(400);
		expect(await orderCount()).toBe(3);
	});
});
