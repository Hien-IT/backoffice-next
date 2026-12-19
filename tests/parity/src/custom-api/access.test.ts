// Spec 042 (T035, T037, contracts/tests.md, FR-008, FR-013..FR-019, SC-004): who may call /api/*. Not signed in or a
// share session 401 on every path; no active endpoint 404 (admin too); not admin and no policy of the endpoint's list
// (the policy's IP limit applies) 403; static tokens, named tokens and `access_token` in the query sign in like on every
// route; caller values only ever reach the SQL as bindings.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { appRequest, appUrl } from '../directus-api.js';
import {
	attachPolicy,
	cleanup,
	createPolicy,
	createShare,
	createUser,
	type TestUser,
} from '../permissions/fixtures.js';
import {
	bo,
	cleanupEndpoints,
	createEndpoint,
	createTable,
	dropTable,
	errorOf,
	prefix,
	SUPPORTED,
	VENDOR,
} from './helpers.js';

const T = `parity_ca_access_${randomUUID().slice(0, 8)}`;
const base = prefix('access');

let allowed: TestUser;
let stranger: TestUser;
let remote: TestUser;
let policy: string;
let open: string;
let shareToken: string;
let adminId: string;

beforeAll(async () => {
	if (!SUPPORTED) return;
	await createTable(T, { code: 'string' });
	await appRequest('directus', 'POST', `/items/${T}`, [{ code: 'a' }, { code: 'b' }]);

	policy = await createPolicy('directus', 'custom-api-allowed', { app: true });
	const ipPolicy = await createPolicy('directus', 'custom-api-ip', { app: true, ipAccess: ['10.255.255.1/32'] });
	allowed = await createUser('directus', 'custom-api-allowed');
	stranger = await createUser('directus', 'custom-api-stranger');
	remote = await createUser('directus', 'custom-api-remote');
	await attachPolicy('directus', policy, { user: allowed.id });
	await attachPolicy('directus', ipPolicy, { user: remote.id });

	({ path: open } = await createEndpoint({
		path: `${base}/codes`,
		policies: [policy, ipPolicy],
		params: [{ name: 'code', in: 'query', type: 'string' }],
		// coalesce: Postgres cannot type a bare `$1 is null` (42P18).
		sql: `select code, :current_user as caller from ${T} where code = coalesce(:code, code) order by code`,
	}));

	const share = await createShare(T, 1);
	const login = await fetch(new URL('/shares/auth', appUrl('backoffice')), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ share, mode: 'json' }),
	});
	shareToken = ((await login.json()) as { data: { access_token: string } }).data.access_token;
	adminId = (await appRequest('backoffice', 'GET', '/users/me?fields=id')).data.id;
}, 60_000);

afterAll(async () => {
	await cleanupEndpoints();
	await cleanup();
	if (SUPPORTED) await dropTable(T);
	await closeHostDb();
}, 60_000);

describe.skipIf(!SUPPORTED)(`calling /api/* on ${VENDOR}`, () => {
	it('401 on every path without a user and with a share session (FR-013)', async () => {
		for (const token of [null, shareToken]) {
			for (const path of [`/api${open}`, '/api/parity-nothing-here']) {
				expect((await bo('GET', path, { token })).status, `${token ? 'share' : 'none'} ${path}`).toBe(401);
			}
		}
	});

	it('404 for a path without an endpoint and for an inactive endpoint, the admin too (FR-008)', async () => {
		const { id, path } = await createEndpoint({ path: `${base}/off`, sql: 'select 1 as one' });
		await bo('PATCH', `/backoffice/custom-apis/${id}`, { body: { status: 'inactive' } });

		for (const target of [`/api${path}`, `/api${base}/missing`]) {
			const answer = await bo('GET', target);
			expect(answer.status, target).toBe(404);
			expect(errorOf(answer)?.extensions['code']).toBe('ROUTE_NOT_FOUND');
		}
	});

	it('an inactive literal endpoint next to an active :name one: the active one answers (FR-008)', async () => {
		const literal = await createEndpoint({ path: `${base}/items/special`, sql: "select 'literal' as hit" });
		await bo('PATCH', `/backoffice/custom-apis/${literal.id}`, { body: { status: 'inactive' } });
		await createEndpoint({
			path: `${base}/items/:key`,
			params: [{ name: 'key', in: 'path', type: 'string' }],
			sql: "select 'param' as hit, :key as k",
		});

		expect((await bo('GET', `/api${base}/items/special`)).json).toEqual({ data: [{ hit: 'param', k: 'special' }] });
	});

	it('a user with a policy of the list calls it; :current_user is the caller', async () => {
		const answer = await bo('GET', `/api${open}`, { token: allowed.token });
		expect(answer.status, JSON.stringify(answer.json)).toBe(200);
		expect(answer.json).toEqual({
			data: [
				{ code: 'a', caller: allowed.id },
				{ code: 'b', caller: allowed.id },
			],
		});
	});

	it('403 without a policy of the list and when the IP limit of the policy does not match (FR-014)', async () => {
		for (const user of [stranger, remote]) {
			const answer = await bo('GET', `/api${open}`, { token: user.token });
			expect(answer.status, user.email).toBe(403);
			expect(errorOf(answer)?.extensions['code']).toBe('FORBIDDEN');
		}
	});

	it('the admin calls any endpoint, one with no policy too; a user then gets 403 (FR-020)', async () => {
		const { path } = await createEndpoint({ path: `${base}/admins`, sql: 'select :current_user as caller' });
		expect((await bo('GET', `/api${path}`)).json).toEqual({ data: [{ caller: adminId }] });
		expect((await bo('GET', `/api${path}`, { token: allowed.token })).status).toBe(403);
	});

	it('a named token and access_token in the query sign in (FR-014a)', async () => {
		const created = await bo('POST', '/backoffice/users/me/tokens', {
			token: allowed.token,
			body: { name: 'custom api', expires: null },
		});
		expect(created.status, JSON.stringify(created.json)).toBe(200);
		const named = created.json.data.token as string;

		expect((await bo('GET', `/api${open}?code=a`, { token: named })).json).toEqual({
			data: [{ code: 'a', caller: allowed.id }],
		});
		expect((await bo('GET', `/api${open}?code=b&access_token=${allowed.token}`, { token: null })).json).toEqual({
			data: [{ code: 'b', caller: allowed.id }],
		});
	});

	it('SC-004: values are bindings; current_user cannot be sent; the table stays', async () => {
		for (const value of ["'; drop table x; --", '1 or 1=1', `a' or '1'='1`]) {
			const answer = await bo('GET', `/api${open}?code=${encodeURIComponent(value)}`, { token: allowed.token });
			expect(answer.json, value).toEqual({ data: [] });
		}

		const forged = await bo('GET', `/api${open}?current_user=${allowed.id}`, { token: stranger.token });
		expect(forged.status).toBe(403);
		const sent = await bo('GET', `/api${open}?current_user=${stranger.id}`, { token: allowed.token });
		expect(sent.status).toBe(400);
		expect(errorOf(sent)?.message).toContain('current_user');

		expect(Number((await hostDb()(T).count({ n: '*' }).first())?.['n'])).toBe(2);
	});
});
