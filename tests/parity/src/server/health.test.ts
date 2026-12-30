// Ported from DR: tests/blackbox/tests/db/routes/server/health.test.ts (public user; the admin and logged-in
// variants are in permissions/server-routes.test.ts; the GraphQL part waits for 011).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compose, redisDown, redisUp } from '../docker.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { assertParity, capture, parity, parityStable } from '../parity.js';
import { profileUrls } from '../profiles.js';
import { closeRedis, redis } from '../redis.js';

const suite = process.env['PARITY_SUITE'] ?? 'full';
const [vendor] = getDbsToTest();
// Not SQLite (a file), CockroachDB (its data is in memory) or Oracle: there Knex keeps the broken connections, so neither
// app answers again before it is restarted (measured 2026-12-31, the answers while it is down are the same).
const stoppable = suite === 'full' && !['sqlite3', 'cockroachdb', 'oracle'].includes(vendor!);

afterAll(() => closeRedis());

describe('/server', () => {
	describe('GET /health', () => {
		beforeAll(async () => {
			// Warm both apps up: a cold first query can exceed the 150 ms DB threshold and report warn.
			for (let i = 0; i < 3; i++) {
				await capture(process.env['DIRECTUS_URL']!, { path: '/server/health' });
				await capture(process.env['BACKOFFICE_URL']!, { path: '/server/health' });
			}
		});

		it('public: 200 application/health+json {"status":"ok"} no-cache', async () => {
			const result = await parityStable({ path: '/server/health' });
			assertParity(result);
			expect(result.backoffice.status).toBe(200);
			expect(result.backoffice.headers['content-type']).toMatch(/^application\/health\+json/);
			expect(result.backoffice.json).toEqual({ status: 'ok' });
			expect(result.backoffice.headers['cache-control']).toBe('no-cache');
			expect(result.backoffice.headers['vary']).toBe('Origin, Cache-Control');
		});

		it('with an unknown token → 401 INVALID_CREDENTIALS on both', async () => {
			const result = await parity({ path: '/server/health', headers: { authorization: 'Bearer invalid-token' } });
			assertParity(result);
			expect(result.backoffice.status).toBe(401);
		});

		it.runIf(suite === 'full' && profileUrls('ratelimit'))(
			'rate limiter thresholds very low → warn on both',
			async () => {
				const result = await parity(
					{ path: '/server/health', headers: { 'x-forwarded-for': '10.9.9.9' } },
					profileUrls('ratelimit'),
				);
				assertParity(result);
				expect(result.backoffice.json).toEqual({ status: 'warn' });
			},
		);

		it.runIf(suite === 'full')(
			'Redis down with CACHE_STORE=redis → the same outcome at both apps: no answer or 500 (FR-025)',
			{ timeout: 120_000 },
			async () => {
				// Directus runs the schema step on /server/health: without a schema in memory (an earlier test emptied
				// it) it needs Redis and fails at once (D-13). Build it in every process first, as when this was measured.
				for (const url of [process.env['DIRECTUS_URL']!, process.env['BACKOFFICE_URL']!]) {
					await capture(url, { path: '/server/info' });
				}

				redisDown();

				try {
					const result = await parity({ path: '/server/health', timeoutMs: 15_000 });
					assertParity(result);
					// No answer within the timeout, or 500 once the ioredis retries (about 10 s) end first: both apps alike.
					expect([0, 500]).toContain(result.directus.status);
					expect(result.backoffice.status).toBe(result.directus.status);
				} finally {
					await redisUp();
					await new Promise((r) => setTimeout(r, 3000));
				}
			},
		);

		it.runIf(stoppable)('database down → 503 {"status":"error"} on both', { timeout: 240_000 }, async () => {
			// Feature 002: empty the schema cache of every process first, so the routes after the schema step have to
			// build it while the database is down (FR-021, US3.2). /server/health skips that step (D-13).
			await redis().publish('directus:bus:schemaChanged', '{}');
			await new Promise((r) => setTimeout(r, 200));
			compose('stop', vendor!);

			try {
				const result = await parity({ path: '/server/health' });
				assertParity(result);
				expect(result.backoffice.status).toBe(503);
				expect(result.backoffice.json).toEqual({ status: 'error' });

				// D-13 narrowed by feature 002: every other route builds the schema and fails like Directus.
				for (const path of ['/server/info', '/parity-unknown-path']) {
					const other = await parity({ path, timeoutMs: 60_000 });
					assertParity(other);
					expect(other.backoffice.status, path).toBe(500);
					expect((other.backoffice.json as any).errors[0].extensions.code).toBe('INTERNAL_SERVER_ERROR');
				}
			} finally {
				compose('up', '-d', '--wait', vendor!);
				await new Promise((r) => setTimeout(r, 5000));
			}
		});
	});
});
