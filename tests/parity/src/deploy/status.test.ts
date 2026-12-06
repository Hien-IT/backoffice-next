// Spec 040 (T020, T052, FR-026, FR-032, FR-041, SC-007, SC-014, SC-015): GET /backoffice/status answers with the name of
// the replica that answered and, since D-224.2, lists every replica. Each replica is called on its own port and through
// the load balancer; the name is the container's hostname.
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { adminToken, api, boLbUrl, compose, containerName, docker, REPLICAS, replicaUrl } from './instances.js';

const hostname = (i: number) =>
	docker('inspect', '--format', '{{.Config.Hostname}}', containerName('backoffice-api', i));

async function read(url: string, token: string) {
	const res = await api(url, 'GET', '/backoffice/status', { token });
	expect(res.status, JSON.stringify(res.body)).toBe(200);
	return res.body.data as {
		status: string;
		peers_unreachable: boolean;
		instances: { name: string; answered: boolean; status: string }[];
	};
}

describe('system status on several replicas (spec 040)', () => {
	it('each replica answers with its own hostname; the load balancer only answers names of that set', async () => {
		const token = await adminToken(replicaUrl(1));
		const names = new Set<string>();

		for (let i = 1; i <= REPLICAS; i++) {
			const res = await api(replicaUrl(i), 'GET', '/backoffice/status', { token });
			expect(res.status, JSON.stringify(res.body)).toBe(200);

			const hostname = docker('inspect', '--format', '{{.Config.Hostname}}', containerName('backoffice-api', i));
			expect(res.body.data.instance, `replica ${i}`).toBe(hostname);
			expect(res.body.data.sections.migrations.unknown, `replica ${i}`).toEqual([]);
			names.add(hostname);
		}

		expect(names.size).toBe(REPLICAS);

		for (let i = 0; i < 3 * REPLICAS; i++) {
			const res = await api(boLbUrl, 'GET', '/backoffice/status', { token });
			expect(res.status, JSON.stringify(res.body)).toBe(200);
			expect(names).toContain(res.body.data.instance);
		}
	});

	it('every replica is listed and answered, whichever replica the load balancer picks (D-224.2, SC-014)', async () => {
		const token = await adminToken(replicaUrl(1));
		const names = Array.from({ length: REPLICAS }, (_, i) => hostname(i + 1));

		for (let i = 0; i < 3 * REPLICAS; i++) {
			const data = await read(boLbUrl, token);
			expect(data.peers_unreachable).toBe(false);
			for (const name of names)
				expect(
					data.instances.find((x) => x.name === name),
					name,
				).toMatchObject({ answered: true });
		}
	});

	it('a killed replica shows as not answering, then leaves the list; a stopped one leaves at once (SC-015)', async () => {
		const token = await adminToken(replicaUrl(1));
		const victim = containerName('backoffice-api', REPLICAS);
		const name = hostname(REPLICAS);
		const find = (data: Awaited<ReturnType<typeof read>>) => data.instances.find((x) => x.name === name);

		docker('kill', victim);

		try {
			const data = await read(replicaUrl(1), token);
			expect(find(data)).toMatchObject({ answered: false, status: 'error' });
			expect(data.status).toBe('error');

			// The entry lives 30 s after the last write (every 10 s).
			const started = Date.now();
			while (find(await read(replicaUrl(1), token))) {
				expect(Date.now() - started, 'still listed').toBeLessThan(45_000);
				await sleep(5000);
			}
		} finally {
			compose('up', '-d', '--wait', 'backoffice-api');
		}

		expect(find(await read(replicaUrl(1), token))).toMatchObject({ answered: true });

		docker('kill', '-s', 'TERM', victim);

		try {
			expect(docker('wait', victim)).toBe('143');
			expect(find(await read(replicaUrl(1), token))).toBeUndefined();
		} finally {
			compose('up', '-d', '--wait', 'backoffice-api');
		}
	}, 180_000);
});
