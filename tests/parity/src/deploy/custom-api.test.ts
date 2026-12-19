// Spec 042 (T070, FR-071, SC-010, research R5): a Custom API definition changed at one BE replica takes effect at the
// others without a restart: each write publishes a reload on the shared bus and every replica reads the table again.
// Created at replica 1, served by replicas 2 and 3 within 1 s; changed, turned off and deleted at replica 2, seen at 3.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, api, REPLICAS, replicaUrl } from './instances.js';

const replica = (i: number) => replicaUrl((i % REPLICAS) + 1);
const run = crypto.randomUUID().slice(0, 8);
const created: string[] = [];
let admin: string;

/** Milliseconds until `path` answers `status` at `url`, polled every 20 ms for at most 5 s. */
async function until(url: string, path: string, check: (res: { status: number; body: any }) => boolean) {
	const started = Date.now();
	for (;;) {
		const res = await api(url, 'GET', path, { token: admin });
		if (check(res)) return Date.now() - started;
		if (Date.now() - started > 5000) throw new Error(`${url}${path}: ${res.status} ${JSON.stringify(res.body)}`);
		await new Promise((r) => setTimeout(r, 20));
	}
}

beforeAll(async () => {
	admin = await adminToken(replica(0));
});

afterAll(async () => {
	for (const id of created) await api(replica(1), 'DELETE', `/backoffice/custom-apis/${id}`, { token: admin });
});

describe.skipIf(REPLICAS < 3)('Custom API on 3 replicas (spec 042)', () => {
	it('SC-010: an endpoint created at replica 1 answers at replicas 2 and 3 within 1 s', async () => {
		const times: number[] = [];

		// Five endpoints in a row: the first answers measure the propagation, the replicas' caches already hold a list.
		for (let i = 0; i < 5; i++) {
			const path = `/bo-deploy-${run}/n${i}`;
			for (const index of [1, 2]) await api(replica(index), 'GET', `/api${path}`, { token: admin });

			const res = await api(replica(0), 'POST', '/backoffice/custom-apis', {
				token: admin,
				body: { name: `bo-deploy ${i}`, method: 'GET', path, sql: `select ${i} as n` },
			});
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			created.push(res.body.data.id);

			for (const index of [1, 2]) times.push(await until(replica(index), `/api${path}`, (r) => r.status === 200));
		}

		// eslint-disable-next-line no-console -- SC-010 numbers, read from the CI log (research M-18)
		console.info(`[custom-api] propagation ms: ${times.join(', ')}`);
		expect(Math.max(...times)).toBeLessThan(1000);
	});

	it('changed, turned off and deleted at replica 2: replica 3 follows each step', async () => {
		const path = `/bo-deploy-${run}/n0`;
		const id = created[0]!;
		const patch = (body: Record<string, unknown>) =>
			api(replica(1), 'PATCH', `/backoffice/custom-apis/${id}`, { token: admin, body });

		expect((await patch({ sql: 'select 10 as n' })).status).toBe(200);
		expect(await until(replica(2), `/api${path}`, (r) => r.body?.data?.[0]?.n === 10)).toBeLessThan(1000);

		expect((await patch({ status: 'inactive' })).status).toBe(200);
		expect(await until(replica(2), `/api${path}`, (r) => r.status === 404)).toBeLessThan(1000);

		expect((await api(replica(1), 'DELETE', `/backoffice/custom-apis/${id}`, { token: admin })).status).toBe(204);
		created.shift();
		expect(await until(replica(2), `/api${path}`, (r) => r.status === 404)).toBeLessThan(1000);
	});
});
