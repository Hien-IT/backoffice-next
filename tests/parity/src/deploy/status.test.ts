// Spec 040 (T020, FR-026, FR-032, SC-007): GET /backoffice/status answers with the name of the replica that answered.
// Each replica is called on its own port and through the load balancer; the name is the container's hostname.
import { describe, expect, it } from 'vitest';
import { adminToken, api, boLbUrl, containerName, docker, REPLICAS, replicaUrl } from './instances.js';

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
});
