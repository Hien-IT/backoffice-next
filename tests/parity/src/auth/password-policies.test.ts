// Spec 035 (T019, T024, T029, T032, T034, contracts/tests.md): password policies. The policies and the effective rules
// live under /backoffice/ at Backoffice only (D-218, Directus 404); the two assignment columns are plain fields both
// apps read and write alike. A password that breaks a password policy is refused by Backoffice and taken by Directus
// (D-218.1), so those calls go to each app on its own; without a password policy both apps answer alike. The history
// is written by Backoffice only; a password set in the Directus app is recorded on the next Backoffice status read.
// SQLite: the test process cannot write the database file on Linux CI, so the cases that move a date run on the server
// vendors only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, appRequest, directusRequest } from '../directus-api.js';
import { multipart } from '../files/helpers.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { gqlRequest } from '../graphql/helpers.js';
import { assertParity, capture, type Captured, parity, type ParityRequest } from '../parity.js';
import { closeHostDb, hostDb } from './db-effects.js';
import jwt from 'jsonwebtoken';
import { type App, cleanupFixtures, createRole, createUser, setSettings, urls, type User } from './fixtures.js';
import { sharedSecret, signResetToken } from './tokens.js';

const base = urls();
const [vendor] = getDbsToTest();
const writable = vendor !== 'sqlite3';
const HISTORY = 'backoffice_password_history';
const STATUS = '/backoffice/users/me/password';
const WEAK = 'short';
const GOOD = 'Parity-strong-12';

interface CallOptions {
	token?: string;
	body?: unknown;
	headers?: Record<string, string>;
}

const call = (app: App, method: string, path: string, options: CallOptions = {}): Promise<Captured> =>
	capture(base[app], {
		method,
		path,
		headers: { ...(options.token ? { authorization: `Bearer ${options.token}` } : {}), ...(options.headers ?? {}) },
		...(options.body !== undefined ? { body: options.body as NonNullable<ParityRequest['body']> } : {}),
	});

const data = (res: Captured) => (res.json as { data: any }).data;
const errors = (res: Captured) =>
	((res.json as { errors?: { extensions: any }[] }).errors ?? []).map((e) => e.extensions);
const types = (res: Captured) => errors(res).map((e) => e.type ?? e.code);

async function same(req: ParityRequest, status: number) {
	const result = await parity(req, { sequential: true });
	assertParity(result);
	expect(result.directus.status, result.directus.text).toBe(status);
	return result;
}

const historyOf = async (user: string) =>
	(await hostDb()(HISTORY).select('password').where({ user }).orderBy('id')).map((r) => r.password as string);

/** Move the history of a user `days` days into the past (server vendors only). */
async function age(user: string, days: number) {
	const past = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
	await hostDb()(HISTORY).update({ date_created: past }).where({ user });
}

const policies: string[] = [];

async function passwordPolicy(rules: Record<string, unknown>): Promise<string> {
	const res = await appRequest('backoffice', 'POST', '/backoffice/password-policies', {
		name: `parity-${Math.random().toString(16).slice(2)}`,
		...rules,
	});
	policies.push(res.data.id);
	return res.data.id;
}

let role: string;
let policy: string;
let freeRole: string;

/** A local user of the role whose access policy picks a password policy, with a static token. */
async function member(prefix: string, roleId = role): Promise<User & { token: string }> {
	const token = `parity-pp-${prefix}-${Math.random().toString(16).slice(2)}`;
	return { ...(await createUser(`pp-${prefix}`, { role: roleId, token, password: 'Parity-initial-1' })), token };
}

beforeAll(async () => {
	role = await createRole('parity-password-policies', { app: true });
	policy = (await hostDb()('directus_access').select('policy').where({ role }).first()).policy;
	freeRole = await createRole('parity-password-policies-free', { app: true });

	const pp = await passwordPolicy({ min_length: 12, require_number: true, history_count: 3 });
	await directusRequest('PATCH', `/policies/${policy}`, { bo_password_policy: pp });
}, 60_000);

afterAll(async () => {
	await cleanupFixtures();
	for (const id of policies)
		await appRequest('backoffice', 'DELETE', `/backoffice/password-policies/${id}`).catch(() => undefined);
	await closeHostDb();
}, 60_000);

describe('routes (D-218)', () => {
	it.each([
		['GET', '/backoffice/password-policies'],
		['POST', '/backoffice/password-policies'],
		['GET', '/backoffice/users/00000000-0000-4000-8000-000000000000/password-rules'],
	])('%s %s: Directus 404 ROUTE_NOT_FOUND', async (method, path) => {
		const res = await call('directus', method, path, { token: await adminToken('directus'), body: {} });
		expect(res.status).toBe(404);
		expect(types(res)).toEqual(['ROUTE_NOT_FOUND']);
	});

	// Spec 038 (contracts/tests.md #17): the two lockout rules are columns of the policy, given together or not at all.
	it('lockout_attempts and lockout_minutes: stored, read, changed; one without the other 400; Directus 404', async () => {
		const token = await adminToken('backoffice');
		const body = { name: `parity-lockout-${Math.random().toString(16).slice(2)}`, lockout_attempts: 3, lockout_minutes: 60 };

		const created = await call('backoffice', 'POST', '/backoffice/password-policies', { token, body });
		expect(created.status, created.text).toBe(200);
		policies.push(data(created).id);
		expect(data(created)).toMatchObject({ lockout_attempts: 3, lockout_minutes: 60 });

		const path = `/backoffice/password-policies/${data(created).id}`;
		expect(data(await call('backoffice', 'GET', path, { token }))).toMatchObject({ lockout_attempts: 3, lockout_minutes: 60 });

		const changed = await call('backoffice', 'PATCH', path, { token, body: { lockout_attempts: 5 } });
		expect(data(changed)).toMatchObject({ lockout_attempts: 5, lockout_minutes: 60 });

		// The stored row has the other rule; taking one away leaves the other alone.
		const half = await call('backoffice', 'PATCH', path, { token, body: { lockout_minutes: null } });
		expect(half.status).toBe(400);
		expect(errors(half)).toEqual([expect.objectContaining({ code: 'FAILED_VALIDATION', field: 'lockout_minutes' })]);

		const alone = await call('backoffice', 'POST', '/backoffice/password-policies', {
			token,
			body: { name: `${body.name}-alone`, lockout_minutes: 10 },
		});

		expect(alone.status).toBe(400);
		expect(errors(alone)).toEqual([expect.objectContaining({ code: 'FAILED_VALIDATION', field: 'lockout_attempts' })]);

		for (const [method, target, payload] of [
			['POST', '/backoffice/password-policies', body],
			['GET', path, undefined],
			['PATCH', path, { lockout_attempts: 5 }],
		] as const) {
			const res = await call('directus', method, target, { token: await adminToken('directus'), body: payload });
			expect(res.status).toBe(404);
			expect(types(res)).toEqual(['ROUTE_NOT_FOUND']);
		}
	});

	it('the two tables are hidden system collections at Backoffice: /items 403', async () => {
		const token = await adminToken('backoffice');
		for (const table of ['backoffice_password_policies', HISTORY]) {
			expect((await call('backoffice', 'GET', `/items/${table}`, { token })).status).toBe(403);
		}
	});
});

describe('assignment fields (D-218.3, FR-049)', () => {
	it('the two bo_password_policy fields read and write alike at both apps', async () => {
		const token = await adminToken('directus');
		const auth = { authorization: `Bearer ${token}` };

		for (const collection of ['directus_settings', 'directus_policies']) {
			const field = await same({ method: 'GET', path: `/fields/${collection}/bo_password_policy`, headers: auth }, 200);
			expect(data(field.directus).meta).toEqual(expect.objectContaining({ interface: 'input' }));
		}

		await same(
			{
				method: 'PATCH',
				path: `/policies/${policy}?fields=id`,
				headers: auth,
				body: { bo_password_policy: policies[0] },
			},
			200,
		);

		const restore = await setSettings({ bo_password_policy: null });
		try {
			await same(
				{
					method: 'PATCH',
					path: '/settings?fields=bo_password_policy',
					headers: auth,
					body: { bo_password_policy: null },
				},
				200,
			);
		} finally {
			await restore();
		}
	});

	it('a user that may update directus_policies but is not an admin sets the assignment at both apps (FR-009)', async () => {
		const editorRole = await createRole('parity-pp-policy-editor', { app: true });
		const editorPolicy = (await hostDb()('directus_access').select('policy').where({ role: editorRole }).first())
			.policy;
		await directusRequest('POST', '/permissions', {
			policy: editorPolicy,
			collection: 'directus_policies',
			action: 'update',
			permissions: {},
			fields: ['bo_password_policy'],
		});
		const editor = await member('policy-editor', editorRole);

		for (const app of ['directus', 'backoffice'] as const) {
			const res = await call(app, 'PATCH', `/policies/${policy}`, {
				token: editor.token,
				body: { bo_password_policy: policies[0] },
			});
			expect([200, 204], `${app}: ${res.text}`).toContain(res.status);
		}
	});
});

describe('setting a password (D-218.1, FR-017..FR-019)', () => {
	it('no password policy for the user: both apps take a weak password alike', async () => {
		const user = await member('free', freeRole);
		await same(
			{
				method: 'PATCH',
				path: `/users/${user.id}?fields=id`,
				headers: { authorization: `Bearer ${await adminToken('directus')}` },
				body: { password: WEAK },
			},
			200,
		);
	});

	it('the settings regex: Directus 400, Backoffice does not check it (D-219.1)', async () => {
		const user = await member('regex', freeRole);
		const restore = await setSettings({ auth_password_policy: '/^.{40,}$/' });
		try {
			const directus = await call('directus', 'PATCH', `/users/${user.id}?fields=id`, {
				token: await adminToken('directus'),
				body: { password: WEAK },
			});
			expect(directus.status, directus.text).toBe(400);
			expect(types(directus)).toEqual(['regex']);

			const backoffice = await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
				token: await adminToken('backoffice'),
				body: { password: WEAK },
			});
			expect(backoffice.status, backoffice.text).toBe(200);
		} finally {
			await restore();
		}
	});

	it('a weak password: Backoffice 400 with one error per rule and nothing written; Directus takes it', async () => {
		const user = await member('weak');
		const before = await historyOf(user.id);

		const backoffice = await call('backoffice', 'PATCH', `/users/${user.id}`, {
			token: await adminToken('backoffice'),
			body: { password: WEAK },
		});
		expect(backoffice.status, backoffice.text).toBe(400);
		expect(types(backoffice)).toEqual(['password_min_length', 'password_number']);
		expect(errors(backoffice)[0]).toEqual({
			code: 'FAILED_VALIDATION',
			field: 'password',
			path: [],
			type: 'password_min_length',
			valid: 12,
		});
		expect(backoffice.text).not.toContain(WEAK);
		expect(await historyOf(user.id)).toEqual(before);

		const directus = await call('directus', 'PATCH', `/users/${user.id}`, {
			token: await adminToken('directus'),
			body: { password: WEAK },
		});
		expect(directus.status, directus.text).toBe(200);
	});

	it('a good password: both apps take it; Backoffice records the replaced and the new hash', async () => {
		const user = await member('good');

		for (const app of ['directus', 'backoffice'] as const) {
			const res = await call(app, 'PATCH', `/users/${user.id}?fields=id`, {
				token: await adminToken(app),
				body: { password: `${GOOD}${app}` },
			});
			expect(res.status, `${app}: ${res.text}`).toBe(200);
		}

		expect(await historyOf(user.id)).toHaveLength(2);
	});

	it('the other paths: batch PATCH /users, import into directus_users and GraphQL are refused by Backoffice', async () => {
		const user = await member('paths');
		const token = await adminToken('backoffice');

		const batch = await call('backoffice', 'PATCH', '/users', {
			token,
			body: { keys: [user.id], data: { password: WEAK } },
		});
		expect(types(batch)).toEqual(['password_min_length', 'password_number']);

		const { body, headers } = multipart([
			{
				name: 'file',
				data: Buffer.from(`id,password\n${user.id},${WEAK}\n`),
				filename: 'users.csv',
				contentType: 'text/csv',
			},
		]);
		const imported = await call('backoffice', 'POST', '/utils/import/directus_users', { token, headers, body });
		expect(imported.status, imported.text).toBe(400);

		const gql = await capture(
			base.backoffice,
			gqlRequest('system', `mutation { update_users_item(id: "${user.id}", data: { password: "${WEAK}" }) { id } }`, {
				token,
			}),
		);
		expect((gql.json as any).errors?.[0]?.extensions?.code, gql.text).toBe('FAILED_VALIDATION');

		const directus = await call('directus', 'PATCH', '/users', {
			token: await adminToken('directus'),
			body: { keys: [user.id], data: { password: WEAK } },
		});
		expect(directus.status, directus.text).toBe(200);
	});

	it('reset by token and invite accept: Backoffice refuses a weak password per rule (FR-017)', async () => {
		const reset = await member('reset');
		const hash = (await hostDb()('directus_users').select('password').where({ id: reset.id }).first()).password;
		const resetRes = await call('backoffice', 'POST', '/auth/password/reset', {
			body: { token: signResetToken(reset.email, hash), password: WEAK },
		});
		expect(types(resetRes), resetRes.text).toEqual(['password_min_length', 'password_number']);

		const invited = await createUser('pp-invite', { role, status: 'invited', password: null });
		const invite = jwt.sign({ email: invited.email, scope: 'invite' }, sharedSecret(), {
			expiresIn: '1d',
			issuer: 'directus',
		});
		const inviteRes = await call('backoffice', 'POST', '/users/invite/accept', {
			body: { token: invite, password: WEAK },
		});
		expect(types(inviteRes), inviteRes.text).toEqual(['password_min_length', 'password_number']);

		const accepted = await call('backoffice', 'POST', '/users/invite/accept', {
			body: { token: invite, password: GOOD },
		});
		expect(accepted.status, accepted.text).toBe(204);
	});

	it('the access policy wins over the system default (FR-013)', async () => {
		const loose = await passwordPolicy({ min_length: 40 });
		const restore = await setSettings({ bo_password_policy: loose });

		try {
			const user = await member('default');
			const res = await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
				token: await adminToken('backoffice'),
				body: { password: GOOD },
			});
			expect(res.status, res.text).toBe(200);

			const free = await member('default-free', freeRole);
			const held = await call('backoffice', 'PATCH', `/users/${free.id}`, {
				token: await adminToken('backoffice'),
				body: { password: GOOD },
			});
			expect(types(held)).toEqual(['password_min_length']);
		} finally {
			await restore();
		}
	});
});

describe('history (FR-023..FR-029)', () => {
	it('the newest passwords within the count are refused, also when an admin sets them; 10 rows at most; under 5 s', async () => {
		const user = await member('history');
		const token = await adminToken('backoffice');
		const set = (password: string) =>
			call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, { token, body: { password } });

		expect(types(await set('Parity-initial-1'))).toEqual(['password_history']);

		for (let i = 0; i < 14; i++) expect((await set(`Parity-history-${i}`)).status).toBe(200);

		expect(await historyOf(user.id)).toHaveLength(10);
		expect(types(await set('Parity-history-12'))).toEqual(['password_history']);
		expect((await set('Parity-history-10')).status).toBe(200);

		// SC-010: one change with a full history.
		const started = Date.now();
		expect((await set('Parity-history-final-1')).status).toBe(200);
		expect(Date.now() - started).toBeLessThan(5000);
	}, 120_000);

	it('the hash column is not in an admin export of the history table (FR-026)', async () => {
		const user = await member('export');
		await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
			token: await adminToken('backoffice'),
			body: { password: GOOD },
		});

		const exported = await call('backoffice', 'POST', `/utils/export/${HISTORY}`, {
			token: await adminToken('backoffice'),
			body: { query: { fields: ['*'], limit: -1 }, format: 'json' },
		});
		expect([200, 204], exported.text).toContain(exported.status);
		expect(exported.text).not.toContain('$argon2');
	});

	it('deleting a password policy nulls its assignment (FR-010)', async () => {
		const id = await passwordPolicy({ min_length: 8 });
		const extraRole = await createRole('parity-pp-delete', { app: true });
		const extraPolicy = (await hostDb()('directus_access').select('policy').where({ role: extraRole }).first()).policy;
		await directusRequest('PATCH', `/policies/${extraPolicy}`, { bo_password_policy: id });

		await appRequest('backoffice', 'DELETE', `/backoffice/password-policies/${id}`);

		const row = await hostDb()('directus_policies').select('bo_password_policy').where({ id: extraPolicy }).first();
		expect(row.bo_password_policy).toBeNull();
	});
});

describe('expiry and min age (FR-030..FR-038, FR-057)', () => {
	let expiring: string;
	let expiringRole: string;

	beforeAll(async () => {
		expiring = await passwordPolicy({ expiry_days: 30, min_age_days: 1, min_length: 8 });
		expiringRole = await createRole('parity-pp-expiry', { app: true });
		const p = (await hostDb()('directus_access').select('policy').where({ role: expiringRole }).first()).policy;
		await directusRequest('PATCH', `/policies/${p}`, { bo_password_policy: expiring });
		await directusRequest('POST', '/permissions', {
			policy: p,
			collection: 'directus_users',
			action: 'update',
			permissions: { id: { _eq: '$CURRENT_USER' } },
			fields: ['password'],
		});
	}, 60_000);

	it('the first status read records the password: not expired', async () => {
		const user = await member('first', expiringRole);
		const res = await call('backoffice', 'GET', STATUS, { token: user.token });
		expect(data(res)).toEqual({ change_required: false, expired: false });
		expect(await historyOf(user.id)).toHaveLength(1);
	});

	it.skipIf(!writable)('older than Expiry Days: expired; the API keeps answering; the change resets it', async () => {
		const user = await member('expired', expiringRole);
		await call('backoffice', 'GET', STATUS, { token: user.token });
		await age(user.id, 31);

		expect(data(await call('backoffice', 'GET', STATUS, { token: user.token }))).toEqual({
			change_required: true,
			expired: true,
		});

		for (const app of ['directus', 'backoffice'] as const) {
			expect((await call(app, 'GET', '/users/me?fields=id', { token: user.token })).status, app).toBe(200);
		}

		const changed = await call('backoffice', 'POST', STATUS, {
			token: user.token,
			body: { password: 'Parity-renewed-1' },
		});
		expect(changed.status, changed.text).toBe(204);
		expect(data(await call('backoffice', 'GET', STATUS, { token: user.token })).expired).toBe(false);
	});

	it.skipIf(!writable)(
		'a password set in the Directus app is recorded on the next status read and restarts the clock (FR-037)',
		async () => {
			const user = await member('outside', expiringRole);
			await call('backoffice', 'GET', STATUS, { token: user.token });
			await age(user.id, 31);

			await directusRequest('PATCH', `/users/${user.id}`, { password: WEAK });

			expect(data(await call('backoffice', 'GET', STATUS, { token: user.token }))).toEqual({
				change_required: false,
				expired: false,
			});
			expect(await historyOf(user.id)).toHaveLength(2);
		},
	);

	it('right after an admin set it the user cannot change it; an admin can (FR-057, FR-058)', async () => {
		const user = await member('min-age', expiringRole);
		await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
			token: await adminToken('backoffice'),
			body: { password: 'Parity-admin-set-1' },
		});

		const held = await call('backoffice', 'PATCH', '/users/me', {
			token: user.token,
			body: { password: 'Parity-self-set-1' },
		});
		expect(types(held)).toEqual(['password_min_age']);

		const byAdmin = await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
			token: await adminToken('backoffice'),
			body: { password: 'Parity-admin-set-2' },
		});
		expect(byAdmin.status, byAdmin.text).toBe(200);

		// Directus has no such rule (D-218.1).
		const directus = await call('directus', 'PATCH', '/users/me', {
			token: user.token,
			body: { password: 'Parity-self-set-2' },
		});
		expect(directus.status, directus.text).toBe(200);
	});

	it.skipIf(!writable)('once old enough the user can change it, then not again at once', async () => {
		const user = await member('min-age-old', expiringRole);
		await call('backoffice', 'PATCH', `/users/${user.id}?fields=id`, {
			token: await adminToken('backoffice'),
			body: { password: 'Parity-admin-set-3' },
		});
		await age(user.id, 2);

		expect(
			(await call('backoffice', 'PATCH', '/users/me', { token: user.token, body: { password: 'Parity-self-set-3' } }))
				.status,
		).toBe(200);
		expect(
			types(
				await call('backoffice', 'PATCH', '/users/me', { token: user.token, body: { password: 'Parity-self-set-4' } }),
			),
		).toEqual(['password_min_age']);
	});

	it('a user that is not local: no rules, never expired', async () => {
		const user = await member('ldap', expiringRole);
		await directusRequest('PATCH', `/users/${user.id}`, {
			provider: 'parity-ldap',
			external_identifier: `ext-${user.id}`,
		});

		const rules = await call('backoffice', 'GET', `/backoffice/users/${user.id}/password-rules`, {
			token: await adminToken('backoffice'),
		});
		expect(data(rules)).toEqual({ rules: null });
	});
});
