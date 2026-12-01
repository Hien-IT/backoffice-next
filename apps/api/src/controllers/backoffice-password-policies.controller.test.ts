// Backoffice (spec 035, T018 + T022 + T023 + T027, D-218, D-218.1): /backoffice/password-policies,
// /backoffice/users/:pk/password-rules and the password policy check of the /users routes, end to end on the SQLite auth
// test database (DR 404s the two routes; tests/parity/src/auth/password-policies.test.ts checks both apps).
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
const EDITOR_ROLE = 'a0000000-0000-4000-8000-000000000002';
const POLICY = 'b0000000-0000-4000-8000-000000000001';
const EDITOR_POLICY = 'b0000000-0000-4000-8000-000000000002';
const ADMIN_ROLE = 'a0000000-0000-4000-8000-0000000000aa';
const ADMIN_POLICY = 'b0000000-0000-4000-8000-0000000000aa';
const ADMIN = 'd0000000-0000-4000-8000-0000000000aa';
const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const EDITOR = 'd0000000-0000-4000-8000-000000000003';
const CURRENT = 'Current-pass-1';
const PATH = '/backoffice/password-policies';

let app: App;

async function start() {
	vi.mocked(env.useEnv).mockReturnValue({ ...defaults, SECRET, LOGIN_STALL_TIME: 0 });
	await registerAuthProviders();
	app = await createApp();
	return request(app.express);
}

const token = (claims: Record<string, unknown>) =>
	`Bearer ${jwt.sign({ app_access: true, admin_access: false, ...claims }, SECRET, { issuer: 'directus' })}`;

const adminToken = () => token({ id: ADMIN, role: ADMIN_ROLE, admin_access: true });
const userToken = (id = USER) => token({ id, role: ROLE });
const editorToken = () => token({ id: EDITOR, role: EDITOR_ROLE });

const typesOf = (body: any) => (body.errors ?? []).map((e: any) => e.extensions.type ?? e.extensions.code);

beforeEach(async () => {
	state.db = await createAuthDb();
	await upPasswordChangeRequired(state.db);
	await upPasswordPolicies(state.db);

	await state.db('directus_settings').insert({ id: 1 });
	await state.db('directus_roles').insert([
		{ id: ROLE, name: 'Staff' },
		{ id: EDITOR_ROLE, name: 'User editor' },
		{ id: ADMIN_ROLE, name: 'Administrator' },
	]);
	await state.db('directus_policies').insert([
		{ id: POLICY, name: 'Staff', app_access: true, admin_access: false },
		{ id: EDITOR_POLICY, name: 'User editor', app_access: true, admin_access: false },
		{ id: ADMIN_POLICY, name: 'Administrator', app_access: true, admin_access: true },
	]);
	await state.db('directus_access').insert([
		{ id: 'c0000000-0000-4000-8000-000000000001', role: ROLE, policy: POLICY },
		{ id: 'c0000000-0000-4000-8000-000000000002', role: EDITOR_ROLE, policy: EDITOR_POLICY },
		{ id: 'c0000000-0000-4000-8000-0000000000aa', role: ADMIN_ROLE, policy: ADMIN_POLICY },
	]);
	await state.db('directus_permissions').insert([
		{ collection: 'directus_users', action: 'read', fields: '*', policy: EDITOR_POLICY, permissions: '{}' },
		{ collection: 'directus_users', action: 'update', fields: '*', policy: EDITOR_POLICY, permissions: '{}' },
		{
			collection: 'directus_users',
			action: 'update',
			fields: 'password',
			policy: POLICY,
			permissions: '{"id":{"_eq":"$CURRENT_USER"}}',
		},
		{
			collection: 'directus_users',
			action: 'read',
			fields: '*',
			policy: POLICY,
			permissions: '{"id":{"_eq":"$CURRENT_USER"}}',
		},
	]);

	const hash = await argon2.hash(CURRENT);
	await state.db('directus_users').insert([
		{ id: ADMIN, email: 'admin@example.com', role: ADMIN_ROLE, password: hash },
		{ id: USER, email: 'user@example.com', role: ROLE, password: hash },
		{ id: OTHER, email: 'other@example.com', role: ROLE, password: hash },
		{ id: EDITOR, email: 'editor@example.com', role: EDITOR_ROLE, password: hash },
	]);
});

afterEach(async () => {
	await app?.nest.close();
	await state.db.destroy();
	await clearSystemCache();
});

describe('/backoffice/password-policies', () => {
	test('401 without a user; 403 for a user that is not an admin, on every route', async () => {
		const agent = await start();

		expect((await agent.get(PATH)).status).toBe(401);
		expect((await agent.get(PATH).set('Authorization', userToken())).status).toBe(403);
		expect((await agent.post(PATH).set('Authorization', userToken()).send({ name: 'x' })).status).toBe(403);
		expect((await agent.get(`${PATH}/x`).set('Authorization', editorToken())).status).toBe(403);
		expect((await agent.patch(`${PATH}/x`).set('Authorization', editorToken()).send({})).status).toBe(403);
		expect((await agent.delete(`${PATH}/x`).set('Authorization', editorToken())).status).toBe(403);
	});

	test('admin: create, list sorted by name, read, update, delete', async () => {
		const agent = await start();

		const b = await agent.post(PATH).set('Authorization', adminToken()).send({ name: 'B', min_length: 8 });
		expect(b.status).toBe(200);
		expect(b.body.data).toMatchObject({ name: 'B', min_length: 8, require_uppercase: false });

		await agent.post(PATH).set('Authorization', adminToken()).send({ name: 'A' }).expect(200);

		const list = await agent.get(PATH).set('Authorization', adminToken());
		expect(list.body.data.map((r: any) => r.name)).toEqual(['A', 'B']);

		const id = b.body.data.id;
		expect((await agent.get(`${PATH}/${id}`).set('Authorization', adminToken())).body.data.name).toBe('B');

		const updated = await agent
			.patch(`${PATH}/${id}`)
			.set('Authorization', adminToken())
			.send({ require_number: true });
		expect(updated.body.data.require_number).toBe(true);

		expect((await agent.delete(`${PATH}/${id}`).set('Authorization', adminToken())).status).toBe(204);
		expect((await agent.get(PATH).set('Authorization', adminToken())).body.data).toHaveLength(1);
	});

	test('validation errors answer 400 with one error per field', async () => {
		const agent = await start();
		const res = await agent.post(PATH).set('Authorization', adminToken()).send({ name: '', history_count: 11 });

		expect(res.status).toBe(400);
		expect(res.body.errors.map((e: any) => e.extensions.field)).toEqual(['name', 'history_count']);
	});
});

describe('/backoffice/users/:pk/password-rules', () => {
	const rulesPath = (id = USER) => `/backoffice/users/${id}/password-rules`;

	beforeEach(async () => {
		await state
			.db('backoffice_password_policies')
			.insert({ id: 'e0000000-0000-4000-8000-000000000001', name: 'P', min_length: 10, min_age_days: 1 });
		await state
			.db('directus_policies')
			.update({ bo_password_policy: 'e0000000-0000-4000-8000-000000000001' })
			.where({ id: POLICY });
	});

	test('the user, an admin and an editor of that user read the rules; anybody else and an unknown user get 403', async () => {
		const agent = await start();

		const own = await agent.get(rulesPath()).set('Authorization', userToken());
		expect(own.status).toBe(200);
		expect(own.body.data.rules).toMatchObject({ min_length: 10, min_age_days: 1, patterns: [] });
		expect(own.body.data.rules).not.toHaveProperty('id');
		expect(own.body.data.rules).not.toHaveProperty('name');

		expect((await agent.get(rulesPath()).set('Authorization', adminToken())).status).toBe(200);
		expect((await agent.get(rulesPath()).set('Authorization', editorToken())).status).toBe(200);
		expect((await agent.get(rulesPath()).set('Authorization', userToken(OTHER))).status).toBe(403);
		expect(
			(await agent.get(rulesPath('d0000000-0000-4000-8000-0000000000ff')).set('Authorization', adminToken())).status,
		).toBe(403);
		expect((await agent.get(rulesPath())).status).toBe(401);
	});

	test('null when no policy applies or the user is not local; the settings regex first in patterns', async () => {
		const agent = await start();

		expect((await agent.get(rulesPath(EDITOR)).set('Authorization', adminToken())).body.data.rules).toBeNull();

		await state.db('directus_settings').update({ auth_password_policy: '/^.{8,}$/' });
		expect((await agent.get(rulesPath()).set('Authorization', adminToken())).body.data.rules.patterns).toEqual([
			'/^.{8,}$/',
		]);

		await state.db('directus_users').update({ provider: 'ldap' }).where({ id: USER });
		expect((await agent.get(rulesPath()).set('Authorization', adminToken())).body.data.rules).toBeNull();
	});
});

describe('password policy on the /users routes (D-218.1)', () => {
	const PP = 'e0000000-0000-4000-8000-000000000001';
	const historyOf = async (user = USER) =>
		(await state.db('backoffice_password_history').where({ user }).orderBy('id')).map((r) => r.password as string);
	const hashOf = async (id = USER) => (await state.db('directus_users').where({ id }).first()).password as string;

	beforeEach(async () => {
		await state
			.db('backoffice_password_policies')
			.insert({ id: PP, name: 'P', min_length: 12, require_number: true, history_count: 2 });
		await state.db('directus_policies').update({ bo_password_policy: PP }).where({ id: POLICY });
	});

	test('no password policy for the user: like DR (only the settings regex)', async () => {
		const agent = await start();
		await agent.patch(`/users/${EDITOR}`).set('Authorization', adminToken()).send({ password: 'short' }).expect(200);
	});

	test('a weak password: 400 with one error per rule, nothing written, no history row', async () => {
		const agent = await start();
		const before = await hashOf();

		const res = await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'short', first_name: 'X' });

		expect(res.status).toBe(400);
		expect(typesOf(res.body)).toEqual(['password_min_length', 'password_number']);
		expect(JSON.stringify(res.body)).not.toContain('short');
		expect(await hashOf()).toBe(before);
		expect((await state.db('directus_users').where({ id: USER }).first()).first_name).toBeNull();
		expect(await historyOf()).toEqual([]);
	});

	test('the settings regex fails first: the DR error alone', async () => {
		await state.db('directus_settings').update({ auth_password_policy: '/^.{30,}$/' });
		const agent = await start();

		const res = await agent.patch(`/users/${USER}`).set('Authorization', adminToken()).send({ password: 'short' });
		expect(res.status).toBe(400);
		expect(res.body.errors).toHaveLength(1);
		expect(res.body.errors[0].extensions.code).toBe('FAILED_VALIDATION');
		expect(res.body.errors[0].extensions.type).not.toMatch(/^password_/);
	});

	test('a good password is saved; the replaced and the new hash go to the history (FR-028)', async () => {
		const agent = await start();
		const before = await hashOf();

		await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'Long-enough-12' })
			.expect(200);

		expect(await historyOf()).toEqual([before, await hashOf()]);
	});

	test('the current password and the history within the count are refused, also when an admin sets it (FR-029)', async () => {
		const agent = await start();

		const reuse = await agent.patch(`/users/${USER}`).set('Authorization', adminToken()).send({ password: CURRENT });
		expect(typesOf(reuse.body)).toEqual(['password_history']);

		await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'Long-enough-12' })
			.expect(200);
		await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'Long-enough-13' })
			.expect(200);

		// History count 2: the current one and the one before are refused, the older one is allowed again.
		expect(
			(await agent.patch(`/users/${USER}`).set('Authorization', adminToken()).send({ password: 'Long-enough-12' }))
				.status,
		).toBe(400);
		await agent.patch(`/users/${USER}`).set('Authorization', adminToken()).send({ password: CURRENT }).expect(200);
	});

	test('one password for several users: refused when one of them breaks its rules', async () => {
		const agent = await start();

		const res = await agent
			.patch('/users')
			.set('Authorization', adminToken())
			.send({ keys: [USER, EDITOR], data: { password: 'short' } });

		expect(res.status).toBe(400);
		expect(await argon2.verify(await hashOf(EDITOR), CURRENT)).toBe(true);
	});

	test('a role changed in the same save counts; a user that is not local is not checked', async () => {
		const agent = await start();

		await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'short', role: EDITOR_ROLE })
			.expect(200);

		await state.db('directus_users').update({ role: ROLE, provider: 'ldap' }).where({ id: OTHER });
		await agent.patch(`/users/${OTHER}`).set('Authorization', adminToken()).send({ password: 'short' }).expect(200);
		expect(await historyOf(OTHER)).toEqual([]);
	});

	test('a new user is checked against the role and policies of the payload', async () => {
		const agent = await start();

		const weak = await agent
			.post('/users')
			.set('Authorization', adminToken())
			.send({ email: 'n1@example.com', password: 'short', role: ROLE });
		expect(weak.status).toBe(400);

		const viaPolicy = await agent
			.post('/users')
			.set('Authorization', adminToken())
			.send({ email: 'n2@example.com', password: 'short', policies: [{ policy: POLICY }] });
		expect(viaPolicy.status).toBe(400);

		await agent
			.post('/users')
			.set('Authorization', adminToken())
			.send({ email: 'n3@example.com', password: 'short' })
			.expect(200);

		const good = await agent
			.post('/users')
			.set('Authorization', adminToken())
			.send({ email: 'n4@example.com', password: 'Long-enough-12', role: ROLE });
		expect(await historyOf(good.body.data.id)).toHaveLength(1);
	});

	test('deleting a user deletes the history (FR-027)', async () => {
		const agent = await start();
		await agent
			.patch(`/users/${USER}`)
			.set('Authorization', adminToken())
			.send({ password: 'Long-enough-12' })
			.expect(200);

		await agent.delete(`/users/${USER}`).set('Authorization', adminToken()).expect(204);
		expect(await historyOf()).toEqual([]);
	});

	describe('Min Age Days (FR-057, FR-058, research R14)', () => {
		beforeEach(async () => {
			await state.db('backoffice_password_policies').update({ min_age_days: 1 }).where({ id: PP });
		});

		test('right after an admin set it the user cannot change it; once old enough they can, then not again', async () => {
			const agent = await start();
			await agent
				.patch(`/users/${USER}`)
				.set('Authorization', adminToken())
				.send({ password: 'Long-enough-12' })
				.expect(200);

			const held = await agent
				.patch('/users/me')
				.set('Authorization', userToken())
				.send({ password: 'Long-enough-13' });
			expect(typesOf(held.body)).toEqual(['password_min_age']);

			await ageHistory(state.db, USER, 2);
			await agent.patch('/users/me').set('Authorization', userToken()).send({ password: 'Long-enough-13' }).expect(200);

			const again = await agent
				.patch('/users/me')
				.set('Authorization', userToken())
				.send({ password: 'Long-enough-14' });
			expect(typesOf(again.body)).toEqual(['password_min_age']);
		});

		test('an admin setting it is never held; the 034 flag lets the user change it at once', async () => {
			const agent = await start();
			await agent
				.patch(`/users/${USER}`)
				.set('Authorization', adminToken())
				.send({ password: 'Long-enough-12' })
				.expect(200);
			await agent
				.patch(`/users/${USER}`)
				.set('Authorization', adminToken())
				.send({ password: 'Long-enough-13' })
				.expect(200);

			await state.db('directus_users').update({ bo_password_change_required: true }).where({ id: USER });
			await agent.patch('/users/me').set('Authorization', userToken()).send({ password: 'Long-enough-14' }).expect(200);
		});
	});
});
