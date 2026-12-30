// Spec 037 (T012, T019, T023, T028, T033, contracts/tests.md): named API tokens. The seven routes under
// /backoffice/users/me/tokens and /backoffice/users/:pk/tokens live at Backoffice only (D-221, Directus 404) and a named
// token is an access token at Backoffice only (D-221.1, Directus 401), so most cases call each app on its own; what
// stays the same at both (static tokens, the double-token rule) is compared with parity(). Token rows are read from the
// host DB.
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, directusRequest } from '../directus-api.js';
import { storedUuid } from '../get-dbs-to-test.js';
import { assertParity, capture, type Captured, parity } from '../parity.js';
import { closeHostDb, hostDb } from './db-effects.js';
import { type App, cleanupFixtures, createRole, createUser, uniqueEmail, urls, type User } from './fixtures.js';

const ME = '/backoffice/users/me/tokens';
const of = (user: string) => `/backoffice/users/${user}/tokens`;
const COLLECTION = `parity_tokens_${Date.now().toString(36)}`;
const NO_ID = '00000000-0000-4000-8000-000000000000';
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const base = urls();

interface Token {
	id: string;
	name: string;
	hint: string;
	expires: string | null;
	date_created: string;
	last_used: string | null;
	token?: string;
}

interface CallOptions {
	token?: string;
	query?: string;
	body?: Record<string, unknown>;
}

const call = (app: App, method: string, path: string, options: CallOptions = {}): Promise<Captured> =>
	capture(base[app], {
		method,
		path: options.query ? `${path}${path.includes('?') ? '&' : '?'}access_token=${options.query}` : path,
		headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
		...(options.body !== undefined ? { body: options.body } : {}),
	});

const data = (res: Captured) => (res.json as { data: any }).data;
const code = (res: Captured) =>
	(res.json as { errors?: { extensions: { code: string } }[] }).errors?.[0]?.extensions.code;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

let role: string;
let adminRole: string;
let sequence = 0;

/** A local user with app access only (or admin access) and a static token. */
async function appUser(prefix: string, options: { admin?: boolean; role?: string; provider?: string } = {}) {
	const token = `parity-tokens-${prefix}-${++sequence}-${Math.random().toString(16).slice(2)}`;
	const user = await createUser(`tokens-${prefix}`, {
		role: options.role ?? (options.admin ? adminRole : role),
		token,
		...(options.provider ? { provider: options.provider } : {}),
	});
	return { ...user, token } as User & { token: string };
}

/** Creates a named token at Backoffice with the caller's token and returns it with its value. */
async function create(auth: string, body: Record<string, unknown> = {}, path = ME): Promise<Token & { token: string }> {
	const res = await call('backoffice', 'POST', path, {
		token: auth,
		body: { name: 'Nightly backup', expires: inDays(30), ...body },
	});
	expect(res.status, res.text).toBe(200);
	const created = data(res);
	return { ...created, id: storedUuid(created.id) };
}

async function list(auth: string, path = ME): Promise<Token[]> {
	const res = await call('backoffice', 'GET', path, { token: auth });
	expect(res.status, res.text).toBe(200);
	return data(res);
}

const me = (app: App, options: CallOptions) => call(app, 'GET', '/users/me?fields=id', options);
const rowsOf = (user: string) => hostDb()('backoffice_tokens').select('*').where({ user });

beforeAll(async () => {
	role = await createRole('parity-tokens', { app: true });
	adminRole = await createRole('parity-tokens-admin', { admin: true, app: true });
	await directusRequest('POST', '/collections', {
		collection: COLLECTION,
		schema: {},
		meta: { hidden: true },
		fields: [
			{
				field: 'id',
				type: 'integer',
				meta: { hidden: true },
				schema: { is_primary_key: true, has_auto_increment: true },
			},
			{ field: 'title', type: 'string' },
		],
	});
	await directusRequest('POST', `/items/${COLLECTION}`, [{ title: 'one' }, { title: 'two' }]);
}, 60_000);

afterAll(async () => {
	await cleanupFixtures();
	await directusRequest('DELETE', `/collections/${COLLECTION}`);
	await closeHostDb();
}, 60_000);

describe('routes and the named token at Directus (D-221, D-221.1)', () => {
	it.each([
		['GET', ME],
		['POST', ME],
		['PATCH', `${ME}/${NO_ID}`],
		['DELETE', `${ME}/${NO_ID}`],
		['GET', of(NO_ID)],
		['POST', of(NO_ID)],
		['DELETE', `${of(NO_ID)}/${NO_ID}`],
	])('#1 %s %s: Directus 404 ROUTE_NOT_FOUND', async (method, path) => {
		const res = await call('directus', method, path, { token: await adminToken('directus'), body: { name: 'x' } });
		expect(res.status).toBe(404);
		expect(code(res)).toBe('ROUTE_NOT_FOUND');
	});

	it('#2 #3 created with a static token; header and query: Backoffice the user, Directus 401', async () => {
		const user = await appUser('use');
		const created = await create(user.token);

		expect(created.token).toMatch(/^bo_[A-Za-z0-9_-]{43}$/);
		expect(created.hint).toBe(created.token.slice(-4));

		for (const options of [{ token: created.token }, { query: created.token }]) {
			const backoffice = await me('backoffice', options);
			expect(backoffice.status, backoffice.text).toBe(200);
			expect(data(backoffice).id).toBe(user.id);

			const directus = await me('directus', options);
			expect(directus.status).toBe(401);
			expect(code(directus)).toBe('INVALID_CREDENTIALS');
		}
	});

	it('#4 GraphQL system users_me and an items query: Backoffice 200, Directus 401', async () => {
		const admin = await appUser('graphql', { admin: true });
		const created = await create(admin.token);

		const system = { query: '{ users_me { id } }' };
		const items = { query: `{ ${COLLECTION} { title } }` };

		for (const [path, body] of [
			['/graphql/system', system],
			['/graphql', items],
		] as const) {
			const backoffice = await call('backoffice', 'POST', path, { token: created.token, body });
			expect(backoffice.status, backoffice.text).toBe(200);
			expect((backoffice.json as { errors?: unknown }).errors).toBeUndefined();

			expect((await call('directus', 'POST', path, { token: created.token, body })).status).toBe(401);
		}

		const backoffice = await call('backoffice', 'POST', '/graphql/system', { token: created.token, body: system });
		expect(data(backoffice).users_me.id).toBe(admin.id);
	});
});

describe('static tokens stay as they were (US5)', () => {
	it('#5 /users/me with a static token is the same at both apps, before and after the user has a named token', async () => {
		const user = await appUser('static');
		const request = {
			method: 'GET',
			path: '/users/me?fields=id,email',
			headers: { authorization: `Bearer ${user.token}` },
		};

		assertParity(await parity(request));
		await create(user.token);
		assertParity(await parity(request));
	});

	it('#19 a token in both the header and the query: the same refusal at both apps (existing rule)', async () => {
		const user = await appUser('double');
		const created = await create(user.token);

		assertParity(
			await parity({
				method: 'GET',
				path: `/users/me?access_token=${created.token}`,
				headers: { authorization: `Bearer ${created.token}` },
			}),
		);
	});
});

describe('acting as the user (US1)', () => {
	it('#6 a user without update on directus_users creates a token; it reads items like the static token', async () => {
		const readerRole = await createRole('parity-tokens-reader', { app: true });
		const policy = (await hostDb()('directus_access').select('policy').where({ role: readerRole }).first()).policy;
		await directusRequest('POST', '/permissions', {
			policy,
			collection: COLLECTION,
			action: 'read',
			permissions: { title: { _eq: 'one' } },
			fields: ['title'],
		});
		const reader = await appUser('reader', { role: readerRole });
		const created = await create(reader.token);

		const byStatic = await call('backoffice', 'GET', `/items/${COLLECTION}`, { token: reader.token });
		const byNamed = await call('backoffice', 'GET', `/items/${COLLECTION}`, { token: created.token });

		expect(byStatic.status, byStatic.text).toBe(200);
		expect(data(byNamed)).toEqual(data(byStatic));
		expect(data(byNamed)).toEqual([{ title: 'one' }]);
	});

	it('#16 two reads with the named token answer like the static token (shared response cache keyed by user)', async () => {
		const user = await appUser('cache', { admin: true });
		const created = await create(user.token);
		const read = (token: string) => call('backoffice', 'GET', `/items/${COLLECTION}?sort=id`, { token });

		const expected = data(await read(user.token));
		expect(data(await read(created.token))).toEqual(expected);
		expect(data(await read(created.token))).toEqual(expected);
	});

	it('#18 an LDAP user creates a token and uses it (FR-007)', async () => {
		const user = await appUser('ldap', { provider: 'ldap' });
		const created = await create(user.token);

		expect(data(await me('backoffice', { token: created.token })).id).toBe(user.id);
	});
});

describe('the list, rename, delete (US2)', () => {
	it('#8 no value and no hash in the list; the DB has the sha256 only', async () => {
		const user = await appUser('list');
		const created = await create(user.token);

		const listed = await list(user.token);
		expect(listed.map((t) => t.id)).toEqual([created.id]);
		expect(JSON.stringify(listed)).not.toContain(created.token);
		expect(JSON.stringify(listed)).not.toContain('token_hash');

		const [row] = await rowsOf(user.id);
		expect(row.token_hash).toBe(sha256(created.token));
		expect(Object.values(row).map(String)).not.toContain(created.token);
	});

	it('#12 rename, and delete one of two: the deleted one is 401 like an unknown token, the other works', async () => {
		const user = await appUser('delete');
		const first = await create(user.token, { name: 'first' });
		const second = await create(user.token, { name: 'second' });

		const renamed = await call('backoffice', 'PATCH', `${ME}/${first.id}`, { token: user.token, body: { name: 'CI' } });
		expect(data(renamed)).toMatchObject({ id: first.id, name: 'CI' });
		// MySQL timestamps keep whole seconds (rounded): the stored expiry is within a second of the one sent.
		expect(Math.abs(Date.parse(String(data(renamed).expires)) - Date.parse(String(first.expires)))).toBeLessThan(1000);

		expect((await call('backoffice', 'DELETE', `${ME}/${first.id}`, { token: user.token })).status).toBe(204);

		const deleted = await me('backoffice', { token: first.token });
		const unknown = await me('backoffice', { token: `bo_${'x'.repeat(43)}` });
		expect(deleted.status).toBe(401);
		expect(deleted.json).toEqual(unknown.json);
		expect((await me('backoffice', { token: second.token })).status).toBe(200);
		expect((await me('backoffice', { token: user.token })).status).toBe(200);
	});

	it('#12 the id of another user and an unknown id: the same 403', async () => {
		const user = await appUser('foreign');
		const other = await appUser('foreign-other');
		const foreign = await create(other.token);

		const answers = [];
		for (const id of [foreign.id, NO_ID]) {
			answers.push(await call('backoffice', 'PATCH', `${ME}/${id}`, { token: user.token, body: { name: 'x' } }));
			answers.push(await call('backoffice', 'DELETE', `${ME}/${id}`, { token: user.token }));
		}

		for (const res of answers) {
			expect(res.status).toBe(403);
			expect(res.json).toEqual(answers[0]!.json);
		}

		expect(await rowsOf(other.id)).toHaveLength(1);
	});

	it('#17 last_used: empty after creation, set after a request, not moved by a second one at once', async () => {
		const user = await appUser('last-used');
		const created = await create(user.token);
		expect((await list(user.token))[0]!.last_used).toBeNull();

		await me('backoffice', { token: created.token });

		// The write does not hold the request: wait for it.
		let first: string | null = null;
		for (let i = 0; i < 20 && !first; i++) {
			first = (await list(user.token))[0]!.last_used;
			if (!first) await new Promise((resolve) => setTimeout(resolve, 100));
		}
		expect(first).not.toBeNull();

		await me('backoffice', { token: created.token });
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect((await list(user.token))[0]!.last_used).toBe(first);
	});
});

describe('admin and other users (US3)', () => {
	it('#11 a user with read and update on directus_users: 403 on the :pk routes; an admin lists, creates, deletes', async () => {
		const editorRole = await createRole('parity-tokens-editor', { app: true });
		const policy = (await hostDb()('directus_access').select('policy').where({ role: editorRole }).first()).policy;
		for (const action of ['read', 'update']) {
			await directusRequest('POST', '/permissions', {
				policy,
				collection: 'directus_users',
				action,
				permissions: {},
				fields: ['*'],
			});
		}
		const editor = await appUser('editor', { role: editorRole });
		const target = await appUser('target');
		const admin = await appUser('admin', { admin: true });

		for (const res of [
			await call('backoffice', 'GET', of(target.id), { token: editor.token }),
			await call('backoffice', 'POST', of(target.id), { token: editor.token, body: { name: 'x', expires: null } }),
			await call('backoffice', 'DELETE', `${of(target.id)}/${NO_ID}`, { token: editor.token }),
		]) {
			expect(res.status).toBe(403);
			expect(code(res)).toBe('FORBIDDEN');
		}

		const created = await create(admin.token, { name: 'ci-bot' }, of(target.id));
		expect(data(await me('backoffice', { token: created.token })).id).toBe(target.id);
		// The owner sees it at once (no shared cache, US4 scenario 10).
		expect((await list(target.token)).map((t) => t.id)).toEqual([created.id]);
		expect((await list(admin.token, of(target.id))).map((t) => t.id)).toEqual([created.id]);

		expect((await call('backoffice', 'DELETE', `${of(target.id)}/${created.id}`, { token: admin.token })).status).toBe(
			204,
		);
		expect((await me('backoffice', { token: created.token })).status).toBe(401);
	});
});

describe('safety (US4)', () => {
	it('#7 expired, deleted, of a suspended user: 401 like an unknown token; active again works', async () => {
		const user = await appUser('refused');
		const expired = await create(user.token, { name: 'expired' });
		const live = await create(user.token, { name: 'live' });
		await hostDb()('backoffice_tokens')
			.where({ id: expired.id })
			.update({ expires: new Date(Date.now() - 60_000) });

		const unknown = (await me('backoffice', { token: `bo_${'y'.repeat(43)}` })).json;
		const refused = await me('backoffice', { token: expired.token });
		expect(refused.status).toBe(401);
		expect(refused.json).toEqual(unknown);

		await directusRequest('PATCH', `/users/${user.id}`, { status: 'suspended' });
		const suspended = await me('backoffice', { token: live.token });
		expect(suspended.status).toBe(401);
		expect(suspended.json).toEqual(unknown);

		await directusRequest('PATCH', `/users/${user.id}`, { status: 'active' });
		expect((await me('backoffice', { token: live.token })).status).toBe(200);
	});

	it('#9 no activity and no revision for create, rename, delete', async () => {
		const user = await appUser('activity');
		const count = async () => {
			const activity = await hostDb()('directus_activity')
				.count({ n: '*' })
				.where({ collection: 'backoffice_tokens' })
				.orWhere({ user: user.id })
				.first();
			const revisions = await hostDb()('directus_revisions')
				.count({ n: '*' })
				.where({ collection: 'backoffice_tokens' })
				.first();
			return [Number(activity?.n), Number(revisions?.n)];
		};
		const before = await count();

		const created = await create(user.token);
		await call('backoffice', 'PATCH', `${ME}/${created.id}`, { token: user.token, body: { name: 'x' } });
		await call('backoffice', 'DELETE', `${ME}/${created.id}`, { token: user.token });

		expect(await count()).toEqual(before);
	});

	it('#10 a named token caller lists but cannot write; a static token caller can', async () => {
		const user = await appUser('named-caller');
		const created = await create(user.token);

		expect((await call('backoffice', 'GET', ME, { token: created.token })).status).toBe(200);

		for (const res of [
			await call('backoffice', 'POST', ME, { token: created.token, body: { name: 'more', expires: null } }),
			await call('backoffice', 'PATCH', `${ME}/${created.id}`, { token: created.token, body: { name: 'x' } }),
			await call('backoffice', 'DELETE', `${ME}/${created.id}`, { token: created.token }),
		]) {
			expect(res.status).toBe(403);
			expect(code(res)).toBe('FORBIDDEN');
		}

		expect((await call('backoffice', 'DELETE', `${ME}/${created.id}`, { token: user.token })).status).toBe(204);
	});

	it('#13 the 21st token is a 400', async () => {
		const user = await appUser('limit');
		for (let i = 0; i < 20; i++) await create(user.token, { name: `t${i}`, expires: null });

		const res = await call('backoffice', 'POST', ME, { token: user.token, body: { name: 'one more', expires: null } });
		expect(res.status).toBe(400);
		expect(code(res)).toBe('INVALID_PAYLOAD');
		expect(await rowsOf(user.id)).toHaveLength(20);
	});

	it('#14 deleting a user at Backoffice deletes its tokens', async () => {
		// Created outside the fixtures list: cleanup at Directus must not meet a user Backoffice already deleted.
		const token = `parity-tokens-gone-${Math.random().toString(16).slice(2)}`;
		const { data: gone } = await directusRequest('POST', '/users', {
			email: uniqueEmail('tokens-gone'),
			status: 'active',
			role,
			token,
		});
		const created = await create(token);

		const res = await call('backoffice', 'DELETE', `/users/${gone.id}`, { token: await adminToken('backoffice') });
		expect(res.status, res.text).toBe(204);

		expect(await rowsOf(gone.id)).toEqual([]);
		expect((await me('backoffice', { token: created.token })).status).toBe(401);
	});

	it('#15 backoffice_tokens: 403 on /items, no GraphQL type; public: 401 on the routes', async () => {
		const admin = await adminToken('backoffice');

		const items = await call('backoffice', 'GET', '/items/backoffice_tokens', { token: admin });
		expect(items.status).toBe(403);

		const schema = await call('backoffice', 'POST', '/graphql/system', {
			token: admin,
			body: { query: '{ __schema { types { name } } }' },
		});
		expect(schema.status).toBe(200);
		expect(JSON.stringify(data(schema))).not.toMatch(/backoffice_tokens/);

		const publicCall = await call('backoffice', 'GET', ME);
		expect(publicCall.status).toBe(401);
		expect(code(publicCall)).toBe('INVALID_CREDENTIALS');
	});
});
