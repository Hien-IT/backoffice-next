// Spec 036 (T009, T014, T018, T021, T023, contracts/tests.md): sign-in sessions. The six routes under
// /backoffice/users/me/sessions and /backoffice/users/:pk/sessions live at Backoffice only (D-220, Directus 404), so they
// are called on each app on its own; what a revoke does to the other app (cookie and refresh token 401 at both) is
// compared with parity(). Session rows are read from the host DB, never through an API with a response cache.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, directusRequest } from '../directus-api.js';
import { assertParity, capture, type Captured, parity } from '../parity.js';
import { closeHostDb, hostDb } from './db-effects.js';
import { type App, cleanupFixtures, createRole, createUser, PASSWORD, urls, type User } from './fixtures.js';
import { cookieNamed } from './flows.js';

const SESSION_COOKIE = 'directus_session_token';
const ME = '/backoffice/users/me/sessions';
const of = (user: string) => `/backoffice/users/${user}/sessions`;
const COLLECTION = `parity_sessions_${Date.now().toString(36)}`;

const base = urls();

interface Session {
	id: string;
	expires: string;
	date_created: string | null;
	last_used: string | null;
	passkey: boolean;
	current: boolean;
}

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

const sessionId = (token: string) => createHash('sha256').update(token).digest('hex');

/** The session token (directus_sessions.token) a session cookie stands for: the `session` claim of its JWT. */
const tokenOf = (cookie: string) =>
	JSON.parse(Buffer.from(cookie.split('=')[1]!.split('.')[1]!, 'base64url').toString()).session as string;

async function loginSession(app: App, user: User): Promise<string> {
	const res = await call(app, 'POST', '/auth/login', {
		body: { email: user.email, password: PASSWORD, mode: 'session' },
	});
	expect(res.status, `${app} login: ${res.text}`).toBe(200);
	return cookieNamed(res, SESSION_COOKIE);
}

async function loginJson(app: App, user: User): Promise<{ access: string; refresh: string }> {
	const res = await call(app, 'POST', '/auth/login', { body: { email: user.email, password: PASSWORD } });
	expect(res.status, `${app} login: ${res.text}`).toBe(200);
	return { access: data(res).access_token, refresh: data(res).refresh_token };
}

async function refreshSession(app: App, cookie: string): Promise<string> {
	const res = await call(app, 'POST', '/auth/refresh', { cookie, body: { mode: 'session' } });
	expect(res.status, `${app} refresh: ${res.text}`).toBe(200);
	return cookieNamed(res, SESSION_COOKIE);
}

async function refreshJson(app: App, refresh: string): Promise<{ access: string; refresh: string }> {
	const res = await call(app, 'POST', '/auth/refresh', { body: { refresh_token: refresh } });
	expect(res.status, `${app} refresh: ${res.text}`).toBe(200);
	return { access: data(res).access_token, refresh: data(res).refresh_token };
}

async function list(options: CallOptions, path = ME): Promise<Session[]> {
	const res = await call('backoffice', 'GET', path, options);
	expect(res.status, res.text).toBe(200);
	return data(res);
}

const revoke = (options: CallOptions, id?: string, path = ME) =>
	call('backoffice', 'DELETE', id ? `${path}/${id}` : path, options);

/** The live session rows of a user in the host DB. */
const rowsOf = async (user: User) =>
	(await hostDb()('directus_sessions').select('token').where({ user: user.id })).map((r) => r.token as string);

const countTokens = async (tokens: string[]) =>
	Number((await hostDb()('directus_sessions').count({ n: '*' }).whereIn('token', tokens).first())?.n);

const activityOf = async (user: User) =>
	Number(
		(await hostDb()('directus_activity').count({ n: '*' }).where({ user: user.id }).orWhere({ item: user.id }).first())
			?.n,
	);

const status = async (app: App, options: CallOptions) =>
	(await call(app, 'GET', '/users/me?fields=id', options)).status;

let role: string;
let adminRole: string;
let sequence = 0;

/** A local user with app access only (or admin access) and a static token. */
async function appUser(prefix: string, admin = false): Promise<User & { token: string }> {
	const token = `parity-sessions-${prefix}-${++sequence}-${Math.random().toString(16).slice(2)}`;
	return { ...(await createUser(`sessions-${prefix}`, { role: admin ? adminRole : role, token })), token };
}

/** A session cookie of a new admin of its own (never the shared admin@example.com of the other suites). */
const adminCookie = async (prefix: string) => loginSession('backoffice', await appUser(prefix, true));

beforeAll(async () => {
	role = await createRole('parity-sessions', { app: true });
	adminRole = await createRole('parity-sessions-admin', { admin: true, app: true });
	await directusRequest('POST', '/collections', { collection: COLLECTION, schema: {}, meta: { hidden: true } });
}, 60_000);

afterAll(async () => {
	await cleanupFixtures();
	await directusRequest('DELETE', `/collections/${COLLECTION}`);
	await closeHostDb();
}, 60_000);

describe('routes (D-220)', () => {
	it.each([
		['GET', ME],
		['DELETE', `${ME}/${'0'.repeat(64)}`],
		['DELETE', ME],
		['GET', of('00000000-0000-4000-8000-000000000000')],
		['DELETE', `${of('00000000-0000-4000-8000-000000000000')}/${'0'.repeat(64)}`],
		['DELETE', of('00000000-0000-4000-8000-000000000000')],
	])('#1 %s %s: Directus 404 ROUTE_NOT_FOUND', async (method, path) => {
		const res = await call('directus', method, path, { token: await adminToken('directus') });
		expect(res.status).toBe(404);
		expect(code(res)).toBe('ROUTE_NOT_FOUND');
	});
});

describe('the list (US1)', () => {
	it('#2 two sessions, one current per caller; no token in the body; never from the shared response cache', async () => {
		const user = await appUser('list');
		const a = await loginSession('backoffice', user);
		const b = await loginSession('backoffice', user);
		await loginJson('backoffice', user);

		const byA = await list({ cookie: a });
		const byB = await list({ cookie: b });

		expect(byA).toHaveLength(3);
		expect(byA.filter((s) => s.current).map((s) => s.id)).toEqual([sessionId(tokenOf(a))]);
		expect(byA[0]!.id).toBe(sessionId(tokenOf(a)));
		expect(byB.filter((s) => s.current).map((s) => s.id)).toEqual([sessionId(tokenOf(b))]);

		const text = JSON.stringify([byA, byB]);
		for (const token of await rowsOf(user)) expect(text).not.toContain(token);

		expect((await list({ token: user.token })).every((s) => !s.current)).toBe(true);
	});

	it('#3 sign-in time kept and last use moved by a refresh in both modes; the id changes', async () => {
		const user = await appUser('dates');
		const json = await loginJson('backoffice', user);
		const cookie = await loginSession('backoffice', user);

		const before = await list({ cookie });
		const jsonRow = before.find((s) => s.id === sessionId(json.refresh))!;
		const cookieRow = before.find((s) => s.current)!;
		for (const row of [jsonRow, cookieRow]) {
			expect(row.date_created).not.toBeNull();
			expect(row.last_used).toBe(row.date_created);
		}

		const json2 = await refreshJson('backoffice', json.refresh);
		const cookie2 = await refreshSession('backoffice', cookie);
		const after = await list({ cookie: cookie2 });

		const jsonAfter = after.find((s) => s.id === sessionId(json2.refresh))!;
		const cookieAfter = after.find((s) => s.current)!;
		expect(after.map((s) => s.id)).not.toContain(jsonRow.id);
		expect(cookieAfter.id).not.toBe(cookieRow.id);

		for (const [was, now] of [
			[jsonRow, jsonAfter],
			[cookieRow, cookieAfter],
		] as const) {
			expect(Date.parse(now.date_created!)).toBe(Date.parse(was.date_created!));
			expect(Date.parse(now.last_used!)).toBeGreaterThanOrEqual(Date.parse(was.last_used!));
		}
	});

	it('#6 share sessions are on no list and stay after "every session"', async () => {
		const item = (await directusRequest('POST', `/items/${COLLECTION}`, {})).data.id;
		const share = (await directusRequest('POST', '/shares', { name: 'parity', collection: COLLECTION, item })).data.id;
		const login = await call('backoffice', 'POST', '/shares/auth', { body: { share } });
		expect(login.status, login.text).toBe(200);
		const shareToken = data(login).refresh_token as string;

		const user = await appUser('share');
		await loginSession('backoffice', user);
		const admin = { cookie: await adminCookie('share-admin') };

		expect((await list(admin, of(user.id))).map((s) => s.id)).not.toContain(sessionId(shareToken));
		expect((await revoke(admin, undefined, of(user.id))).status).toBe(204);
		expect(await countTokens([shareToken])).toBe(1);

		await directusRequest('DELETE', `/shares/${share}`);
	});
});

describe('revoking own sessions (US2)', () => {
	it('#4 a session refreshed in its grace period is one entry; revoking it removes the whole chain', async () => {
		const user = await appUser('chain');
		const other = await loginSession('backoffice', user);
		const a = await loginSession('backoffice', user);
		const stale = sessionId(tokenOf(a));

		// Twice with the old cookie (a → b), then once with the new one (b → c), all within the grace period.
		const b = await refreshSession('backoffice', a);
		expect(tokenOf(await refreshSession('backoffice', a))).toBe(tokenOf(b));
		const c = await refreshSession('backoffice', b);
		const chain = [a, b, c].map(tokenOf);
		expect(await countTokens(chain)).toBe(3);

		const entries = (await list({ cookie: other })).filter((s) => !s.current);
		expect(entries.map((s) => s.id)).toEqual([sessionId(tokenOf(c))]);

		// An id read before the refresh no longer names a listed session.
		expect((await revoke({ cookie: other }, stale)).status).toBe(403);
		expect(await countTokens(chain)).toBe(3);

		const activity = await activityOf(user);
		expect((await revoke({ cookie: other }, sessionId(tokenOf(c)))).status).toBe(204);
		expect(await countTokens(chain)).toBe(0);
		for (const cookie of [a, b, c]) expect(await status('backoffice', { cookie })).toBe(401);
		// #11: no activity row for a revoke.
		expect(await activityOf(user)).toBe(activity);
	});

	it('#4 "every other session" right after a refresh keeps the old cookie of the session in use', async () => {
		const user = await appUser('others');
		const gone = await loginSession('backoffice', user);
		const old = await loginSession('backoffice', user);
		const fresh = await refreshSession('backoffice', old);

		expect((await revoke({ cookie: fresh })).status).toBe(204);
		expect(await status('backoffice', { cookie: gone })).toBe(401);
		expect(await status('backoffice', { cookie: old })).toBe(200);
		expect(await status('backoffice', { cookie: fresh })).toBe(200);
	});

	it('#7 an unknown id is 403; #8 the session in use is 400; nothing removed', async () => {
		const user = await appUser('errors');
		const cookie = await loginSession('backoffice', user);
		const rows = await rowsOf(user);

		const unknown = await revoke({ cookie }, 'f'.repeat(64));
		expect(unknown.status).toBe(403);
		expect(code(unknown)).toBe('FORBIDDEN');

		const own = await revoke({ cookie }, sessionId(tokenOf(cookie)));
		expect(own.status).toBe(400);
		expect(code(own)).toBe('INVALID_PAYLOAD');

		expect((await rowsOf(user)).sort()).toEqual(rows.sort());
	});

	it('#9 a static token has no current; "every other session" ends them all; the static token still works', async () => {
		const user = await appUser('static');
		await loginSession('backoffice', user);
		await loginJson('backoffice', user);

		expect((await list({ token: user.token })).every((s) => !s.current)).toBe(true);
		expect((await revoke({ token: user.token })).status).toBe(204);
		expect(await rowsOf(user)).toEqual([]);
		expect(await status('backoffice', { token: user.token })).toBe(200);
	});

	it('#12 the cookie of a revoked session is 401 at both apps', async () => {
		const user = await appUser('cookie');
		const keep = await loginSession('backoffice', user);
		const cookie = await loginSession('backoffice', user);

		expect((await revoke({ cookie: keep }, sessionId(tokenOf(cookie)))).status).toBe(204);

		const result = await parity({ method: 'GET', path: '/users/me?fields=id', headers: { cookie } });
		assertParity(result);
		expect(result.directus.status).toBe(401);
	});

	it('#13 the refresh token of a revoked session is 401 at both apps; its access token still works at both', async () => {
		const user = await appUser('json');
		const keep = await loginSession('backoffice', user);
		const json = await loginJson('backoffice', user);

		expect((await revoke({ cookie: keep }, sessionId(json.refresh))).status).toBe(204);

		const refresh = await parity(
			{ method: 'POST', path: '/auth/refresh', body: { refresh_token: json.refresh } },
			{ sequential: true },
		);
		assertParity(refresh);
		expect(refresh.directus.status).toBe(401);

		const me = await parity({
			method: 'GET',
			path: '/users/me?fields=id',
			headers: { authorization: `Bearer ${json.access}` },
		});
		assertParity(me);
		expect(me.directus.status).toBe(200);
	});

	it('a password change (DR rule: other sessions end) leaves only the session in use on the list', async () => {
		// An admin of its own: the minimal app permissions cannot update directus_users.
		const user = await appUser('password', true);
		await loginSession('backoffice', user);
		const cookie = await loginSession('backoffice', user);

		const res = await call('backoffice', 'PATCH', '/users/me', { cookie, body: { password: PASSWORD } });
		expect(res.status, res.text).toBe(200);
		expect((await list({ cookie })).map((s) => s.current)).toEqual([true]);
	});
});

describe('sessions of another user (US3)', () => {
	it('#7 an id of another user is 403 like an unknown one; that session stays', async () => {
		const a = await appUser('owner-a');
		const b = await appUser('owner-b');
		const cookieA = await loginSession('backoffice', a);
		const cookieB = await loginSession('backoffice', b);

		const res = await revoke({ cookie: cookieA }, sessionId(tokenOf(cookieB)));
		expect(res.status).toBe(403);
		expect(code(res)).toBe('FORBIDDEN');
		expect(await status('backoffice', { cookie: cookieB })).toBe(200);
	});

	it('#10 not admin: 403 on the :pk routes; admin lists, revokes one and every session; #11 no activity', async () => {
		const user = await appUser('target');
		const caller = await appUser('caller');
		const callerCookie = await loginSession('backoffice', caller);
		const one = await loginSession('backoffice', user);
		const two = await loginSession('backoffice', user);

		for (const res of [
			await call('backoffice', 'GET', of(user.id), { cookie: callerCookie }),
			await revoke({ cookie: callerCookie }, sessionId(tokenOf(one)), of(user.id)),
			await revoke({ cookie: callerCookie }, undefined, of(user.id)),
		]) {
			expect(res.status).toBe(403);
		}

		const admin = { cookie: await adminCookie('admin') };
		const activity = await activityOf(user);

		const listed = await list(admin, of(user.id));
		expect(listed.map((s) => s.id).sort()).toEqual([one, two].map((c) => sessionId(tokenOf(c))).sort());
		expect(listed.every((s) => !s.current)).toBe(true);

		expect((await revoke(admin, sessionId(tokenOf(one)), of(user.id))).status).toBe(204);
		expect(await status('backoffice', { cookie: one })).toBe(401);
		expect((await revoke(admin, undefined, of(user.id))).status).toBe(204);
		expect(await rowsOf(user)).toEqual([]);

		expect(await activityOf(user)).toBe(activity);
		// The admin's own session stays.
		expect(await status('backoffice', admin)).toBe(200);
	});
});

describe('next to Directus 11.17.4 (US5)', () => {
	it('#5 a Directus session is listed without dates and can be revoked (its cookie 401 at Directus)', async () => {
		const user = await appUser('directus');
		const keep = await loginSession('backoffice', user);
		const cookie = await loginSession('directus', user);

		const row = (await list({ cookie: keep })).find((s) => s.id === sessionId(tokenOf(cookie)))!;
		expect(row).toMatchObject({ date_created: null, last_used: null, passkey: false, current: false });

		expect((await revoke({ cookie: keep }, row.id)).status).toBe(204);
		expect(await status('directus', { cookie })).toBe(401);
	});

	it('#5 Directus refreshes a Backoffice session: JSON keeps both dates, session mode gives a row without dates', async () => {
		const user = await appUser('dr-refresh');
		const keep = await loginSession('backoffice', user);
		const json = await loginJson('backoffice', user);
		const cookie = await loginSession('backoffice', user);
		const before = await list({ cookie: keep });

		const json2 = await refreshJson('directus', json.refresh);
		const cookie2 = await refreshSession('directus', cookie);
		const after = await list({ cookie: keep });

		const jsonBefore = before.find((s) => s.id === sessionId(json.refresh))!;
		expect(after.find((s) => s.id === sessionId(json2.refresh))).toMatchObject({
			date_created: jsonBefore.date_created,
			last_used: jsonBefore.last_used,
		});
		expect(after.find((s) => s.id === sessionId(tokenOf(cookie2)))).toMatchObject({
			date_created: null,
			last_used: null,
		});
	});

	it('GET /items/directus_sessions answers the same at both apps with the two columns present', async () => {
		const result = await parity({
			method: 'GET',
			path: '/items/directus_sessions',
			headers: { authorization: `Bearer ${await adminToken('directus')}` },
		});
		assertParity(result);
	});
});
