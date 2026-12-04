// Backoffice (spec 036, D-220, T008 + T013 + T017 + T020, contracts/api.md): the six session routes end to end on the
// SQLite auth test database (DR 404s them; tests/parity/src/auth/sessions.test.ts checks both apps).
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { registerAuthProviders } from '../auth.js';
import { sessionId } from '../auth/sessions/sessions.js';
import { clearSystemCache } from '../cache.js';
import { up as upPasskeys } from '../database/backoffice-migrations/20261101A-create-backoffice-passkeys.js';
import emitter from '../emitter.js';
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
const ME = '/backoffice/users/me/sessions';
const of = (user: string) => `/backoffice/users/${user}/sessions`;

let app: App;

async function start(over: Record<string, unknown> = {}) {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, LOGIN_STALL_TIME: 0, ...over });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, ...claims }, SECRET, { issuer: 'directus' })}`;

/** The token of a session of the user (the app's session mode). */
const sessionToken = (session: string, id = USER) => token({ id, role: null, session });
/** A JSON or static-like token: no session behind it. */
const plainToken = (id = USER) => token({ id, role: null });
const adminToken = (session = 'sess-admin') => token({ id: ADMIN, role: null, admin_access: true, session });
const shareToken = () => token({ share: SHARE, role: null, app_access: false, session: 'sess-share' });

const tokens = async () => (await state.db('directus_sessions').select('token').orderBy('token')).map((r) => r.token);
const activityCount = async () => Number((await state.db('directus_activity').count({ n: '*' }).first())?.n);

beforeEach(async () => {
	state.db = await createAuthDb();
	await upPasskeys(state.db);

	await state.db('directus_users').insert([
		{ id: USER, email: 'user@example.com', provider: 'default' },
		{ id: OTHER, email: 'other@example.com', provider: 'ldap' },
		{ id: ADMIN, email: 'admin@example.com', provider: 'default' },
	]);

	// admin_access comes from the caller's policies, not from the token claim.
	await state.db('directus_policies').insert({ id: ADMIN_POLICY, name: 'Admin', admin_access: true, app_access: true });
	await state
		.db('directus_access')
		.insert({ id: 'c0000000-0000-4000-8000-000000000003', user: ADMIN, policy: ADMIN_POLICY });
	await state.db('directus_shares').insert({ id: SHARE });

	const expires = new Date(Date.now() + 60 * 60 * 1000);
	await state.db('directus_sessions').insert([
		{ token: 'sess-a', user: USER, expires, ip: '10.0.0.1', user_agent: 'UA-A' },
		{ token: 'sess-b', user: USER, expires: new Date(Date.now() + 30 * 60 * 1000) },
		{ token: 'sess-other', user: OTHER, expires },
		{ token: 'sess-admin', user: ADMIN, expires },
		{ token: 'sess-share', share: SHARE, expires },
	]);
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
	vi.restoreAllMocks();
});

describe('no user: 401 on every route (FR-023)', () => {
	test.each([
		['GET', ME],
		['DELETE', `${ME}/${sessionId('sess-b')}`],
		['DELETE', ME],
		['GET', of(OTHER)],
		['DELETE', `${of(OTHER)}/${sessionId('sess-other')}`],
		['DELETE', of(OTHER)],
	])('%s %s: public and share session', async (method, path) => {
		const agent = await start();
		const call = () => (method === 'GET' ? agent.get(path) : agent.delete(path));

		for (const res of [await call(), await call().set('Authorization', shareToken())]) {
			expect(res.status).toBe(401);
			expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
		}

		expect(await tokens()).toHaveLength(5);
	});
});

describe('GET /backoffice/users/me/sessions', () => {
	test('the live sessions of the caller, the one in use first; no token in the body', async () => {
		const agent = await start();
		const res = await agent.get(ME).set('Authorization', sessionToken('sess-b'));

		expect(res.status).toBe(200);
		expect(res.body.data.map((s: { id: string; current: boolean }) => [s.id, s.current])).toEqual([
			[sessionId('sess-b'), true],
			[sessionId('sess-a'), false],
		]);
		expect(res.body.data[1]).toMatchObject({ ip: '10.0.0.1', user_agent: 'UA-A', passkey: false, date_created: null });
		expect(JSON.stringify(res.body)).not.toMatch(/sess-/);
	});

	test('a caller without a session (JSON or static token): no current', async () => {
		const agent = await start();
		const res = await agent.get(ME).set('Authorization', plainToken());

		expect(res.body.data).toHaveLength(2);
		expect(res.body.data.every((s: { current: boolean }) => !s.current)).toBe(true);
	});

	test('never served from the shared response cache: two sessions of one user each see their own current', async () => {
		const agent = await start({ CACHE_ENABLED: true, CACHE_STORE: 'memory', CACHE_AUTO_PURGE: false });

		const a = await agent.get(ME).set('Authorization', sessionToken('sess-a'));
		const b = await agent.get(ME).set('Authorization', sessionToken('sess-b'));

		expect(a.body.data[0]).toMatchObject({ id: sessionId('sess-a'), current: true });
		expect(b.body.data[0]).toMatchObject({ id: sessionId('sess-b'), current: true });
	});
});

describe('DELETE /backoffice/users/me/sessions(/:id)', () => {
	test('204 removes another session; no activity, no logout event; one log line without tokens', async () => {
		const emitAction = vi.spyOn(emitter, 'emitAction');
		const agent = await start();
		const before = await activityCount();

		const res = await agent.delete(`${ME}/${sessionId('sess-b')}`).set('Authorization', sessionToken('sess-a'));

		expect(res.status).toBe(204);
		expect(await tokens()).toEqual(['sess-a', 'sess-admin', 'sess-other', 'sess-share']);
		expect(await activityCount()).toBe(before);
		expect(emitAction.mock.calls.map(([event]) => event)).not.toContainEqual(expect.stringMatching(/logout|delete/));

		const info = vi.mocked(useLogger().info).mock.calls.map((c) => String(c[0]));
		expect(info.some((line) => line.includes(USER))).toBe(true);
		expect(info.join('\n')).not.toMatch(/sess-/);
	});

	test('400 for the session in use, 403 for an unknown id or one of another user; nothing removed', async () => {
		const agent = await start();

		const own = await agent.delete(`${ME}/${sessionId('sess-a')}`).set('Authorization', sessionToken('sess-a'));
		expect(own.status).toBe(400);
		expect(own.body.errors[0].extensions.code).toBe('INVALID_PAYLOAD');

		for (const id of ['0'.repeat(64), sessionId('sess-other'), sessionId('sess-share')]) {
			const res = await agent.delete(`${ME}/${id}`).set('Authorization', sessionToken('sess-a'));
			expect(res.status).toBe(403);
			expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
		}

		expect(await tokens()).toHaveLength(5);
	});

	test('every other session: the one in use, other users and share sessions stay', async () => {
		const agent = await start();

		expect((await agent.delete(ME).set('Authorization', sessionToken('sess-a'))).status).toBe(204);
		expect(await tokens()).toEqual(['sess-a', 'sess-admin', 'sess-other', 'sess-share']);
	});

	test('every other session without a session in use: all of the user (clarify Q4)', async () => {
		const agent = await start();

		expect((await agent.delete(ME).set('Authorization', plainToken())).status).toBe(204);
		expect(await tokens()).toEqual(['sess-admin', 'sess-other', 'sess-share']);
	});
});

describe('/backoffice/users/:pk/sessions (admin)', () => {
	test('403 for a caller without admin access on the three routes (even with read and update on directus_users)', async () => {
		const policy = 'b0000000-0000-4000-8000-000000000001';
		await state.db('directus_policies').insert({ id: policy, name: 'Users editor', app_access: true });
		await state.db('directus_access').insert({ id: 'c0000000-0000-4000-8000-000000000001', user: USER, policy });
		await state
			.db('directus_permissions')
			.insert(['read', 'update'].map((action) => ({ policy, collection: 'directus_users', action, fields: '*' })));
		const agent = await start();

		for (const res of [
			await agent.get(of(OTHER)).set('Authorization', sessionToken('sess-a')),
			await agent.delete(`${of(OTHER)}/${sessionId('sess-other')}`).set('Authorization', sessionToken('sess-a')),
			await agent.delete(of(OTHER)).set('Authorization', sessionToken('sess-a')),
		]) {
			expect(res.status).toBe(403);
			expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
		}

		expect(await tokens()).toHaveLength(5);
	});

	test('admin reads another user (LDAP too): no current; an unknown or malformed user is 403', async () => {
		const agent = await start();

		const res = await agent.get(of(USER)).set('Authorization', adminToken());
		expect(res.status).toBe(200);
		expect(res.body.data.map((s: { id: string }) => s.id).sort()).toEqual(
			[sessionId('sess-a'), sessionId('sess-b')].sort(),
		);
		expect(res.body.data.every((s: { current: boolean }) => !s.current)).toBe(true);

		expect((await agent.get(of(OTHER)).set('Authorization', adminToken())).body.data).toHaveLength(1);

		for (const pk of ['d0000000-0000-4000-8000-000000000099', 'not-a-uuid']) {
			expect((await agent.get(of(pk)).set('Authorization', adminToken())).status).toBe(403);
		}
	});

	test('admin revokes one session, then every session of the user; its own and share sessions stay', async () => {
		const agent = await start();

		const wrong = await agent.delete(`${of(USER)}/${sessionId('sess-other')}`).set('Authorization', adminToken());
		expect(wrong.status).toBe(403);

		expect(
			(await agent.delete(`${of(OTHER)}/${sessionId('sess-other')}`).set('Authorization', adminToken())).status,
		).toBe(204);
		expect((await agent.delete(of(USER)).set('Authorization', adminToken())).status).toBe(204);
		expect(await tokens()).toEqual(['sess-admin', 'sess-share']);
	});

	test(':pk is the caller: the me rules (current, 400 for the session in use, "all" keeps it)', async () => {
		await state
			.db('directus_sessions')
			.insert({ token: 'sess-admin-2', user: ADMIN, expires: new Date(Date.now() + 60_000) });
		const agent = await start();

		const list = await agent.get(of(ADMIN)).set('Authorization', adminToken());
		expect(list.body.data[0]).toMatchObject({ id: sessionId('sess-admin'), current: true });

		expect(
			(await agent.delete(`${of(ADMIN)}/${sessionId('sess-admin')}`).set('Authorization', adminToken())).status,
		).toBe(400);
		expect((await agent.delete(of(ADMIN)).set('Authorization', adminToken())).status).toBe(204);
		expect(await tokens()).toEqual(['sess-a', 'sess-admin', 'sess-b', 'sess-other', 'sess-share']);
	});
});
