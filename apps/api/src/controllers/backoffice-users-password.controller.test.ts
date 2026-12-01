// Backoffice (spec 034, T007 + T011, contracts/api.md): GET and POST /backoffice/users/me/password end to end on the
// SQLite auth test database (DR 404s these routes; tests/parity/src/auth/temporary-password.test.ts checks both apps).
import * as env from '@backoffice/env';
import { createInspector } from '@backoffice/schema';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { type App, createApp } from '../app.js';
import { registerAuthProviders } from '../auth.js';
import { clearSystemCache } from '../cache.js';
import { up as upPasswordChangeRequired } from '../database/backoffice-migrations/20261201A-add-password-change-required.js';
import { up as upPasskeys } from '../database/backoffice-migrations/20261101A-create-backoffice-passkeys.js';
import { up as upPasswordPolicies } from '../database/backoffice-migrations/20261202A-create-password-policies.js';
import { ageHistory } from '../test-utils/password-policy-db.js';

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
const ROLE = 'a0000000-0000-4000-8000-000000000001';
const POLICY = 'b0000000-0000-4000-8000-000000000001';
const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const TEMPORARY = 'Temporary1!';
const NEW = 'Brand-new-2!';
const PATH = '/backoffice/users/me/password';

let app: App;

async function start(over: Record<string, unknown> = {}) {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, LOGIN_STALL_TIME: 0, ...over });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, ...claims }, SECRET, { issuer: 'directus' })}`;

/** A JSON token: no session behind it. */
const userToken = () => token({ id: USER, role: ROLE });
/** The token of session `sess-a` of the user (the app's session mode). */
const sessionToken = () => token({ id: USER, role: ROLE, session: 'sess-a' });

const flagOf = async (id = USER) =>
	(await state.db('directus_users').select('bo_password_change_required').where({ id }).first())
		?.bo_password_change_required;

const hashOf = async (id = USER) =>
	(await state.db('directus_users').select('password').where({ id }).first())?.password;

beforeEach(async () => {
	state.db = await createAuthDb();
	await upPasswordChangeRequired(state.db);
	await state.db('directus_roles').insert({ id: ROLE, name: 'Editor' });
	// App access only: the minimal app permissions, no update on directus_users (FR-017).
	await state.db('directus_policies').insert({ id: POLICY, name: 'Editor', app_access: true });
	await state.db('directus_access').insert({ id: 'c0000000-0000-4000-8000-000000000001', role: ROLE, policy: POLICY });

	await state.db('directus_users').insert([
		{
			id: USER,
			email: 'user@example.com',
			role: ROLE,
			password: await argon2.hash(TEMPORARY),
			bo_password_change_required: true,
		},
		{ id: OTHER, email: 'other@example.com', role: ROLE, password: await argon2.hash(TEMPORARY) },
	]);

	const expires = new Date(Date.now() + 60 * 60 * 1000);
	await state.db('directus_sessions').insert([
		{ token: 'sess-a', user: USER, expires },
		{ token: 'sess-b', user: USER, expires },
		{ token: 'sess-other', user: OTHER, expires },
	]);
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
});

describe('GET /backoffice/users/me/password', () => {
	test('401 without a user', async () => {
		const agent = await start();
		const res = await agent.get(PATH);

		expect(res.status).toBe(401);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
	});

	test('true for a local user with the flag on (SQLite gives 1: the numeric form counts as on)', async () => {
		const agent = await start();
		const res = await agent.get(PATH).set('Authorization', sessionToken());

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ data: { change_required: true, expired: false } });
	});

	test('false when the flag is off, null, or the user is not local', async () => {
		const agent = await start();

		await state.db('directus_users').update({ bo_password_change_required: false }).where({ id: USER });
		expect((await agent.get(PATH).set('Authorization', userToken())).body.data.change_required).toBe(false);

		await state.db('directus_users').update({ bo_password_change_required: null }).where({ id: USER });
		expect((await agent.get(PATH).set('Authorization', userToken())).body.data.change_required).toBe(false);

		await state
			.db('directus_users')
			.update({ bo_password_change_required: true, provider: 'ldap' })
			.where({ id: USER });
		expect((await agent.get(PATH).set('Authorization', userToken())).body.data.change_required).toBe(false);
	});

	test('never served from the shared response cache: a changed flag shows on the next read', async () => {
		const agent = await start({ CACHE_ENABLED: true, CACHE_STORE: 'memory', CACHE_AUTO_PURGE: false });

		expect((await agent.get(PATH).set('Authorization', userToken())).body.data.change_required).toBe(true);
		await state.db('directus_users').update({ bo_password_change_required: false }).where({ id: USER });
		expect((await agent.get(PATH).set('Authorization', userToken())).body.data.change_required).toBe(false);
	});
});

describe('share sessions (FR-023)', () => {
	test('a share session has no user: GET and POST are 401', async () => {
		const share = 'e0000000-0000-4000-8000-000000000001';
		await state.db('directus_shares').insert({ id: share });
		await state
			.db('directus_sessions')
			.insert({ token: 'sess-share', share, expires: new Date(Date.now() + 60 * 60 * 1000) });
		const shareToken = token({ share, role: null, app_access: false, session: 'sess-share' });
		const agent = await start();

		expect((await agent.get(PATH).set('Authorization', shareToken)).status).toBe(401);
		expect((await agent.post(PATH).set('Authorization', shareToken).send({ password: NEW })).status).toBe(401);
		expect(await flagOf()).toBeTruthy();
	});
});

describe('POST /backoffice/users/me/password', () => {
	test('401 without a user', async () => {
		const agent = await start();
		const res = await agent.post(PATH).send({ password: NEW });

		expect(res.status).toBe(401);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_CREDENTIALS');
	});

	test('400 INVALID_PAYLOAD without a password, with an empty one or a non-string', async () => {
		const agent = await start();

		for (const body of [{}, { password: '' }, { password: 42 }]) {
			const res = await agent.post(PATH).set('Authorization', sessionToken()).send(body);
			expect(res.status, JSON.stringify(body)).toBe(400);
			expect(res.body.errors[0].extensions.code).toBe('INVALID_PAYLOAD');
		}

		expect(await flagOf()).toBeTruthy();
	});

	test('403 FORBIDDEN when the flag is off (not a general password change route)', async () => {
		const agent = await start();
		await state.db('directus_users').update({ bo_password_change_required: false }).where({ id: USER });
		const before = await hashOf();

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW });

		expect(res.status).toBe(403);
		expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
		expect(await hashOf()).toBe(before);
	});

	test('403 FORBIDDEN for a user that is not local, even with the flag on', async () => {
		const agent = await start();
		await state.db('directus_users').update({ provider: 'ldap' }).where({ id: USER });

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW });

		expect(res.status).toBe(403);
		expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
	});

	test('400 INVALID_PAYLOAD when the new password is the current one', async () => {
		const agent = await start();

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: TEMPORARY });

		expect(res.status).toBe(400);
		expect(res.body.errors[0].extensions.code).toBe('INVALID_PAYLOAD');
		expect(await flagOf()).toBeTruthy();
	});

	test('400 FAILED_VALIDATION on the password field when the password policy refuses it', async () => {
		await state.db('directus_settings').insert({ id: 1, auth_password_policy: '/^.{30,}$/' });
		const agent = await start();

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW });

		expect(res.status).toBe(400);
		expect(res.body.errors[0].extensions.code).toBe('FAILED_VALIDATION');
		expect(res.body.errors[0].extensions.field).toBe('password');
		expect(await flagOf()).toBeTruthy();
	});

	test('204: new password, flag off, this session kept, the other sessions of the user ended', async () => {
		const agent = await start();

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW });

		expect(res.status, JSON.stringify(res.body)).toBe(204);
		expect(await argon2.verify(await hashOf(), NEW)).toBe(true);
		expect(Boolean(Number(await flagOf()))).toBe(false);

		const sessions = (await state.db('directus_sessions').select('token').orderBy('token')).map((r) => r.token);
		expect(sessions).toEqual(['sess-a', 'sess-other']);

		// The session still works and now reads the flag as off.
		const after = await agent.get(PATH).set('Authorization', sessionToken());
		expect(after.body).toEqual({ data: { change_required: false, expired: false } });
	});

	test('204 for a user with only the minimal app permissions; one update activity by the user, no clear password', async () => {
		const agent = await start();

		await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW }).expect(204);

		const activity = await state
			.db('directus_activity')
			.select('id', 'action', 'user', 'collection', 'item')
			.where({ collection: 'directus_users', item: USER });
		expect(activity).toEqual([expect.objectContaining({ action: 'update', user: USER })]);

		const revisions = await state.db('directus_revisions').select('data', 'delta').where({ activity: activity[0]!.id });
		expect(JSON.stringify(revisions)).not.toContain(NEW);
	});

	test('204 for a user without a password yet (nothing to compare)', async () => {
		await state.db('directus_users').update({ password: null }).where({ id: USER });
		const agent = await start();

		await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW }).expect(204);

		expect(await argon2.verify(await hashOf(), NEW)).toBe(true);
	});

	test('a token without a session (JSON mode) ends every session of the user, like PATCH /users/me', async () => {
		const agent = await start();

		await agent.post(PATH).set('Authorization', userToken()).send({ password: NEW }).expect(204);

		const sessions = (await state.db('directus_sessions').select('token')).map((r) => r.token);
		expect(sessions).toEqual(['sess-other']);
	});

	test('a second change after the first one is refused: the flag is already off', async () => {
		const agent = await start();

		await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW }).expect(204);
		const second = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: 'Another-one-3!' });

		expect(second.status).toBe(403);
		expect(await argon2.verify(await hashOf(), NEW)).toBe(true);
	});
});

// Backoffice (spec 035, T031, FR-030..FR-037, D-218): expiry of the password policies on the same two routes.
describe('password expiry (spec 035)', () => {
	const PP = 'e0000000-0000-4000-8000-000000000001';
	const historyOf = async (user = USER) =>
		(await state.db('backoffice_password_history').where({ user }).orderBy('id')).map((r) => r.password as string);

	beforeEach(async () => {
		await upPasskeys(state.db);
		await upPasswordPolicies(state.db);
		await state.db('directus_users').update({ bo_password_change_required: false }).where({ id: USER });
		await state
			.db('backoffice_password_policies')
			.insert({ id: PP, name: 'Expiring', expiry_days: 30, min_age_days: 2, min_length: 8 });
		await state.db('directus_settings').insert({ id: 1, bo_password_policy: PP });
	});

	test('the first read records the current hash: not expired, nothing required', async () => {
		const agent = await start();
		const res = await agent.get(PATH).set('Authorization', userToken());

		expect(res.body).toEqual({ data: { change_required: false, expired: false } });
		expect(await historyOf()).toEqual([await hashOf()]);

		await agent.get(PATH).set('Authorization', userToken());
		expect(await historyOf()).toHaveLength(1);
	});

	test('older than Expiry Days: expired and required, with the flag off', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());
		await ageHistory(state.db, USER, 31);

		expect((await agent.get(PATH).set('Authorization', userToken())).body).toEqual({
			data: { change_required: true, expired: true },
		});
	});

	test('a passkey session gets the same answer (FR-031)', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());
		await ageHistory(state.db, USER, 31);
		await state.db('directus_sessions').update({ bo_passkey: true }).where({ token: 'sess-a' });

		expect((await agent.get(PATH).set('Authorization', sessionToken())).body.data).toEqual({
			change_required: true,
			expired: true,
		});
	});

	test('a hash changed outside the API (DR app, CLI) is recorded once and restarts the clock (FR-022, FR-037)', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());
		await ageHistory(state.db, USER, 31);
		await state
			.db('directus_users')
			.update({ password: await argon2.hash('Set-elsewhere-9') })
			.where({ id: USER });

		expect((await agent.get(PATH).set('Authorization', userToken())).body.data).toEqual({
			change_required: false,
			expired: false,
		});
		expect(await historyOf()).toHaveLength(2);
	});

	test('not a local user: never expired', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());
		await ageHistory(state.db, USER, 31);
		await state.db('directus_users').update({ provider: 'ldap' }).where({ id: USER });

		expect((await agent.get(PATH).set('Authorization', userToken())).body.data).toEqual({
			change_required: false,
			expired: false,
		});
	});

	test('POST: 403 while not expired; 204 once expired (Min Age does not hold it), then no longer expired', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());

		expect((await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW })).status).toBe(403);

		await ageHistory(state.db, USER, 31);
		expect((await agent.post(PATH).set('Authorization', sessionToken()).send({ password: NEW })).status).toBe(204);

		expect((await agent.get(PATH).set('Authorization', sessionToken())).body.data).toEqual({
			change_required: false,
			expired: false,
		});
		expect(await historyOf()).toHaveLength(2);
		expect(await argon2.verify(await hashOf(), NEW)).toBe(true);
	});

	test('POST: a password that breaks the policy is refused with one error per rule', async () => {
		const agent = await start();
		await agent.get(PATH).set('Authorization', userToken());
		await ageHistory(state.db, USER, 31);

		const res = await agent.post(PATH).set('Authorization', sessionToken()).send({ password: 'short' });
		expect(res.status).toBe(400);
		expect(res.body.errors.map((e: any) => e.extensions)).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'password', path: [], type: 'password_min_length', valid: 8 },
		]);
		expect(await historyOf()).toHaveLength(1);
	});
});
