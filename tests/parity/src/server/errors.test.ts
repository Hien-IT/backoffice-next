// T050: error format and codes (FR-050, FR-051), routes not built yet (D-09.*, D-15, D-17), query and token
// checks on every route (D-10 removed, D-12 narrowed by feature 004), rate limiting on shared Redis keys (FR-046) and
// the pressure limiter (FR-045).
import { describe, expect, it } from 'vitest';
import { redisDown, redisUp } from '../docker.js';
import { acceptedDifferences } from '../../accepted-differences.js';
import { assertParity, capture, parity } from '../parity.js';
import { profileUrls } from '../profiles.js';

const suite = process.env['PARITY_SUITE'] ?? 'full';

describe('errors', () => {
	it('unknown path → 404 ROUTE_NOT_FOUND, same body', async () => {
		const result = await parity({ path: '/nope' });
		assertParity(result);
		expect(result.backoffice.json).toEqual({
			errors: [{ message: "Route /nope doesn't exist.", extensions: { path: '/nope', code: 'ROUTE_NOT_FOUND' } }],
		});
	});

	it('malformed JSON body → 400 INVALID_PAYLOAD', async () => {
		const result = await parity({
			method: 'POST',
			path: '/nope',
			body: '{bad',
			headers: { 'content-type': 'application/json' },
		});
		assertParity(result);
		expect((result.backoffice.json as any).errors[0].extensions.code).toBe('INVALID_PAYLOAD');
	});

	it('body over MAX_PAYLOAD_SIZE (1mb) → INVALID_PAYLOAD', async () => {
		const result = await parity({
			method: 'POST',
			path: '/nope',
			body: JSON.stringify({ a: 'x'.repeat(1_100_000) }),
			headers: { 'content-type': 'application/json' },
		});
		assertParity(result);
		expect((result.backoffice.json as any).errors[0].extensions.code).toBe('INVALID_PAYLOAD');
	});

	it.each(['/server/info?limit=abc', '/nope?limit=abc', '/server/info?filter={bad'])(
		'%s → 400 INVALID_QUERY on both',
		async (path) => {
			const result = await parity({ path });
			assertParity(result);
			expect((result.backoffice.json as any).errors[0].extensions.code).toBe('INVALID_QUERY');
		},
	);

	it.each([
		['GET', '/nope'],
		['POST', '/server/ping'],
	])('%s %s with an unknown token → 401 INVALID_CREDENTIALS on both', async (method, path) => {
		const result = await parity({ method, path, headers: { authorization: 'Bearer invalid' } });
		assertParity(result);
		expect(result.backoffice.status).toBe(401);
	});

	// /items is built by feature 005: a system collection is refused before any read, as in Directus.
	it('/items/directus_users → 403 FORBIDDEN on both (built by 005)', async () => {
		const result = await parity({ path: '/items/directus_users' });
		assertParity(result);
		expect(result.backoffice.status).toBe(403);
	});

	// /auth is built by feature 003 (src/auth/*.test.ts), /users, /roles, /policies, /access, /permissions by 004,
	// /collections, /fields, /relations, /schema by 006 (src/schema-management), /files, /folders, /assets by 007
	// (src/files), /activity, /revisions, /versions, /comments by 008 (src/history), /flows, /operations by 009 (src/flows),
	// /settings, /presets, /notifications, /shares, /translations, /dashboards, /panels, /extensions, /utils by 010
	// (src/system), /graphql by 011 (src/graphql): no D-09.* route is left.

	// Feature 010 (spec FR-013): the shared parity database has users, so setup is refused at both apps. D-14 still
	// hides the route until the feature closes, so the accepted differences are passed without it.
	it('POST /server/setup → 403 FORBIDDEN on both (users exist)', async () => {
		const result = await parity(
			{ method: 'POST', path: '/server/setup', body: { project_owner: 'x@example.com', password: 'x' } },
			{ accepted: acceptedDifferences.filter((d) => !(d.feature === '001' && d.id === 'D-14')) },
		);
		assertParity(result);
		expect(result.backoffice.status).toBe(403);
	});

	it.each(['/mcp', '/ai/chat', '/deployments'])('%s out of scope → 404 on Backoffice (D-17)', async (path) => {
		const result = await parity({ path });
		assertParity(result);
		expect(result.backoffice.status).toBe(404);
	});
});

describe.runIf(suite === 'full' && profileUrls('ratelimit'))('rate limiter (profile ratelimit, Redis store)', () => {
	const urls = () => profileUrls('ratelimit')!;

	it(
		'IP limit reached → 429 REQUESTS_EXCEEDED on both; counters shared through Redis (rlflx:<ip>)',
		{ timeout: 60_000 },
		async () => {
			// Both rate limiters must be connected to Redis again (an earlier test may have restarted it).
			for (let i = 0; i < 30; i++) {
				const probe = { 'x-forwarded-for': `10.250.0.${i + 1}` };
				const [d, b] = await Promise.all([
					capture(urls().directusUrl!, { path: '/server/ping', headers: probe }),
					capture(urls().backofficeUrl!, { path: '/server/ping', headers: probe }),
				]);
				if (d.status === 200 && b.status === 200) break;
				await new Promise((r) => setTimeout(r, 1000));
			}

			// A fresh IP for every run: counters live 60 s in the shared Redis.
			const ip = {
				'x-forwarded-for': `10.${Math.floor(Date.now() / 1000) % 200}.${Math.floor(Date.now() / 7) % 250}.1`,
			};

			// 10 points per IP, shared: 5 requests on each app use the whole budget.
			for (let i = 0; i < 5; i++) {
				await capture(urls().directusUrl!, { path: '/server/ping', headers: ip });
				await capture(urls().backofficeUrl!, { path: '/server/ping', headers: ip });
			}

			const result = await parity({ path: '/server/ping', headers: ip }, urls());
			assertParity(result);
			expect(result.backoffice.status).toBe(429);
			expect((result.backoffice.json as any).errors[0].extensions).toMatchObject({
				code: 'REQUESTS_EXCEEDED',
				limit: 10,
			});
			expect(result.backoffice.headers['retry-after']).toMatch(/^\d+$/);
		},
	);

	// Spec 042 (T038a, FR-056): /api/* goes through the same IP limiter (it stands before every controller), so a spent
	// budget answers 429 there too, before the 401 of a missing user and at Directus (which has no such route).
	it('IP limit reached → /api/x answers 429 REQUESTS_EXCEEDED on both', { timeout: 60_000 }, async () => {
		const ip = {
			'x-forwarded-for': `10.${(Math.floor(Date.now() / 1000) + 100) % 200}.${Math.floor(Date.now() / 11) % 250}.2`,
		};

		for (let i = 0; i < 5; i++) {
			await capture(urls().directusUrl!, { path: '/api/x', headers: ip });
			await capture(urls().backofficeUrl!, { path: '/api/x', headers: ip });
		}

		const result = await parity({ path: '/api/x', headers: ip }, urls());
		assertParity(result);
		expect(result.backoffice.status).toBe(429);
		expect((result.backoffice.json as any).errors[0].extensions.code).toBe('REQUESTS_EXCEEDED');
	});

	it(
		'Redis down → every request through the limiter (including /server/ping) answers 500 (FR-025)',
		{ timeout: 120_000 },
		async () => {
			redisDown();

			try {
				const result = await parity({ path: '/server/ping', headers: { 'x-forwarded-for': '10.2.2.2' } }, urls());
				assertParity(result);
				expect(result.backoffice.status).toBe(500);
				expect((result.backoffice.json as any).errors[0].extensions.code).toBe('INTERNAL_SERVER_ERROR');
			} finally {
				await redisUp();
			}
		},
	);
});

describe.runIf(suite === 'full' && profileUrls('pressure'))('pressure limiter (profile pressure)', () => {
	it('503 SERVICE_UNAVAILABLE with Retry-After; no X-Powered-By, CSP or COOP on either (FR-045)', async () => {
		const result = await parity({ path: '/server/ping' }, profileUrls('pressure'));
		assertParity(result);
		expect(result.backoffice.status).toBe(503);
		expect((result.backoffice.json as any).errors[0].extensions.code).toBe('SERVICE_UNAVAILABLE');
		expect(result.backoffice.headers['x-powered-by']).toBeUndefined();
		expect(result.backoffice.headers['content-security-policy']).toBeUndefined();
		expect(result.backoffice.headers['retry-after']).toBe('60');
	});
});
