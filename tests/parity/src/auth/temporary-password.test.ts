// Spec 034 (T005, T008, T012, contracts/tests.md): temporary passwords. A user editor writes the password and
// directus_users.bo_password_change_required through PATCH /users/:pk like any field: both apps answer the same. The
// caller's flag and the change of its own password live under /backoffice/users/me/password at Backoffice only
// (D-217, Directus 404), so those are called on each app on its own. Only the Backoffice app sends a flagged user to the
// change page: the API of both apps keeps answering that user (FR-028, D-217.2).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, directusRequest } from '../directus-api.js';
import { assertParity, capture, type Captured, parity, type ParityRequest } from '../parity.js';
import { closeHostDb, hostDb } from './db-effects.js';
import {
	type App,
	cleanupFixtures,
	createRole,
	createUser,
	PASSWORD,
	setSettings,
	urls,
	type User,
} from './fixtures.js';
import { cookieNamed } from './flows.js';

const SESSION_COOKIE = 'directus_session_token';
const COLUMN = 'bo_password_change_required';
const PATH = '/backoffice/users/me/password';
const TEMPORARY = 'parity-temporary-1';
const NEW = 'parity-new-password-2';

const base = urls();

interface CallOptions {
	token?: string;
	cookie?: string;
	body?: Record<string, unknown>;
}

const call = (app: App, method: string, path: string, options: CallOptions = {}): Promise<Captured> =>
	capture(base[app], {
		method,
		path,
		headers: {
			...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
			...(options.cookie ? { cookie: options.cookie } : {}),
		},
		...(options.body !== undefined ? { body: options.body } : {}),
	});

const data = (res: Captured) => (res.json as { data: any }).data;
const code = (res: Captured) =>
	(res.json as { errors?: { extensions: { code: string } }[] }).errors?.[0]?.extensions.code;

/** Same request to both apps, one after the other (writes), no unaccepted difference. */
async function same(req: ParityRequest, status: number): Promise<Awaited<ReturnType<typeof parity>>> {
	const result = await parity(req, { sequential: true });
	assertParity(result);
	expect(result.directus.status, result.directus.text).toBe(status);
	return result;
}

const flag = async (user: User) =>
	Boolean(Number((await hostDb()('directus_users').select(COLUMN).where({ id: user.id }).first())[COLUMN]));

let role: string;
let policy: string;

/** A local user with app access only (the minimal app permissions: no update on directus_users) and a static token. */
async function appUser(
	prefix: string,
	options: Parameters<typeof createUser>[1] = {},
): Promise<User & { token: string }> {
	const token = `parity-temp-${prefix}-${Math.random().toString(16).slice(2)}`;
	const user = await createUser(`temp-${prefix}`, { role, token, ...options });
	return { ...user, token };
}

async function sessionCookie(app: App, email: string, password: string): Promise<string> {
	const res = await call(app, 'POST', '/auth/login', { body: { email, password, mode: 'session' } });
	expect(res.status, `${app} login: ${res.text}`).toBe(200);
	return cookieNamed(res, SESSION_COOKIE);
}

beforeAll(async () => {
	role = await createRole('parity-temporary-password', { app: true });
	policy = (await hostDb()('directus_access').select('policy').where({ role }).first()).policy;
}, 60_000);

afterAll(async () => {
	await cleanupFixtures();
	await closeHostDb();
}, 60_000);

describe('routes (D-217)', () => {
	it.each([
		['GET', PATH],
		['POST', PATH],
	])('%s %s: Directus 404 ROUTE_NOT_FOUND', async (method, path) => {
		const res = await call('directus', method, path, { token: await adminToken('directus'), body: {} });
		expect(res.status).toBe(404);
		expect(code(res)).toBe('ROUTE_NOT_FOUND');
	});
});

describe('a user editor sets a temporary password (US1)', () => {
	it('PATCH /users/:pk with the password and the flag, then reading it back and its field: same at both apps', async () => {
		const user = await appUser('set');
		const token = await adminToken('directus');
		const before = await hostDb()('directus_activity')
			.count({ n: '*' })
			.where({ collection: 'directus_users', item: user.id });

		const patch = await same(
			{
				method: 'PATCH',
				path: `/users/${user.id}`,
				headers: { authorization: `Bearer ${token}` },
				body: { password: TEMPORARY, [COLUMN]: true },
			},
			200,
		);
		expect(data(patch.directus)[COLUMN]).toBe(true);
		expect(await flag(user)).toBe(true);

		// FR-002: each app wrote its update activity.
		const after = await hostDb()('directus_activity')
			.count({ n: '*' })
			.where({ collection: 'directus_users', item: user.id });
		expect(Number(after[0]!.n) - Number(before[0]!.n)).toBe(2);

		await same(
			{ method: 'GET', path: `/users/${user.id}?fields=${COLUMN}`, headers: { authorization: `Bearer ${token}` } },
			200,
		);

		// FR-030: a field row like any other, not "Database Only".
		const field = await same(
			{ method: 'GET', path: `/fields/directus_users/${COLUMN}`, headers: { authorization: `Bearer ${token}` } },
			200,
		);
		expect(data(field.directus).meta).toEqual(
			expect.objectContaining({ interface: 'boolean', special: ['cast-boolean'] }),
		);

		// The temporary password signs in at both apps.
		await sessionCookie('directus', user.email, TEMPORARY);
		await sessionCookie('backoffice', user.email, TEMPORARY);
	});

	it('a password the settings regex refuses: Directus 400 with the flag unchanged, Backoffice does not check it (D-219.1)', async () => {
		const user = await appUser('policy');
		const restore = await setSettings({ auth_password_policy: '/^.{40,}$/' });
		const body = { password: TEMPORARY, [COLUMN]: true };

		try {
			const directus = await call('directus', 'PATCH', `/users/${user.id}`, {
				token: await adminToken('directus'),
				body,
			});
			expect(directus.status, directus.text).toBe(400);
			expect(code(directus)).toBe('FAILED_VALIDATION');
			expect(await flag(user)).toBe(false);

			const backoffice = await call('backoffice', 'PATCH', `/users/${user.id}`, {
				token: await adminToken('backoffice'),
				body,
			});
			expect(backoffice.status, backoffice.text).toBe(200);
			expect(await flag(user)).toBe(true);
		} finally {
			await restore();
		}
	});

	it('POST /users with the flag on: each app creates the user with the flag (one user per app: emails are unique)', async () => {
		for (const app of ['directus', 'backoffice'] as const) {
			const created = await call(app, 'POST', '/users', {
				token: await adminToken(app),
				body: { email: `temp-new-${app}-${Math.random().toString(16).slice(2)}@example.com`, [COLUMN]: true },
			});
			expect(created.status, created.text).toBe(200);
			expect(data(created)[COLUMN], app).toBe(true);
			await directusRequest('DELETE', `/users/${data(created).id}`);
		}
	});

	it('a user with the minimal app permissions cannot change the flag, of itself or of another user (FR-005)', async () => {
		const user = await appUser('self');
		const other = await appUser('other');
		await directusRequest('PATCH', `/users/${user.id}`, { [COLUMN]: true });

		const self = await same(
			{
				method: 'PATCH',
				path: '/users/me',
				headers: { authorization: `Bearer ${user.token}` },
				body: { [COLUMN]: false },
			},
			403,
		);
		expect(code(self.directus)).toBe('FORBIDDEN');

		await same(
			{
				method: 'PATCH',
				path: `/users/${other.id}`,
				headers: { authorization: `Bearer ${user.token}` },
				body: { [COLUMN]: true },
			},
			403,
		);

		expect(await flag(user)).toBe(true);
		expect(await flag(other)).toBe(false);
	});

	it.each(['directus', 'backoffice'] as const)(
		'%s: setting a password ends the user sessions; a static token keeps working (accepted limit 5)',
		async (app) => {
			const user = await appUser(`sessions-${app}`);
			const cookie = await sessionCookie(app, user.email, PASSWORD);

			const patch = await call(app, 'PATCH', `/users/${user.id}`, {
				token: await adminToken(app),
				body: { password: TEMPORARY, [COLUMN]: true },
			});
			expect(patch.status, patch.text).toBe(200);

			expect((await call(app, 'GET', '/users/me', { cookie })).status).toBe(401);
			expect((await call(app, 'GET', '/users/me', { token: user.token })).status).toBe(200);
		},
	);

	it.each(['directus', 'backoffice'] as const)(
		'%s: turning the flag on or off without a password keeps the user sessions (US1 scenarios 3, 4)',
		async (app) => {
			const user = await appUser(`flag-only-${app}`);
			const cookie = await sessionCookie(app, user.email, PASSWORD);

			for (const value of [true, false]) {
				const patch = await call(app, 'PATCH', `/users/${user.id}`, {
					token: await adminToken(app),
					body: { [COLUMN]: value },
				});
				expect(patch.status, patch.text).toBe(200);
				expect(await flag(user)).toBe(value);
			}

			expect((await call(app, 'GET', '/users/me', { cookie })).status).toBe(200);
		},
	);

	it('a user allowed to update its own password through PATCH /users/me keeps the flag (FR-026)', async () => {
		const permission = await directusRequest('POST', '/permissions', {
			policy,
			collection: 'directus_users',
			action: 'update',
			permissions: { id: { _eq: '$CURRENT_USER' } },
			fields: ['password'],
		});

		try {
			for (const app of ['directus', 'backoffice'] as const) {
				const user = await appUser(`own-${app}`);
				await directusRequest('PATCH', `/users/${user.id}`, { [COLUMN]: true });

				const res = await call(app, 'PATCH', '/users/me', { token: user.token, body: { password: NEW } });
				expect(res.status, `${app}: ${res.text}`).toBe(200);
				expect(await flag(user), app).toBe(true);
			}
		} finally {
			await directusRequest('DELETE', `/permissions/${permission.data.id}`);
		}
	});
});

describe('the flagged user changes its password at Backoffice (US2)', () => {
	it('GET true, same password 400, new password 204, GET false; the session in use stays; old password refused', async () => {
		const user = await appUser('change');
		await directusRequest('PATCH', `/users/${user.id}`, { password: TEMPORARY, [COLUMN]: true });
		const cookie = await sessionCookie('backoffice', user.email, TEMPORARY);
		const otherCookie = await sessionCookie('directus', user.email, TEMPORARY);

		expect(data(await call('backoffice', 'GET', PATH, { cookie }))).toEqual({ change_required: true, expired: false });

		const sameAsCurrent = await call('backoffice', 'POST', PATH, { cookie, body: { password: TEMPORARY } });
		expect(sameAsCurrent.status).toBe(400);
		expect(code(sameAsCurrent)).toBe('INVALID_PAYLOAD');

		const changed = await call('backoffice', 'POST', PATH, { cookie, body: { password: NEW } });
		expect(changed.status, changed.text).toBe(204);

		expect(data(await call('backoffice', 'GET', PATH, { cookie }))).toEqual({ change_required: false, expired: false });
		expect((await call('backoffice', 'GET', '/users/me', { cookie })).status).toBe(200);
		// The other session of the user (made at Directus, same table) has ended.
		expect((await call('directus', 'GET', '/users/me', { cookie: otherCookie })).status).toBe(401);

		for (const app of ['directus', 'backoffice'] as const) {
			const old = await call(app, 'POST', '/auth/login', { body: { email: user.email, password: TEMPORARY } });
			expect(old.status, app).toBe(401);
			await sessionCookie(app, user.email, NEW);
		}

		// Same database: Directus reads the flag off.
		const read = await call('directus', 'GET', `/users/${user.id}?fields=${COLUMN}`, {
			token: await adminToken('directus'),
		});
		expect(data(read)[COLUMN]).toBe(false);
		// Accounted to the user, like PATCH /users/me (the logins above wrote later login rows).
		const update = await hostDb()('directus_activity')
			.select('user')
			.where({ collection: 'directus_users', item: user.id, action: 'update' })
			.orderBy('id', 'desc')
			.first();
		expect(update).toEqual({ user: user.id });
	});
});

describe('where the flag does not apply (US3)', () => {
	it('a flagged user keeps using the API of both apps (FR-028)', async () => {
		const user = await appUser('api');
		await directusRequest('PATCH', `/users/${user.id}`, { [COLUMN]: true });
		const headers = { authorization: `Bearer ${user.token}` };

		await same({ method: 'GET', path: '/users/me', headers }, 200);
		await same({ method: 'GET', path: '/roles/me?fields=id', headers }, 200);
		await same({ method: 'GET', path: '/policies/me/globals', headers }, 200);
	});

	it('a user that is not local with the flag on: GET false, POST 403', async () => {
		const ldap = await appUser('ldap', { provider: 'ldap', password: null, external_identifier: 'ldap-temp-password' });
		await directusRequest('PATCH', `/users/${ldap.id}`, { [COLUMN]: true });

		expect(data(await call('backoffice', 'GET', PATH, { token: ldap.token }))).toEqual({
			change_required: false,
			expired: false,
		});

		const res = await call('backoffice', 'POST', PATH, { token: ldap.token, body: { password: NEW } });
		expect(res.status).toBe(403);
		expect(code(res)).toBe('FORBIDDEN');
	});

	it('the change route is refused without a user (401) and when the flag is off (403)', async () => {
		const user = await appUser('off');

		expect((await call('backoffice', 'POST', PATH, { body: { password: NEW } })).status).toBe(401);
		expect((await call('backoffice', 'GET', PATH)).status).toBe(401);
		expect((await call('backoffice', 'POST', PATH, { token: user.token, body: { password: NEW } })).status).toBe(403);
	});
});
