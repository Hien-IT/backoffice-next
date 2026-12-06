// Backoffice (spec 040, D-224, D-224.2, contracts/api.md): GET /backoffice/status through the real app on the SQLite auth
// test database; readClusterStatus is mocked (peers.test.ts and status.test.ts cover it). Parity with DR (404) is
// tests/parity/src/server/status.
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { clearSystemCache } from '../cache.js';
import { readClusterStatus } from '../status/peers.js';

const state = vi.hoisted(() => ({ db: undefined as unknown as Knex }));

vi.mock('../flows.js', async () => (await import('../test-utils/flows.js')).mockFlowManager());

vi.mock('../status/peers.js', () => ({ readClusterStatus: vi.fn(), startStatusPeers: vi.fn() }));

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
const ROLE = 'a0000000-0000-4000-8000-000000000001';
const USER = 'd0000000-0000-4000-8000-000000000001';
const ADMIN = 'd0000000-0000-4000-8000-000000000009';
const ADMIN_POLICY = 'b0000000-0000-4000-8000-000000000009';
const SHARE = 'e0000000-0000-4000-8000-000000000001';
const STATIC = ['static-', 'admin-', 'token'].join('');
const STATUS = { status: 'ok', instance: 'node-1', sections: {}, instances: [], peers_unreachable: false };

let app: App;

async function start() {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET });
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, ...claims }, SECRET, { issuer: 'directus' })}`;
const user = () => token({ id: USER, role: ROLE });
const admin = () => token({ id: ADMIN, role: null, admin_access: true });
const share = () => token({ share: SHARE, role: null, app_access: false, session: 'sess-share' });

beforeEach(async () => {
	state.db = await createAuthDb();
	await state.db('directus_roles').insert({ id: ROLE, name: 'Editor' });
	await state.db('directus_users').insert([
		{ id: USER, email: 'user@example.com', role: ROLE },
		{ id: ADMIN, email: 'admin@example.com', token: STATIC },
	]);
	await state.db('directus_policies').insert({ id: ADMIN_POLICY, name: 'Admin', admin_access: true, app_access: true });
	await state
		.db('directus_access')
		.insert({ id: 'c0000000-0000-4000-8000-000000000009', user: ADMIN, policy: ADMIN_POLICY });
	await state.db('directus_shares').insert({ id: SHARE });
	await state
		.db('directus_sessions')
		.insert({ token: 'sess-share', share: SHARE, expires: new Date(Date.now() + 3_600_000) });
	vi.mocked(readClusterStatus).mockResolvedValue(STATUS as any);
});

afterEach(async () => {
	vi.clearAllMocks();
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
});

test('admin by session JWT or static token: 200 { data } with no-cache', async () => {
	const agent = await start();

	for (const auth of [admin(), `Bearer ${STATIC}`]) {
		const res = await agent.get('/backoffice/status').set('Authorization', auth);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ data: STATUS });
		expect(res.headers['cache-control']).toBe('no-cache');
	}

	expect(readClusterStatus).toHaveBeenCalledTimes(2);
	expect(vi.mocked(readClusterStatus).mock.calls[0]![0]).toMatchObject({
		accountability: { user: ADMIN, admin: true },
	});
});

test('401 without a user (no token, share session, public policy with admin_access), 403 for a non-admin; nothing runs', async () => {
	const agent = await start();

	for (const res of [
		await agent.get('/backoffice/status'),
		await agent.get('/backoffice/status').set('Authorization', share()),
	]) {
		expect(res.status).toBe(401);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
		expect(res.body.data).toBeUndefined();
	}

	const forbidden = await agent.get('/backoffice/status').set('Authorization', user());
	expect(forbidden.status).toBe(403);
	expect(forbidden.body.errors[0].extensions.code).toBe('FORBIDDEN');

	await state
		.db('directus_access')
		.insert({ id: 'c0000000-0000-4000-8000-000000000010', user: null, role: null, policy: ADMIN_POLICY });
	await clearSystemCache();
	expect((await agent.get('/backoffice/status')).status).toBe(401);

	expect(readClusterStatus).not.toHaveBeenCalled();
});
