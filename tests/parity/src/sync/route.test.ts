// Spec 032 (D-214, FR-001, FR-037, contracts/tests.md §2a): the environment sync routes exist at Backoffice only. Runs
// on the main pair with every vendor of the reduced suite (the other sync files need profile sync).
import { afterAll, beforeAll, expect, test } from 'vitest';
import { appRequest, appUrl } from '../directus-api.js';

const ROUTES = [
	['GET', '/backoffice/sync'],
	['GET', '/backoffice/sync/state'],
	// D-214.3: with a list of collections it is still the same route.
	['GET', '/backoffice/sync/state?groups=schema&collections=directus_users'],
	['POST', '/backoffice/sync/diff'],
	['POST', '/backoffice/sync/apply'],
] as const;

const USER_TOKEN = `sync-route-user-${Date.now()}`;
let userId: string | undefined;

beforeAll(async () => {
	const created = await appRequest('backoffice', 'POST', '/users', {
		email: `sync-route-${Date.now()}@example.com`,
		password: 'sync-route-password',
		token: USER_TOKEN,
	});

	userId = created.data.id;
});

afterAll(async () => {
	if (userId) await appRequest('backoffice', 'DELETE', `/users/${userId}`);
});

const call = (app: 'directus' | 'backoffice', method: string, path: string, token?: string) =>
	fetch(new URL(path, appUrl(app)), {
		method,
		headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' },
		...(method === 'POST' ? { body: '{}' } : {}),
	});

test('D-214: Directus answers 404 ROUTE_NOT_FOUND on every sync route, even to its admin', async () => {
	const { adminToken } = await import('../directus-api.js');
	const token = await adminToken('directus');

	for (const [method, path] of ROUTES) {
		const res = await call('directus', method, path, token);
		expect(res.status, `${method} ${path}`).toBe(404);
		expect(((await res.json()) as any).errors[0].extensions.code).toBe('ROUTE_NOT_FOUND');
	}
});

test('Backoffice: GET /backoffice/sync answers the instance info to the admin, 403 to a user, 401 without a token', async () => {
	const info = await appRequest('backoffice', 'GET', '/backoffice/sync');
	expect(info.data).toMatchObject({
		directus: '11.17.4',
		migrations: { directus: expect.any(Array), backoffice: expect.any(Array) },
	});
	expect(typeof info.data.backoffice).toBe('string');
	expect(typeof info.data.vendor).toBe('string');

	for (const [method, path] of ROUTES) {
		expect((await call('backoffice', method, path, USER_TOKEN)).status, `${method} ${path} user`).toBe(403);
		expect((await call('backoffice', method, path)).status, `${method} ${path} anonymous`).toBe(401);
	}
});

test('FR-037: the sync routes are REST only, not in the OpenAPI document', async () => {
	const oas = await appRequest('backoffice', 'GET', '/server/specs/oas');
	expect(JSON.stringify(oas)).not.toContain('/backoffice/sync');
});

// D-214.3 (FR-047, FR-054): on every vendor the export of some collections holds their rows only.
test('D-214.3: ?collections= narrows the data model of the export; an unknown name or a missing group is a 400', async () => {
	const collection = `parity_sync_route_${Date.now()}`;
	await appRequest('backoffice', 'POST', '/collections', {
		collection,
		meta: {},
		schema: {},
		fields: [{ field: 'id', type: 'integer', meta: {}, schema: { is_primary_key: true, has_auto_increment: true } }],
	});

	try {
		const path = `/backoffice/sync/state?groups=schema&collections=${collection}`;
		const { state } = (await appRequest('backoffice', 'GET', path)).data;
		expect(state).not.toHaveProperty('schema');
		expect(state.schema_partial.scope).toEqual([collection]);
		expect(state.schema_partial.collections.map((c: any) => c.collection)).toEqual([collection]);
		expect(state.schema_partial.fields.map((f: any) => `${f.collection}.${f.field}`)).toEqual([`${collection}.id`]);
		expect(state.schema_partial.relations).toEqual([]);
	} finally {
		await appRequest('backoffice', 'DELETE', `/collections/${collection}`);
	}

	const token = await (await import('../directus-api.js')).adminToken('backoffice');

	for (const query of ['groups=schema&collections=parity_sync_no_such', 'groups=flows&collections=directus_users']) {
		const res = await call('backoffice', 'GET', `/backoffice/sync/state?${query}`, token);
		expect(res.status, query).toBe(400);
		expect(((await res.json()) as any).errors[0].extensions.code).toBe('INVALID_QUERY');
	}
});
