// Spec 042 (T067, FR-062, SC-012, R11): deleting an access policy at Backoffice takes its id out of every endpoint in
// the same transaction; deleting it at Directus (same database) leaves the id behind, which harms nothing: the id
// matches no caller, the admin still calls the endpoint and Environment Sync leaves it out (contracts/sync.md).
import { afterAll, describe, expect, it } from 'vitest';
import { appRequest } from '../directus-api.js';
import { cleanup, createPolicy } from '../permissions/fixtures.js';
import { bo, cleanupEndpoints, createEndpoint, MANAGE, prefix, SUPPORTED, VENDOR } from './helpers.js';

const base = prefix('policy-delete');

const policiesOf = async (id: string) => (await bo('GET', `${MANAGE}/${id}`)).json?.data?.policies as string[];

afterAll(async () => {
	await cleanupEndpoints();
	await cleanup();
}, 60_000);

describe.skipIf(!SUPPORTED)(`deleting an access policy on ${VENDOR}`, () => {
	it('at Backoffice: the id leaves the two endpoints that list it; the other ids stay', async () => {
		const gone = await createPolicy('backoffice', 'custom-api-gone');
		const kept = await createPolicy('backoffice', 'custom-api-kept');
		const first = await createEndpoint({ path: `${base}/first`, sql: 'select 1 as n', policies: [gone, kept] });
		const second = await createEndpoint({ path: `${base}/second`, sql: 'select 2 as n', policies: [gone] });

		await appRequest('backoffice', 'DELETE', `/policies/${gone}`);

		expect(await policiesOf(first.id)).toEqual([kept]);
		expect(await policiesOf(second.id)).toEqual([]);
		// No policy left: the admin still calls it (FR-062).
		expect((await bo('GET', `/api${second.path}`)).json).toEqual({ data: [{ n: 2 }] });
	});

	it('at Directus: the id stays in the endpoint, without an error; the admin still calls it', async () => {
		const orphan = await createPolicy('directus', 'custom-api-orphan');
		const endpoint = await createEndpoint({ path: `${base}/orphan`, sql: 'select 3 as n', policies: [orphan] });

		await appRequest('directus', 'DELETE', `/policies/${orphan}`);

		expect(await policiesOf(endpoint.id)).toEqual([orphan]);
		expect((await bo('GET', `/api${endpoint.path}`)).json).toEqual({ data: [{ n: 3 }] });
	});
});
