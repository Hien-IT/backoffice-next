// Spec 042 (T049, T049a, T055, contracts/tests.md): who answers the new routes. Directus has none of them (D-237 `http`);
// Backoffice answers 404 while BACKOFFICE_CUSTOM_API_ENABLED is off (the assets-limit pair keeps the default), and with
// it on, 401 without a user, 403 for a user who is not admin, 503 on a vendor outside Postgres, MySQL, SQLite.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, createUser, type TestUser } from '../permissions/fixtures.js';
import { bo, call, errorOf, MANAGE, NO_ID, SUPPORTED, VENDOR } from './helpers.js';

const ROUTES: [string, string][] = [
	['GET', MANAGE],
	['POST', MANAGE],
	['POST', `${MANAGE}/test`],
	['GET', `${MANAGE}/${NO_ID}`],
	['PATCH', `${MANAGE}/${NO_ID}`],
	['DELETE', `${MANAGE}/${NO_ID}`],
];

const API: [string, string][] = ['GET', 'POST', 'PATCH'].map((method) => [method, '/api/parity-x']);
const body = { name: 'x', method: 'GET', path: '/x', sql: 'select 1' };

let user: TestUser;

beforeAll(async () => {
	user = await createUser('backoffice', 'custom-api-routes');
}, 60_000);

afterAll(() => cleanup(), 60_000);

describe('D-237: Directus has none of the routes', () => {
	it.each([...ROUTES, ...API])('%s %s: 404 ROUTE_NOT_FOUND for its admin', async (method, path) => {
		const answer = await call('directus', method, path, { body });
		expect(answer.status).toBe(404);
		expect(errorOf(answer)?.extensions['code']).toBe('ROUTE_NOT_FOUND');
	});
});

const flagOff = process.env['BACKOFFICE_URL_ASSETS_LIMIT'];

describe.skipIf(!flagOff)('FR-003: flag off (assets-limit pair)', () => {
	it.each([...ROUTES, ...API])('%s %s: 404 ROUTE_NOT_FOUND for the admin', async (method, path) => {
		const answer = await bo(method, path, { body, base: flagOff! });
		expect(answer.status).toBe(404);
		expect(errorOf(answer)?.extensions['code']).toBe('ROUTE_NOT_FOUND');
	});
});

describe('flag on (main pair)', () => {
	it.each(ROUTES)('%s %s: 401 without a user', async (method, path) => {
		expect((await bo(method, path, { token: null, body })).status).toBe(401);
	});

	it.each(ROUTES)('%s %s: 403 for a user who is not admin', async (method, path) => {
		expect((await bo(method, path, { token: user.token, body })).status).toBe(403);
	});

	it.skipIf(!SUPPORTED)('the list answers 200 for the admin', async () => {
		const answer = await bo('GET', MANAGE);
		expect(answer.status).toBe(200);
		expect(Array.isArray(answer.json.data)).toBe(true);
		expect(answer.headers.get('cache-control')).not.toMatch(/max-age=[1-9]/);
	});
});

describe.skipIf(SUPPORTED)(`FR-004: ${VENDOR} is not supported`, () => {
	it.each(ROUTES)('%s %s: 503 SERVICE_UNAVAILABLE for the admin', async (method, path) => {
		const answer = await bo(method, path, { body });
		expect(answer.status).toBe(503);
		expect(errorOf(answer)?.extensions['code']).toBe('SERVICE_UNAVAILABLE');
	});

	it.each(API)('%s %s: 404', async (method, path) => {
		expect((await bo(method, path, { body })).status).toBe(404);
	});
});
