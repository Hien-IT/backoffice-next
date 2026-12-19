// Spec 042 (T056, FR-054, research R12): no answer of /api/* or /backoffice/custom-apis goes into the response cache
// shared with Directus (the main pair has CACHE_ENABLED, CACHE_STATUS_HEADER x-cache-status). Data changed straight in
// the database (no purge; through Directus on SQLite) shows at the next call; the same read through /items is a HIT.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { adminToken, appRequest, appUrl } from '../directus-api.js';
import {
	bo,
	cleanupEndpoints,
	createEndpoint,
	createTable,
	dropTable,
	MANAGE,
	prefix,
	SUPPORTED,
	VENDOR,
} from './helpers.js';

const T = `parity_ca_cache_${randomUUID().slice(0, 8)}`;
const base = prefix('cache');

beforeAll(async () => {
	if (!SUPPORTED) return;
	await createTable(T, { code: 'string' });
	await appRequest('directus', 'POST', `/items/${T}`, [{ code: 'a' }]);
}, 60_000);

afterAll(async () => {
	await cleanupEndpoints();
	if (SUPPORTED) await dropTable(T);
	await closeHostDb();
}, 60_000);

describe.skipIf(!SUPPORTED)(`the shared response cache on ${VENDOR}`, () => {
	it('/items is cached (HIT), /api/* never: a row written in the database shows at once', async () => {
		const read = async (path: string) =>
			(
				await fetch(new URL(path, appUrl('backoffice')), {
					headers: { authorization: `Bearer ${await adminToken('backoffice')}` },
				})
			).headers.get('x-cache-status');
		await read(`/items/${T}?fields=code`);
		expect(await read(`/items/${T}?fields=code`)).toBe('HIT');

		const { path } = await createEndpoint({ path: `${base}/codes`, sql: `select code from ${T} order by code` });
		for (let i = 0; i < 3; i++) {
			const answer = await bo('GET', `/api${path}`);
			expect(answer.json).toEqual({ data: [{ code: 'a' }] });
			expect(answer.headers.get('x-cache-status')).not.toBe('HIT');
		}

		// Host writes to the shared SQLite file do not reach the container (db-effects.ts only reads); there the row goes
		// through Directus, whose purge clears the cache anyway, so on SQLite the header check above is the proof.
		if (VENDOR === 'sqlite3') await appRequest('directus', 'POST', `/items/${T}`, { code: 'b' });
		else await hostDb()(T).insert({ code: 'b' });
		expect((await bo('GET', `/api${path}`)).json).toEqual({ data: [{ code: 'a' }, { code: 'b' }] });
	});

	it('the list of definitions is never a HIT and follows each change', async () => {
		const first = await bo('GET', MANAGE);
		const second = await bo('GET', MANAGE);
		expect(second.headers.get('x-cache-status')).not.toBe('HIT');
		expect(second.json).toEqual(first.json);

		const { id } = await createEndpoint({ path: `${base}/new`, sql: 'select 1 as one' });
		const after = await bo('GET', MANAGE);
		expect(after.headers.get('x-cache-status')).not.toBe('HIT');
		expect((after.json.data as { id: string }[]).map((row) => row.id)).toContain(id);
	});
});
