// Spec 038 (contracts/tests.md, cases #2-#16): temporary account lockout after failed logins. The rule lives in a
// password policy of Backoffice and only Backoffice applies it: a locked user is refused there with the wrong-password
// answer (D-222) while Directus on the same database lets the user in (D-222.1); the unlock route is Backoffice only
// (D-222.2, Directus 404) and so is the refusal of bo_locked_until in PATCH /users (D-222.4). So each app is called on
// its own. Case #1 (no rule: nothing changes) is login-attempts.test.ts, unchanged; case #5 (passkey) is in
// passkey.test.ts next to its helpers; case #17 (the two policy columns) is in password-policies.test.ts.
// The lock end is read through GET /users at Backoffice and set through PATCH /users at Directus: the test process
// cannot write the SQLite file on CI, and a host in another time zone reads MySQL timestamps shifted.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, appRequest, directusRequest } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { gql } from '../graphql/helpers.js';
import { assertParity, capture, type Captured, parity } from '../parity.js';
import { closeRedis, redis } from '../redis.js';
import { parseSuite } from '../suite.js';
import { captureDbEffects, closeHostDb, hostDb } from './db-effects.js';
import {
	type App,
	APPS,
	cleanupFixtures,
	createRole,
	createUser,
	PASSWORD,
	setSettings,
	updateUser,
	urls,
	type User,
} from './fixtures.js';
import { post } from './flows.js';
import { totp } from './tokens.js';

const base = urls();
const [vendor] = getDbsToTest();
const MINUTE = 60_000;
const NO_ID = '00000000-0000-4000-8000-000000000000';

interface CallOptions {
	token?: string;
	body?: Record<string, unknown>;
}

const call = (app: App, method: string, path: string, options: CallOptions = {}): Promise<Captured> =>
	capture(base[app], {
		method,
		path,
		headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
		...(options.body !== undefined ? { body: options.body } : {}),
	});

const data = (res: Captured) => (res.json as { data: any }).data;
const code = (res: Captured) =>
	(res.json as { errors?: { extensions: { code: string } }[] }).errors?.[0]?.extensions.code;

const login = (app: App, user: User, extra: Record<string, unknown> = {}) =>
	capture(base[app], post('/auth/login', { email: user.email, password: user.password, ...extra }));

/** `times` wrong passwords in a row. */
async function fail(user: User, times: number, app: App = 'backoffice') {
	for (let i = 0; i < times; i++) expect((await login(app, user, { password: 'wrong' })).status).toBe(401);
}

let admin: string;

/** The lock end of a user in ms, null when there is none. */
async function lockedUntil(user: User): Promise<number | null> {
	const res = await call('backoffice', 'GET', `/users/${user.id}?fields=bo_locked_until`, { token: admin });
	expect(res.status, res.text).toBe(200);
	const value = data(res).bo_locked_until as string | null;
	return value === null ? null : new Date(value).getTime();
}

const unlock = (user: User, token: string | undefined = admin) =>
	call('backoffice', 'POST', `/backoffice/users/${user.id}/unlock`, token ? { token } : {});

// From the database: GET /users/:id of Directus can answer from its response cache.
const userStatus = async (user: User) =>
	(await hostDb()('directus_users').select('status').where({ id: user.id }).first()).status as string;

const attempts = (user: User) => redis().get(`rlflx:${user.id}`);
const counter = (user: User) => redis().get(`bo-lockout:${user.id}`);

const policies: string[] = [];

async function passwordPolicy(rules: Record<string, unknown>): Promise<string> {
	const res = await appRequest('backoffice', 'POST', '/backoffice/password-policies', {
		name: `parity-lockout-${Math.random().toString(16).slice(2)}`,
		...rules,
	});
	policies.push(res.data.id);
	return res.data.id;
}

/** A role whose access policy picks a password policy with these rules. */
async function roleWith(name: string, rules: Record<string, unknown>) {
	const role = await createRole(`parity-lockout-${name}`, { app: true });
	const { policy } = await hostDb()('directus_access').select('policy').where({ role }).first();
	const pp = await passwordPolicy(rules);
	await directusRequest('PATCH', `/policies/${policy}`, { bo_password_policy: pp });
	return { role, pp };
}

const staticToken = (prefix: string) => `parity-lockout-${prefix}-${Math.random().toString(16).slice(2)}`;

/** Three failures, sixty minutes. */
let role: string;

beforeAll(async () => {
	admin = await adminToken('backoffice');
	({ role } = await roleWith('3-60', { lockout_attempts: 3, lockout_minutes: 60 }));
}, 120_000);

afterAll(async () => {
	await cleanupFixtures();
	for (const id of policies)
		await appRequest('backoffice', 'DELETE', `/backoffice/password-policies/${id}`).catch(() => undefined);
	await closeHostDb();
	await closeRedis();
}, 120_000);

describe('rule: 3 failures, 60 minutes', () => {
	it('#2 the third failure locks at Backoffice only, with the wrong-password answer (D-222, D-222.1, FR-012)', async () => {
		const user = await createUser('lockout-basic', { role });
		const other = await createUser('lockout-other', { role });

		await fail(user, 2);
		expect(await lockedUntil(user)).toBeNull();
		// One counter in Redis for every replica, alive for the lock duration from the first failure (FR-010, FR-018).
		expect(await counter(user)).toBe('2');
		const ttl = await redis().ttl(`bo-lockout:${user.id}`);
		expect(ttl).toBeGreaterThan(59 * 60 - 30);
		expect(ttl).toBeLessThanOrEqual(60 * 60);

		await fail(user, 1);
		const until = (await lockedUntil(user))!;
		expect(Math.abs(until - (Date.now() + 60 * MINUTE))).toBeLessThan(MINUTE);
		expect(await counter(user)).toBeNull();
		expect(await userStatus(user)).toBe('active');

		// The right password of the locked user against a wrong password of another user: same bytes, same headers.
		const locked = await login('backoffice', user);
		const wrong = await login('backoffice', other, { password: 'wrong' });
		const { date: _a, ...lockedHeaders } = locked.headers;
		const { date: _b, ...wrongHeaders } = wrong.headers;
		expect(locked.status).toBe(401);
		expect(code(locked)).toBe('INVALID_CREDENTIALS');
		expect(locked.text).toBe(wrong.text);
		expect(lockedHeaders).toEqual(wrongHeaders);

		// Directus does not know the lock, and its login does not end it.
		expect((await login('directus', user)).status).toBe(200);
		expect((await login('backoffice', user)).status).toBe(401);

		const mutation = (u: User, password: string) =>
			`mutation { auth_login(email: "${u.email}", password: "${password}") { access_token } }`;

		const gqlLocked = await gql('backoffice', 'system', mutation(user, PASSWORD));
		const gqlWrong = await gql('backoffice', 'system', mutation(other, 'wrong'));
		expect(gqlLocked.status).toBe(gqlWrong.status);
		expect(gqlLocked.json).toEqual(gqlWrong.json);
		expect((gqlLocked.json as any).errors[0].extensions.code).toBe('INVALID_CREDENTIALS');

		const gqlDirectus = await gql('directus', 'system', mutation(user, PASSWORD));
		expect(data(gqlDirectus).auth_login.access_token).toEqual(expect.any(String));
	}, 120_000);

	it('#3 a lock whose end has passed lets the user in and is cleared', async () => {
		const user = await createUser('lockout-expired', { role });
		await fail(user, 3);
		expect(await lockedUntil(user)).not.toBeNull();

		await updateUser(user.id, { bo_locked_until: new Date(Date.now() - MINUTE).toISOString() });
		expect((await login('backoffice', user)).status).toBe(200);
		expect(await lockedUntil(user)).toBeNull();
	}, 60_000);

	it('#4 unlock: admin only, Directus 404; status and the DR counter stay as they are (D-222.2, FR-021)', async () => {
		const user = await createUser('lockout-unlock', { role });
		const token = staticToken('member');
		await createUser('lockout-member', { role, token });
		await fail(user, 3);

		const path = `/backoffice/users/${user.id}/unlock`;
		const directus = await call('directus', 'POST', path, { token: await adminToken('directus') });
		expect(directus.status).toBe(404);
		expect(code(directus)).toBe('ROUTE_NOT_FOUND');

		expect((await unlock(user, '')).status).toBe(401);
		expect((await unlock(user, token)).status).toBe(403);
		expect((await unlock({ ...user, id: NO_ID })).status).toBe(403);
		expect((await unlock({ ...user, id: 'x' })).status).toBe(403);
		expect(await lockedUntil(user)).not.toBeNull();

		const before = { status: await userStatus(user), attempts: await attempts(user) };
		expect(before).toEqual({ status: 'active', attempts: '3' });

		const res = await unlock(user);
		expect(res.status).toBe(204);
		expect(res.text).toBe('');
		expect({ status: await userStatus(user), attempts: await attempts(user) }).toEqual(before);
		expect(await lockedUntil(user)).toBeNull();
		expect((await login('backoffice', user)).status).toBe(200);
	}, 60_000);

	it('#6 attempts during the lock neither move its end nor reach the DR counter', async () => {
		const user = await createUser('lockout-during', { role });
		await fail(user, 3);
		const before = { until: await lockedUntil(user), attempts: await attempts(user) };

		await fail(user, 4);
		expect((await login('backoffice', user)).status).toBe(401);

		expect({ until: await lockedUntil(user), attempts: await attempts(user) }).toEqual(before);
		expect(await counter(user)).toBeNull();
	}, 60_000);

	it('#9 sessions and tokens from before the lock keep working at both apps', async () => {
		const token = staticToken('sessions');
		const user = await createUser('lockout-sessions', { role, token });
		const sessions = {} as Record<App, { access_token: string; refresh_token: string }>;
		for (const app of APPS) sessions[app] = data(await login(app, user));

		const named = await call('backoffice', 'POST', '/backoffice/users/me/tokens', {
			token,
			body: { name: 'lockout', expires: null },
		});

		await fail(user, 3);
		expect(await lockedUntil(user)).not.toBeNull();

		for (const app of APPS) {
			expect((await call(app, 'GET', '/users/me', { token: sessions[app].access_token })).status).toBe(200);
			expect((await call(app, 'GET', '/users/me', { token })).status).toBe(200);

			const refreshed = await capture(
				base[app],
				post('/auth/refresh', { refresh_token: sessions[app].refresh_token, mode: 'json' }),
			);

			expect(refreshed.status, refreshed.text).toBe(200);
		}

		expect((await call('backoffice', 'GET', '/users/me', { token: data(named).token })).status).toBe(200);
	}, 60_000);

	it('#10 a wrong OTP counts, a missing OTP does not', async () => {
		const secret = 'JBSWY3DPEHPK3PXP';
		const user = await createUser('lockout-otp', { role, tfa_secret: secret });

		for (let i = 0; i < 3; i++) expect(code(await login('backoffice', user))).toBe('INVALID_OTP');
		expect(await counter(user)).toBeNull();
		expect(await lockedUntil(user)).toBeNull();

		for (let i = 0; i < 3; i++) expect(code(await login('backoffice', user, { otp: '000000' }))).toBe('INVALID_OTP');
		expect(await lockedUntil(user)).not.toBeNull();

		const res = await login('backoffice', user, { otp: await totp(secret) });
		expect(res.status).toBe(401);
		expect(code(res)).toBe('INVALID_CREDENTIALS');
	}, 60_000);

	it('#11 a new password ends the lock', async () => {
		const user = await createUser('lockout-password', { role });
		const password = 'Parity-new-password-2';
		await fail(user, 3);

		await appRequest('backoffice', 'PATCH', `/users/${user.id}`, { password });
		expect(await lockedUntil(user)).toBeNull();
		expect((await login('backoffice', { ...user, password })).status).toBe(200);
	}, 60_000);

	it('#14 locking and unlocking write no activity and no revision', async () => {
		const user = await createUser('lockout-activity', { role });

		const effects = await captureDbEffects(user.id, async () => {
			await fail(user, 3);
			expect((await unlock(user)).status).toBe(204);
		});

		expect(effects.activity).toEqual([]);
		expect(effects.revisions).toEqual([]);
	}, 60_000);
});

describe('next to auth_login_attempts (FR-013, FR-014)', () => {
	it('#7 the lock comes first and does not suspend; without a rule both apps suspend at the same attempt', async () => {
		const restore = await setSettings({ auth_login_attempts: 5 });

		try {
			const user = await createUser('lockout-attempts', { role });
			await fail(user, 3);
			expect(await lockedUntil(user)).not.toBeNull();
			expect(await userStatus(user)).toBe('active');

			for (const app of APPS) {
				const free = await createUser(`lockout-free-${app}`);
				await fail(free, 5, app);
				expect(await userStatus(free), app).toBe('active');
				await fail(free, 1, app);
				expect(await userStatus(free), app).toBe('suspended');
				expect(await lockedUntil(free), app).toBeNull();
			}
		} finally {
			await restore();
		}
	}, 120_000);

	it('#8 lockout attempts equal to, and above, auth_login_attempts', async () => {
		const restore = await setSettings({ auth_login_attempts: 3 });

		try {
			const equal = await createUser('lockout-equal', { role });
			await fail(equal, 3);
			expect(await lockedUntil(equal)).not.toBeNull();
			expect(await userStatus(equal)).toBe('active');

			// The lock is over and the DR counter still stands at 3: the next failure suspends.
			expect((await unlock(equal)).status).toBe(204);
			await fail(equal, 1);
			expect(await userStatus(equal)).toBe('suspended');

			const above = await createUser('lockout-above', {
				role: (await roleWith('5-60', { lockout_attempts: 5, lockout_minutes: 60 })).role,
			});

			await fail(above, 4);
			expect(await userStatus(above)).toBe('suspended');
			expect(await lockedUntil(above)).toBeNull();
		} finally {
			await restore();
		}
	}, 120_000);
});

describe('effective rule (FR-001, FR-004, FR-006)', () => {
	it('#12 the system default always joins: fewest attempts, longest lock; removing the rules keeps a lock', async () => {
		const restore = await setSettings({
			bo_password_policy: await passwordPolicy({ lockout_attempts: 3, lockout_minutes: 60 }),
		});

		try {
			// The access policy picks a password policy without a lockout rule: the default still applies.
			const none = await roleWith('none', { min_length: 8 });
			const byDefault = await createUser('lockout-default', { role: none.role });
			await fail(byDefault, 2);
			expect(await lockedUntil(byDefault)).toBeNull();
			await fail(byDefault, 1);
			expect(await lockedUntil(byDefault)).not.toBeNull();

			const strict = await roleWith('2-10', { lockout_attempts: 2, lockout_minutes: 10 });
			const merged = await createUser('lockout-merged', { role: strict.role });
			await fail(merged, 2);
			const until = (await lockedUntil(merged))!;
			expect(Math.abs(until - (Date.now() + 60 * MINUTE))).toBeLessThan(MINUTE);

			await directusRequest('PATCH', '/settings', { bo_password_policy: null });
			await appRequest('backoffice', 'PATCH', `/backoffice/password-policies/${strict.pp}`, {
				lockout_attempts: null,
				lockout_minutes: null,
			});

			expect((await login('backoffice', merged)).status).toBe(401);
			expect(await lockedUntil(merged)).toBe(until);
		} finally {
			await restore();
		}
	}, 120_000);
});

describe('the bo_locked_until field', () => {
	it('#15 its field row reads alike at both apps: a hidden, read-only timestamp with two labels', async () => {
		const result = await parity(
			{
				method: 'GET',
				path: '/fields/directus_users/bo_locked_until',
				headers: { authorization: `Bearer ${await adminToken('directus')}` },
			},
			{ sequential: true },
		);

		assertParity(result);
		expect(result.directus.status, result.directus.text).toBe(200);

		const { meta } = data(result.directus);
		expect(Boolean(meta.hidden)).toBe(true);
		expect(Boolean(meta.readonly)).toBe(true);
		// The flag DR gives a timestamp field on SQLite: the lock end reads as an ISO date with a zone on every vendor.
		expect(meta.special).toEqual(['cast-timestamp']);
		expect(data(result.directus).type).toBe('timestamp');
		expect(meta.translations.map((t: { language: string }) => t.language).sort()).toEqual(['en-US', 'vi-VN']);
	});

	it('#16 PATCH /users/:id with bo_locked_until: Backoffice 400, Directus 200 (D-222.4)', async () => {
		const user = await createUser('lockout-patch');
		const body = { bo_locked_until: new Date(Date.now() + 60 * MINUTE).toISOString() };

		const backoffice = await call('backoffice', 'PATCH', `/users/${user.id}`, { token: admin, body });
		expect(backoffice.status).toBe(400);
		expect(code(backoffice)).toBe('INVALID_PAYLOAD');
		expect(await lockedUntil(user)).toBeNull();

		const directus = await call('directus', 'PATCH', `/users/${user.id}`, {
			token: await adminToken('directus'),
			body,
		});

		expect(directus.status, directus.text).toBe(200);

		// A lock end ahead locks at Backoffice whatever wrote it, and whether or not a rule is in effect.
		expect((await login('backoffice', user)).status).toBe(401);
		expect((await login('directus', user)).status).toBe(200);
	}, 60_000);
});

// Like stall.test.ts: timings only mean something on CI, in the full Postgres suite.
describe.runIf(parseSuite() === 'full' && vendor === 'postgres')('timing (SC-003)', () => {
	const RUNS = 50;
	const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

	async function timed(run: () => Promise<Captured>): Promise<number> {
		const start = performance.now();
		expect((await run()).status).toBe(401);
		return performance.now() - start;
	}

	it('#13 a locked user with the right password answers in the time of a wrong password', async () => {
		// Many failures in a row: no suspension, and no rule in effect for these two users.
		const restore = await setSettings({ auth_login_attempts: null });

		try {
			const locked = await createUser('lockout-timing-locked');
			const other = await createUser('lockout-timing-wrong');
			await updateUser(locked.id, { bo_locked_until: new Date(Date.now() + 24 * 60 * MINUTE).toISOString() });

			const times = { locked: [] as number[], wrong: [] as number[] };

			for (let i = 0; i < RUNS; i++) {
				times.locked.push(await timed(() => login('backoffice', locked)));
				times.wrong.push(await timed(() => login('backoffice', other, { password: 'wrong' })));
			}

			expect(Math.abs(median(times.locked) - median(times.wrong))).toBeLessThan(50);
		} finally {
			await restore();
		}
	}, 240_000);
});
