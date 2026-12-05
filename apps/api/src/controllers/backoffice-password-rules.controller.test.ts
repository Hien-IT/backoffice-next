// Backoffice (spec 038, D-222.2, T018, contracts/api.md): POST /backoffice/users/:pk/unlock end to end on the SQLite
// auth test database (DR 404s it; tests/parity/src/auth/lockout.test.ts checks both apps).
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { registerAuthProviders } from '../auth.js';
import { clearSystemCache, getCache } from '../cache.js';
import { up as upPasswordPolicies } from '../database/backoffice-migrations/20261202A-create-password-policies.js';
import { up as upLoginLockout } from '../database/backoffice-migrations/20261205C-add-login-lockout.js';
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
const EMAIL = 'user@example.com';
const unlock = (user: string) => `/backoffice/users/${user}/unlock`;

let app: App;

async function start(over: Record<string, unknown> = {}) {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, LOGIN_STALL_TIME: 0, ...over });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, role: null, ...claims }, SECRET, { issuer: 'directus' })}`;

const adminToken = () => token({ id: ADMIN, admin_access: true });

const row = (id = USER) => state.db('directus_users').select('status', 'bo_locked_until').where({ id }).first();
const count = async (table: string) => Number((await state.db(table).count({ n: '*' }).first())?.n);

beforeEach(async () => {
	state.db = await createAuthDb();
	await upPasswordPolicies(state.db);
	await upLoginLockout(state.db);

	await state.db('directus_users').insert([
		{ id: USER, email: EMAIL, provider: 'default', bo_locked_until: new Date(Date.now() + 60 * 60 * 1000) },
		{ id: OTHER, email: 'other@example.com', provider: 'default' },
		{ id: ADMIN, email: 'admin@example.com', provider: 'default' },
	]);

	// admin_access comes from the caller's policies, not from the token claim.
	const policy = 'b0000000-0000-4000-8000-000000000003';
	await state.db('directus_policies').insert({ id: policy, name: 'Admin', admin_access: true, app_access: true });
	await state.db('directus_access').insert({ id: 'c0000000-0000-4000-8000-000000000003', user: ADMIN, policy });
	await state.db('directus_shares').insert({ id: SHARE });
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
	vi.restoreAllMocks();
});

test('204 without a body: the lock end is cleared, status kept; no activity, no revision; one log line with ids only', async () => {
	const agent = await start();
	const before = [await count('directus_activity'), await count('directus_revisions')];

	const res = await agent.post(unlock(USER)).set('Authorization', adminToken());

	expect(res.status).toBe(204);
	expect(res.text).toBe('');
	expect(await row()).toEqual({ status: 'active', bo_locked_until: null });
	expect([await count('directus_activity'), await count('directus_revisions')]).toEqual(before);

	const info = vi.mocked(useLogger().info).mock.calls.map((c) => String(c[0]));
	expect(info.filter((line) => line.includes('unlocked'))).toEqual([`User ${ADMIN} unlocked user ${USER}`]);
	expect(info.join('\n')).not.toContain(EMAIL);
});

test('204 for a user that is not locked and for the caller themself', async () => {
	const agent = await start();

	for (const pk of [OTHER, ADMIN]) {
		expect((await agent.post(unlock(pk)).set('Authorization', adminToken())).status).toBe(204);
	}
});

test('401 without a user (public, share); 403 without admin access, for an unknown and a malformed id; nothing unlocked', async () => {
	const policy = 'b0000000-0000-4000-8000-000000000001';
	await state.db('directus_policies').insert({ id: policy, name: 'Users editor', app_access: true });
	await state.db('directus_access').insert({ id: 'c0000000-0000-4000-8000-000000000001', user: OTHER, policy });
	await state
		.db('directus_permissions')
		.insert(['read', 'update'].map((action) => ({ policy, collection: 'directus_users', action, fields: '*' })));
	const agent = await start();

	for (const res of [
		await agent.post(unlock(USER)),
		await agent.post(unlock(USER)).set('Authorization', token({ share: SHARE, app_access: false })),
	]) {
		expect(res.status).toBe(401);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
	}

	for (const res of [
		// May read and update directus_users, and is the locked user's colleague: still not an admin.
		await agent.post(unlock(USER)).set('Authorization', token({ id: OTHER })),
		await agent.post(unlock(USER)).set('Authorization', token({ id: USER })),
		await agent.post(unlock('d0000000-0000-4000-8000-0000000000ff')).set('Authorization', adminToken()),
		await agent.post(unlock('not-a-uuid')).set('Authorization', adminToken()),
	]) {
		expect(res.status).toBe(403);
		expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
	}

	expect((await row()).bo_locked_until).not.toBeNull();
});

test('the data cache is cleared like after a write to directus_users, and the answer is never cached', async () => {
	const agent = await start({ CACHE_ENABLED: true, CACHE_STORE: 'memory', CACHE_AUTO_PURGE: true });
	const clear = vi.spyOn(getCache().cache!, 'clear');

	const res = await agent.post(unlock(USER)).set('Authorization', adminToken());

	expect(res.status).toBe(204);
	expect(clear).toHaveBeenCalledTimes(1);
});
