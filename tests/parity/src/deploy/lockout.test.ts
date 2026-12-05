// Spec 038 (FR-018, Principle VII): the failure counter of the lockout lives in the shared Redis, so failures spread
// over the BE replicas add up: the user is locked at the Nth failure whichever replica gets it, every replica refuses
// the locked user, and an unlock at one replica holds at the others.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, api, REPLICAS, replicaUrl } from './instances.js';

const EMAIL = 'bo-deploy-lockout@example.com';
const PASSWORD = 'bo-deploy-Password1';
const replica = (i: number) => replicaUrl((i % REPLICAS) + 1);

let admin: string;
const ids = { user: '', role: '', policy: '', passwordPolicy: '' };

async function create(path: string, body: Record<string, unknown>): Promise<string> {
	const res = await api(replica(0), 'POST', path, { token: admin, body });
	expect(res.status, JSON.stringify(res.body)).toBe(200);
	return res.body.data.id;
}

const login = (i: number, password: string) =>
	api(replica(i), 'POST', '/auth/login', { body: { email: EMAIL, password } });

beforeAll(async () => {
	admin = await adminToken(replica(0));

	ids.passwordPolicy = await create('/backoffice/password-policies', {
		name: 'bo-deploy-lockout',
		lockout_attempts: 3,
		lockout_minutes: 60,
	});

	ids.policy = await create('/policies', {
		name: 'bo-deploy-lockout',
		icon: 'badge',
		bo_password_policy: ids.passwordPolicy,
	});

	ids.role = await create('/roles', { name: 'bo-deploy-lockout', icon: 'person' });
	await create('/access', { role: ids.role, policy: ids.policy });
	ids.user = await create('/users', { email: EMAIL, password: PASSWORD, status: 'active', role: ids.role });
}, 120_000);

afterAll(async () => {
	await api(replica(0), 'DELETE', `/users/${ids.user}`, { token: admin });
	await api(replica(0), 'DELETE', `/roles/${ids.role}`, { token: admin });
	await api(replica(0), 'DELETE', `/policies/${ids.policy}`, { token: admin });
	await api(replica(0), 'DELETE', `/backoffice/password-policies/${ids.passwordPolicy}`, { token: admin });
});

describe('lockout on several replicas (spec 038)', () => {
	it('failures at different replicas are one count; the lock and the unlock hold at every replica', async () => {
		// Two failures at two replicas, then the right password at a third: not locked yet, and the count starts again.
		for (let i = 0; i < 2; i++) expect((await login(i, 'wrong')).status).toBe(401);
		expect((await login(2, PASSWORD)).status).toBe(200);

		// Three failures, one per replica: locked at the third, at every replica.
		for (let i = 0; i < 3; i++) expect((await login(i, 'wrong')).status).toBe(401);
		for (let i = 0; i < REPLICAS; i++) expect((await login(i, PASSWORD)).status, `replica ${i + 1}`).toBe(401);

		const unlocked = await api(replica(1), 'POST', `/backoffice/users/${ids.user}/unlock`, { token: admin });
		expect(unlocked.status).toBe(204);
		expect((await login(2, PASSWORD)).status).toBe(200);
	});
});
