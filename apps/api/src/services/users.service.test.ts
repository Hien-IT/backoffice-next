// Tests of the UsersService subset of feature 003 (research R5) on the auth test database, with the SchemaOverview
// of the system collections (specials from @backoffice/system-data, like DR).
import { createInspector } from '@backoffice/schema';
import type { Accountability, SchemaOverview } from '@backoffice/types';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../test/directus-db.js';
import { clearSystemCache } from '../cache.js';
import { up as upPasskeys } from '../database/backoffice-migrations/20261101A-create-backoffice-passkeys.js';
import { up as upPasswordPolicies } from '../database/backoffice-migrations/20261202A-create-password-policies.js';
import { up as upLoginLockout } from '../database/backoffice-migrations/20261205C-add-login-lockout.js';
import { up as upTokens } from '../database/backoffice-migrations/20261205B-create-backoffice-tokens.js';
import { createDefaultAccountability } from '../permissions/utils/create-default-accountability.js';
import { getDatabaseSchema } from '../schema/get-database-schema.js';
import { UsersService } from './users.service.js';

// localSchemaCache: the hidden-fields map of D-209 is read on every wildcard read.
vi.mock('../cache.js', () => ({
	getCache: () => ({ cache: null, localSchemaCache: { get: async () => undefined, set: async () => undefined } }),
	clearSystemCache: vi.fn(),
}));
const logger = vi.hoisted(() => ({ warn: vi.fn(), trace: vi.fn() }));
vi.mock('../logger/index.js', () => ({ useLogger: () => logger }));

vi.mock('@backoffice/env', () => ({
	useEnv: () => ({
		MAX_BATCH_MUTATION: Infinity,
		USERS_ADMIN_ACCESS_LIMIT: Infinity,
		USERS_APP_ACCESS_LIMIT: Infinity,
		USERS_API_ACCESS_LIMIT: Infinity,
		SECRET: 'test-secret',
		USER_INVITE_URL_ALLOW_LIST: 'https://allowed.example.com/invite',
	}),
}));

// translateDatabaseError asks the client of the default connection, and ItemsService puts the default connection in
// the context of its action events (emitter stand-in, feature 004), like DR.
vi.mock('../database/index.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../database/index.js')>();
	const getDatabase = () => db;

	return {
		...original,
		default: getDatabase,
		getDatabase,
		getDatabaseClient: (database?: Knex) => (database ? original.getDatabaseClient(database) : 'sqlite'),
	};
});

let db: Knex;
let schema: SchemaOverview;

const ADMIN_ROLE = 'a0000000-0000-4000-8000-000000000001';
const OTHER_ROLE = 'a0000000-0000-4000-8000-000000000002';

beforeEach(async () => {
	db = await createAuthDb();
	schema = await getDatabaseSchema(db, createInspector(db));

	await db('directus_roles').insert([{ id: ADMIN_ROLE }, { id: OTHER_ROLE }]);
	await db('directus_policies').insert({ id: 'b0000000-0000-4000-8000-000000000001', admin_access: true });
	await db('directus_access').insert({
		id: 'c0000000-0000-4000-8000-000000000001',
		role: ADMIN_ROLE,
		policy: 'b0000000-0000-4000-8000-000000000001',
	});
});

afterEach(async () => {
	await db.destroy();
	vi.clearAllMocks();
});

const service = (accountability: Accountability | null = null) =>
	new UsersService({ knex: db, schema, accountability });

describe('createOne', () => {
	test('creates the user with a uuid and the column defaults', async () => {
		const id = await service().createOne({ email: 'new@example.com', provider: 'oidc', external_identifier: 'sub-1' });
		expect(await db('directus_users').where({ id }).first()).toMatchObject({ status: 'active', provider: 'oidc' });
	});

	test('rejects an invalid email and a duplicate email of another case', async () => {
		await expect(service().createOne({ email: 'not-an-email' })).rejects.toMatchObject({ code: 'FAILED_VALIDATION' });

		await service().createOne({ email: 'Taken@example.com' });

		await expect(service().createOne({ email: 'taken@EXAMPLE.com' })).rejects.toMatchObject({
			code: 'RECORD_NOT_UNIQUE',
			extensions: { collection: 'directus_users', field: 'email' },
		});
	});

	test('does not check auth_password_policy (D-219.1)', async () => {
		await db('directus_settings').insert({ auth_password_policy: '/^.{8,}$/' });

		await expect(service().createOne({ email: 'p@example.com', password: 'short' })).resolves.toBeTruthy();
	});
});

describe('deleteMany', () => {
	test('nulls the references of directus/directus#19912, deletes the rows and their sessions', async () => {
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const id = String(await service().createOne({ email: 'gone@example.com' }));

		await db('directus_comments').insert({ id: 'e0000000-0000-4000-8000-000000000001', user_updated: id });
		await db('directus_notifications').insert({ sender: id });
		await db('directus_versions').insert({ id: 'f0000000-0000-4000-8000-000000000001', user_updated: id });
		await db('directus_sessions').insert({ token: 'c'.repeat(64), user: id, expires: new Date(Date.now() + 60_000) });

		await service().deleteOne(id);

		expect(await db('directus_users').where({ id }).first()).toBeUndefined();
		expect(await db('directus_sessions').where({ user: id })).toEqual([]);
		expect((await db('directus_comments').first()).user_updated).toBeNull();
		expect((await db('directus_notifications').first()).sender).toBeNull();
		expect((await db('directus_versions').first()).user_updated).toBeNull();
	});

	// Backoffice (spec 029, D-207.2): no foreign key, so the passkeys of the deleted users are deleted here.
	test('deletes the backoffice_passkeys rows of the deleted users, keeps the others', async () => {
		await upPasskeys(db);
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const gone = String(await service().createOne({ email: 'gone@example.com' }));
		const kept = String(await service().createOne({ email: 'kept@example.com' }));

		const passkey = (id: string, user: string) => ({ id, user, credential_id: id, public_key: 'k', name: 'n' });
		await db('backoffice_passkeys').insert([passkey('p1', gone), passkey('p2', gone), passkey('p3', kept)]);

		await service().deleteMany([gone]);

		expect((await db('backoffice_passkeys').select('id')).map((r) => r.id)).toEqual(['p3']);
	});

	// Backoffice (spec 037, FR-028): the same for the named API tokens.
	test('deletes the backoffice_tokens rows of the deleted users, keeps the others', async () => {
		await upTokens(db);
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const gone = String(await service().createOne({ email: 'gone@example.com' }));
		const kept = String(await service().createOne({ email: 'kept@example.com' }));

		const token = (id: string, user: string) => ({ id, user, name: 'n', token_hash: id.repeat(64), hint: 'abcd' });
		await db('backoffice_tokens').insert([token('1', gone), token('2', gone), token('3', kept)]);

		await service().deleteMany([gone]);

		expect((await db('backoffice_tokens').select('id')).map((r) => r.id)).toEqual(['3']);
	});

	test('without the backoffice_passkeys table (migration not run) the delete still works', async () => {
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const id = String(await service().createOne({ email: 'gone@example.com' }));

		await expect(service().deleteOne(id)).resolves.toBe(id);
	});

	test('the last admin: 422 UNPROCESSABLE_CONTENT, the user and the references to it are kept', async () => {
		const admin = await service().createOne({ email: 'admin@example.com', role: ADMIN_ROLE });
		await db('directus_notifications').insert({ sender: admin });

		await expect(service().deleteMany([admin])).rejects.toMatchObject({ code: 'UNPROCESSABLE_CONTENT' });
		expect(await db('directus_users').where({ id: admin }).first()).toBeDefined();
		expect((await db('directus_notifications').first()).sender).toBe(admin);
	});

	// DR 12 PR 27800: DR cleared the references before it refused
	test('without delete permission: 403, the references to the user are kept', async () => {
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const id = String(await service().createOne({ email: 'target@example.com' }));
		await db('directus_notifications').insert({ sender: id });

		await expect(service(createDefaultAccountability()).deleteOne(id)).rejects.toMatchObject({ code: 'FORBIDDEN' });
		expect((await db('directus_notifications').first()).sender).toBe(id);
	});
});

describe('updateMany', () => {
	async function userWithSessions(): Promise<string> {
		// A status change checks that an admin remains, like DR.
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const id = String(await service().createOne({ email: 's@example.com', password: 'old-password' }));
		const expires = new Date(Date.now() + 60_000);
		await db('directus_sessions').insert([
			{ token: 'a'.repeat(64), user: id, expires },
			{ token: 'b'.repeat(64), user: id, expires },
		]);
		return id;
	}

	test('a password change deletes the other sessions; a status change deletes all', async () => {
		const id = await userWithSessions();
		const withSession: Accountability = { ...createDefaultAccountability(), admin: true, session: 'a'.repeat(64) };

		await service(withSession).updateOne(id, { password: 'new-password' });
		expect((await db('directus_sessions').where({ user: id })).map((s) => s.token)).toEqual(['a'.repeat(64)]);

		await service().updateOne(id, { status: 'suspended' });
		expect(await db('directus_sessions').where({ user: id })).toEqual([]);
	});

	test('an e-mail a flow sends back unchanged keeps the sessions, another one ends them (D-264)', async () => {
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		const id = String(await service().createOne({ email: 'same@example.com' }));
		const sessions = async () => (await db('directus_sessions').where({ user: id })).length;
		await db('directus_sessions').insert({ token: 't1', user: id, expires: new Date() });

		await service().updateOne(id, { first_name: 'A', email: 'same@example.com' }, { sameEmailKeepsSessions: true });
		expect(await sessions()).toBe(1);

		await service().updateOne(id, { email: 'other@example.com' }, { sameEmailKeepsSessions: true });
		expect(await sessions()).toBe(0);

		// No e-mail before and after, as with an SSO user
		await db('directus_users').where({ id }).update({ email: null });
		await db('directus_sessions').insert({ token: 't3', user: id, expires: new Date() });
		await service().updateOne(id, { email: null }, { sameEmailKeepsSessions: true });
		expect(await sessions()).toBe(1);
		await db('directus_sessions').delete();

		// PATCH /users and an SSO login, as in DR (spec 003, FR-073)
		await db('directus_sessions').insert({ token: 't2', user: id, expires: new Date() });
		await service().updateOne(id, { email: 'other@example.com' });
		expect(await sessions()).toBe(0);
	});

	test('rejects tfa_secret and an email for several users; a provider change clears auth_data', async () => {
		const id = await service().createOne({ email: 't@example.com', auth_data: '{"refreshToken":"x"}' });

		await expect(service().updateOne(id, { tfa_secret: 'x' })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
		await expect(service().updateMany([id, id], { email: 'u@example.com' })).rejects.toMatchObject({
			code: 'RECORD_NOT_UNIQUE',
		});

		await service().updateOne(id, { provider: 'oidc' });
		expect((await db('directus_users').where({ id }).first()).auth_data).toBeNull();
	});

	// Spec 038 (D-222, D-222.4, FR-020, FR-022, T019).
	test('lockout: a new password clears the lock, also for a non-admin caller; the lock end is not writable', async () => {
		await upPasswordPolicies(db);
		await upLoginLockout(db);
		schema = await getDatabaseSchema(db, createInspector(db));

		const id = await userWithSessions();
		const lock = () =>
			db('directus_users')
				.update({ bo_locked_until: new Date(Date.now() + 60_000) })
				.where({ id });
		const lockedUntil = async () =>
			(await db('directus_users').select('bo_locked_until').where({ id }).first()).bo_locked_until;

		await lock();
		await service().updateOne(id, { first_name: 'Still locked' });
		expect(await lockedUntil()).not.toBeNull();

		await service().updateOne(id, { password: 'new-password' });
		expect(await lockedUntil()).toBeNull();

		// The user changing their own password (the caller's accountability plus admin, like the 034 route).
		await lock();
		const own: Accountability = { ...createDefaultAccountability(), user: id, admin: true };
		await service(own).updateOne(id, { password: 'newer-password' });
		expect(await lockedUntil()).toBeNull();

		await lock();
		for (const value of [null, new Date().toISOString()]) {
			await expect(service().updateOne(id, { bo_locked_until: value })).rejects.toMatchObject({
				code: 'INVALID_PAYLOAD',
			});
		}
		expect(await lockedUntil()).not.toBeNull();

		// Creating a user with it is not refused (like status, contracts/api.md).
		await expect(
			service().createOne({ email: 'new-locked@example.com', bo_locked_until: new Date().toISOString() }),
		).resolves.toBeTruthy();
	});

	test('a role change checks the remaining admins and clears the caches', async () => {
		const admin = await service().createOne({ email: 'admin@example.com', role: ADMIN_ROLE });
		const other = await service().createOne({ email: 'other@example.com', role: ADMIN_ROLE });

		await service().updateOne(other, { role: OTHER_ROLE });
		expect(clearSystemCache).toHaveBeenCalledTimes(1);

		await expect(service().updateOne(admin, { role: OTHER_ROLE })).rejects.toMatchObject({
			code: 'UNPROCESSABLE_CONTENT',
		});
	});
});

describe('inviteUser and acceptInvite', () => {
	const invited = (email: string) => db('directus_users').where({ email }).first();
	const sign = (payload: object, secret = 'test-secret') =>
		jwt.sign(payload, secret, { issuer: 'directus', expiresIn: '1d' });

	test('creates invited users and logs instead of mailing; re-invites log again and change the role', async () => {
		// A role change checks that an active admin remains, like DR.
		await service().createOne({ email: 'keeper@example.com', role: ADMIN_ROLE });
		logger.warn.mockClear();

		await service().inviteUser(['a@example.com', 'b@example.com'], OTHER_ROLE, null);

		expect(await invited('a@example.com')).toMatchObject({ status: 'invited', role: OTHER_ROLE });
		expect(logger.warn).toHaveBeenCalledWith(
			'[email] Invitation email to "a@example.com" was not sent: Backoffice does not send email.',
		);

		logger.warn.mockClear();
		await service().inviteUser('a@example.com', ADMIN_ROLE, null);

		expect(await invited('a@example.com')).toMatchObject({ status: 'invited', role: ADMIN_ROLE });
		expect(logger.warn).toHaveBeenCalledTimes(1);
		expect(JSON.stringify(logger.warn.mock.calls)).not.toMatch(/token|http/);
	});

	// Backoffice (D-247.2): DR answers 200 for an address that has a user
	test('without create permission a known and an unknown address answer the same 403', async () => {
		await service().createOne({ email: 'known@example.com', status: 'active' });

		for (const email of ['known@example.com', 'unknown@example.com']) {
			await expect(service(createDefaultAccountability()).inviteUser(email, OTHER_ROLE, null)).rejects.toMatchObject({
				code: 'FORBIDDEN',
			});
		}
	});

	test('users in another status are left alone and get no log', async () => {
		await service().createOne({ email: 'active@example.com', role: OTHER_ROLE });
		await service().inviteUser('active@example.com', ADMIN_ROLE, null);

		expect(await invited('active@example.com')).toMatchObject({ status: 'active', role: OTHER_ROLE });
		expect(logger.warn).not.toHaveBeenCalled();
	});

	test('an invite URL outside USER_INVITE_URL_ALLOW_LIST fails at the first write', async () => {
		await expect(service().inviteUser('c@example.com', OTHER_ROLE, 'https://evil.example.com')).rejects.toMatchObject({
			code: 'INVALID_PAYLOAD',
			message: 'Invalid payload. URL "https://evil.example.com" can\'t be used to invite users.',
		});

		expect(await invited('c@example.com')).toBeUndefined();
		await expect(
			service().inviteUser('c@example.com', OTHER_ROLE, 'https://allowed.example.com/invite'),
		).resolves.toBeUndefined();
	});

	test('acceptInvite: scope, status, then password and active without accountability', async () => {
		await service().inviteUser('d@example.com', OTHER_ROLE, null);

		await expect(service().acceptInvite(sign({ email: 'd@example.com', scope: 'other' }), 'pw')).rejects.toMatchObject({
			code: 'FORBIDDEN',
		});

		await expect(
			service().acceptInvite(sign({ email: 'nobody@example.com', scope: 'invite' }), 'pw'),
		).rejects.toMatchObject({ code: 'INVALID_INVITE' });

		await expect(
			service().acceptInvite(sign({ email: 'd@example.com', scope: 'invite' }, 'wrong'), 'pw'),
		).rejects.toMatchObject({ code: 'INVALID_TOKEN' });

		await service().acceptInvite(sign({ email: 'd@example.com', scope: 'invite' }), 'new-password');
		const user = await invited('d@example.com');
		expect(user.status).toBe('active');
		expect(user.password).toMatch(/^\$argon2/);
	});
});

// Backoffice (spec 044, FR-018b): DR 11 ignores the case-insensitive operators here and registers every address.
test('registerUser: the email filter with _ieq and _nicontains', async () => {
	await db('directus_settings').insert({
		public_registration: true,
		public_registration_verify_email: false,
		public_registration_email_filter: JSON.stringify({
			_or: [{ email: { _ieq: 'BOSS@example.com' } }, { email: { _nicontains: 'BLOCKED' } }],
		}),
	});

	await service().registerUser({ email: 'boss@example.com', password: 'pw' });
	await service().registerUser({ email: 'ann@example.com', password: 'pw' });
	await expect(service().registerUser({ email: 'x-blocked@example.com', password: 'pw' })).rejects.toMatchObject({
		code: 'FORBIDDEN',
	});

	const emails = (await db('directus_users').select('email')).map((row) => row.email).sort();
	expect(emails).toEqual(['ann@example.com', 'boss@example.com']);
});
