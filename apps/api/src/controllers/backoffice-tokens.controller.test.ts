// Backoffice (spec 037, D-221, D-221.1, T011 + T018 + T022 + T026, contracts/api.md): the seven token routes and a named
// token as access token, end to end on the SQLite auth test database (DR 404s the routes and 401s the token;
// tests/parity/src/auth/api-tokens.test.ts checks both apps).
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { registerAuthProviders } from '../auth.js';
import { clearSystemCache } from '../cache.js';
import { up as upTokens } from '../database/backoffice-migrations/20261205B-create-backoffice-tokens.js';
import { useLogger } from '../logger/index.js';

const state = vi.hoisted(() => ({ db: undefined as unknown as Knex }));

vi.mock('../flows.js', async () => (await import('../test-utils/flows.js')).mockFlowManager());

vi.mock('@backoffice/env', async (importOriginal) => {
	const actual = await importOriginal<typeof env>();
	return { ...actual, useEnv: vi.fn(actual.useEnv) };
});

vi.mock('../database/index.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../database/index.js')>();
	return { ...original, default: () => state.db, getDatabase: () => state.db, getDatabaseClient: () => 'sqlite' };
});

vi.mock('../schema/get-database-schema.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../schema/get-database-schema.js')>();
	return { ...original, getSchema: () => original.getDatabaseSchema(state.db, createInspector(state.db)) };
});

vi.mock('../logger/index.js', () => {
	const logger = { warn: vi.fn(), debug: vi.fn(), error: vi.fn(), info: vi.fn(), fatal: vi.fn(), trace: vi.fn() };
	return {
		useLogger: () => logger,
		createExpressLogger: () => (_req: unknown, _res: unknown, next: () => void) => next(),
	};
});

const defaults = (await vi.importActual<typeof env>('@backoffice/env')).useEnv();

const SECRET = 'test-secret';
const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const ADMIN = 'd0000000-0000-4000-8000-000000000003';
const SHARE = 'e0000000-0000-4000-8000-000000000001';
const ADMIN_POLICY = 'b0000000-0000-4000-8000-000000000003';
const ME = '/backoffice/users/me/tokens';
const of = (user: string) => `/backoffice/users/${user}/tokens`;
// Built from parts: a literal `token: '...'` reads as a leaked key to gitleaks.
const STATIC_USER = ['static', 'user'].join('-');
const STATIC_ADMIN = ['static', 'admin'].join('-');
const STATIC_PREFIXED = ['bo', 'static-with-the-named-prefix'].join('_');
const UNKNOWN_NAMED = ['bo', 'x'.repeat(43)].join('_');
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

let app: App;

async function start(over: Record<string, unknown> = {}) {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, LOGIN_STALL_TIME: 0, ...over });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const bearer = (value: string) => `Bearer ${value}`;
const shareToken = () =>
	bearer(
		jwt.sign({ share: SHARE, role: null, app_access: false, admin_access: false, session: 'sess-share' }, SECRET, {
			issuer: 'directus',
		}),
	);

const rows = () => state.db('backoffice_tokens').select('*').orderBy('name');
const activityCount = async () => Number((await state.db('directus_activity').count({ n: '*' }).first())?.n);

/** Creates a token through the API with the given static token and returns the answer body's data. */
async function create(agent: ReturnType<typeof request>, auth: string, body: object = {}, path = ME) {
	const res = await agent
		.post(path)
		.set('Authorization', bearer(auth))
		.send({ name: 'Nightly backup', expires: inDays(30), ...body });
	expect(res.status).toBe(200);
	return res.body.data as { id: string; token: string; name: string };
}

beforeEach(async () => {
	state.db = await createAuthDb();
	await upTokens(state.db);

	await state.db('directus_users').insert([
		{ id: USER, email: 'user@example.com', provider: 'default', token: STATIC_USER },
		{ id: OTHER, email: 'other@example.com', provider: 'ldap', token: STATIC_PREFIXED },
		{ id: ADMIN, email: 'admin@example.com', provider: 'default', token: STATIC_ADMIN },
	]);

	// admin_access comes from the caller's policies.
	await state.db('directus_policies').insert({ id: ADMIN_POLICY, name: 'Admin', admin_access: true, app_access: true });
	await state
		.db('directus_access')
		.insert({ id: 'c0000000-0000-4000-8000-000000000003', user: ADMIN, policy: ADMIN_POLICY });
	await state.db('directus_shares').insert({ id: SHARE });
	await state
		.db('directus_sessions')
		.insert({ token: 'sess-share', share: SHARE, expires: new Date(Date.now() + 3_600_000) });

	vi.mocked(useLogger().info).mockClear();
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
	vi.restoreAllMocks();
});

describe('no user: 401 on every route (FR-026)', () => {
	const id = 'f0000000-0000-4000-8000-000000000001';

	test.each([
		['GET', ME],
		['POST', ME],
		['PATCH', `${ME}/${id}`],
		['DELETE', `${ME}/${id}`],
		['GET', of(OTHER)],
		['POST', of(OTHER)],
		['DELETE', `${of(OTHER)}/${id}`],
	])('%s %s: public and share session', async (method, path) => {
		const agent = await start();
		const call = () => agent[method.toLowerCase() as 'get'](path).send({ name: 'x', expires: null });

		for (const res of [await call(), await call().set('Authorization', shareToken())]) {
			expect(res.status).toBe(401);
			expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
		}

		expect(await rows()).toEqual([]);
	});
});

describe('POST and GET /backoffice/users/me/tokens', () => {
	test('the value once, with no-store; the list has no value and no hash; one log line without them', async () => {
		const agent = await start();
		const before = await activityCount();

		const res = await agent
			.post(ME)
			.set('Authorization', bearer(STATIC_USER))
			.send({ name: '  Nightly backup  ', expires: inDays(30) });

		expect(res.status).toBe(200);
		expect(res.headers['cache-control']).toBe('no-store');
		expect(res.body.data).toMatchObject({ name: 'Nightly backup', last_used: null });
		expect(res.body.data.token).toMatch(/^bo_[A-Za-z0-9_-]{43}$/);
		expect(res.body.data.hint).toBe(res.body.data.token.slice(-4));
		const { token, ...listed } = res.body.data;
		const [stored] = await rows();

		const list = await agent.get(ME).set('Authorization', bearer(STATIC_USER));
		expect(list.status).toBe(200);
		expect(list.body.data).toEqual([listed]);
		expect(JSON.stringify(list.body)).not.toContain(token);
		expect(JSON.stringify(list.body)).not.toContain(stored.token_hash);

		const info = vi.mocked(useLogger().info).mock.calls.map((c) => String(c[0]));
		expect(info).toEqual([`User ${USER} created API token ${res.body.data.id} of user ${USER}`]);
		expect(JSON.stringify(vi.mocked(useLogger().info).mock.calls)).not.toContain(token);
		expect(await activityCount()).toBe(before);
	});

	test('no expiry: expires null', async () => {
		const agent = await start();
		expect(await create(agent, STATIC_USER, { expires: null })).toMatchObject({ expires: null });
	});

	test.each([
		['no name', { expires: null }],
		['empty name', { name: '', expires: null }],
		['blank name', { name: '   ', expires: null }],
		['name of 256 characters', { name: 'x'.repeat(256), expires: null }],
		['no expires', { name: 'a' }],
		['expires in the past', { name: 'a', expires: inDays(-1) }],
		['expires not a date', { name: 'a', expires: 'soon' }],
		['another key', { name: 'a', expires: null, token: 'bo_mine' }],
	])('400 for %s; nothing written', async (_, body) => {
		const agent = await start();
		const res = await agent.post(ME).set('Authorization', bearer(STATIC_USER)).send(body);

		expect(res.status).toBe(400);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_PAYLOAD');
		expect(await rows()).toEqual([]);
	});

	test('the 21st token is a 400 with the limit as reason', async () => {
		const agent = await start();
		for (let i = 0; i < 20; i++) await create(agent, STATIC_USER, { name: `t${i}` });

		const res = await agent.post(ME).set('Authorization', bearer(STATIC_USER)).send({ name: 'one more', expires: null });

		expect(res.status).toBe(400);
		expect(res.body.errors[0].extensions.reason).toBe('A user can have at most 20 API tokens');
		expect(await rows()).toHaveLength(20);
	});

	test('never served from the shared response cache: a create shows in the next list', async () => {
		const agent = await start({ CACHE_ENABLED: true, CACHE_STORE: 'memory', CACHE_AUTO_PURGE: false });

		expect((await agent.get(ME).set('Authorization', bearer(STATIC_USER))).body.data).toEqual([]);
		await create(agent, STATIC_USER);
		expect((await agent.get(ME).set('Authorization', bearer(STATIC_USER))).body.data).toHaveLength(1);
	});
});

describe('a named token as access token (D-221.1)', () => {
	test('header and query: the user of the token; another named token keeps working; deleted is 401 like unknown', async () => {
		const agent = await start();
		const first = await create(agent, STATIC_USER, { name: 'first' });
		const second = await create(agent, STATIC_USER, { name: 'second' });

		const viaHeader = await agent.get('/users/me').set('Authorization', bearer(first.token));
		expect(viaHeader.status).toBe(200);
		expect(viaHeader.body.data.id).toBe(USER);
		expect((await agent.get('/users/me').query({ access_token: first.token })).body.data.id).toBe(USER);

		expect((await agent.delete(`${ME}/${first.id}`).set('Authorization', bearer(STATIC_USER))).status).toBe(204);

		const deleted = await agent.get('/users/me').set('Authorization', bearer(first.token));
		const unknown = await agent.get('/users/me').set('Authorization', bearer(UNKNOWN_NAMED));
		expect(deleted.status).toBe(401);
		expect(deleted.body).toEqual(unknown.body);
		expect((await agent.get('/users/me').set('Authorization', bearer(second.token))).status).toBe(200);
		expect((await agent.get('/users/me').set('Authorization', bearer(STATIC_USER))).status).toBe(200);
	});

	test('a named token caller lists but cannot create, rename or delete (403); its own rows stay', async () => {
		const agent = await start();
		const named = await create(agent, STATIC_USER);
		const auth = bearer(named.token);

		expect((await agent.get(ME).set('Authorization', auth)).status).toBe(200);

		for (const res of [
			await agent.post(ME).set('Authorization', auth).send({ name: 'more', expires: null }),
			await agent.patch(`${ME}/${named.id}`).set('Authorization', auth).send({ name: 'renamed' }),
			await agent.delete(`${ME}/${named.id}`).set('Authorization', auth),
		]) {
			expect(res.status).toBe(403);
			expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
		}

		expect((await rows()).map((r) => r.name)).toEqual(['Nightly backup']);
	});

	test("an admin's named token: the admin routes list but do not write", async () => {
		const agent = await start();
		const named = await create(agent, STATIC_ADMIN);
		const target = await create(agent, STATIC_ADMIN, { name: 'for user' }, of(USER));
		const auth = bearer(named.token);

		expect((await agent.get(of(USER)).set('Authorization', auth)).status).toBe(200);
		expect((await agent.post(of(USER)).set('Authorization', auth).send({ name: 'x', expires: null })).status).toBe(403);
		expect((await agent.delete(`${of(USER)}/${target.id}`).set('Authorization', auth)).status).toBe(403);
	});

	test('a DR static token with the named prefix is a static token and manages tokens (research R4)', async () => {
		const agent = await start();

		const own = await create(agent, STATIC_PREFIXED);
		expect((await agent.delete(`${ME}/${own.id}`).set('Authorization', bearer(STATIC_PREFIXED))).status).toBe(204);
	});
});

describe('PATCH and DELETE /backoffice/users/me/tokens/:id', () => {
	test('rename changes only the name; expires or another key is a 400; one log line each', async () => {
		const agent = await start();
		const created = await create(agent, STATIC_USER);
		const [before] = await rows();
		vi.mocked(useLogger().info).mockClear();

		const res = await agent.patch(`${ME}/${created.id}`).set('Authorization', bearer(STATIC_USER)).send({ name: 'CI' });
		expect(res.status).toBe(200);
		expect(res.body.data).toMatchObject({ id: created.id, name: 'CI' });
		expect(res.body.data.token).toBeUndefined();
		expect(await rows()).toEqual([{ ...before, name: 'CI' }]);

		for (const body of [{ name: 'x', expires: null }, { name: 'x', token: 'bo_new' }, {}]) {
			const bad = await agent.patch(`${ME}/${created.id}`).set('Authorization', bearer(STATIC_USER)).send(body);
			expect(bad.status).toBe(400);
		}

		expect(await rows()).toEqual([{ ...before, name: 'CI' }]);
		expect(vi.mocked(useLogger().info).mock.calls.map((c) => String(c[0]))).toEqual([
			`User ${USER} renamed API token ${created.id} of user ${USER}`,
		]);
	});

	test('an unknown, malformed or foreign id: the same 403 for rename and delete; nothing changes', async () => {
		const agent = await start();
		const foreign = await create(agent, STATIC_ADMIN);
		const before = await rows();

		for (const id of [foreign.id, 'f0000000-0000-4000-8000-000000000099', 'not-a-uuid']) {
			const rename = await agent.patch(`${ME}/${id}`).set('Authorization', bearer(STATIC_USER)).send({ name: 'x' });
			const remove = await agent.delete(`${ME}/${id}`).set('Authorization', bearer(STATIC_USER));
			expect([rename.status, remove.status]).toEqual([403, 403]);
			expect(rename.body).toEqual(remove.body);
		}

		expect(await rows()).toEqual(before);
	});
});

describe('/backoffice/users/:pk/tokens (admin)', () => {
	test('403 for a caller without admin access (even with read and update on directus_users)', async () => {
		const policy = 'b0000000-0000-4000-8000-000000000001';
		await state.db('directus_policies').insert({ id: policy, name: 'Users editor', app_access: true });
		await state.db('directus_access').insert({ id: 'c0000000-0000-4000-8000-000000000001', user: USER, policy });
		await state
			.db('directus_permissions')
			.insert(['read', 'update'].map((action) => ({ policy, collection: 'directus_users', action, fields: '*' })));
		const agent = await start();
		const target = await create(agent, STATIC_ADMIN, {}, of(OTHER));
		const auth = bearer(STATIC_USER);

		for (const res of [
			await agent.get(of(OTHER)).set('Authorization', auth),
			await agent.post(of(OTHER)).set('Authorization', auth).send({ name: 'x', expires: null }),
			await agent.delete(`${of(OTHER)}/${target.id}`).set('Authorization', auth),
		]) {
			expect(res.status).toBe(403);
			expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
		}

		expect(await rows()).toHaveLength(1);
	});

	test('admin lists, creates (the token acts as the user) and deletes; the owner sees it at once', async () => {
		const agent = await start();

		const created = await create(agent, STATIC_ADMIN, { name: 'ci-bot' }, of(OTHER));
		expect((await agent.get('/users/me').set('Authorization', bearer(created.token))).body.data.id).toBe(OTHER);

		const own = await agent.get(ME).set('Authorization', bearer(STATIC_PREFIXED));
		expect(own.body.data.map((t: { id: string }) => t.id)).toEqual([created.id]);
		expect((await agent.get(of(OTHER)).set('Authorization', bearer(STATIC_ADMIN))).body.data).toHaveLength(1);

		const wrong = await agent.delete(`${of(USER)}/${created.id}`).set('Authorization', bearer(STATIC_ADMIN));
		expect(wrong.status).toBe(403);
		expect((await agent.delete(`${of(OTHER)}/${created.id}`).set('Authorization', bearer(STATIC_ADMIN))).status).toBe(
			204,
		);
		expect((await agent.get('/users/me').set('Authorization', bearer(created.token))).status).toBe(401);
	});

	test('an unknown or malformed user is 403; no rename route for another user (404)', async () => {
		const agent = await start();

		for (const pk of ['d0000000-0000-4000-8000-000000000099', 'not-a-uuid']) {
			expect((await agent.get(of(pk)).set('Authorization', bearer(STATIC_ADMIN))).status).toBe(403);
		}

		const target = await create(agent, STATIC_ADMIN, {}, of(USER));
		const rename = await agent
			.patch(`${of(USER)}/${target.id}`)
			.set('Authorization', bearer(STATIC_ADMIN))
			.send({ name: 'x' });
		expect(rename.status).toBe(404);
	});

	test('a token for a suspended user is created and works once the user is active', async () => {
		await state.db('directus_users').where({ id: USER }).update({ status: 'suspended' });
		const agent = await start();

		const created = await create(agent, STATIC_ADMIN, {}, of(USER));
		expect((await agent.get('/users/me').set('Authorization', bearer(created.token))).status).toBe(401);

		await state.db('directus_users').where({ id: USER }).update({ status: 'active' });
		expect((await agent.get('/users/me').set('Authorization', bearer(created.token))).status).toBe(200);
	});
});
