// Spec 035 (T045, FR-055, FR-056, profile sync): password policies in the environment sync. A password policy made at the
// source and picked by a new access policy is one row of the access group; ticking the access policy takes the password
// policy along; the password history is never in a state, a diff or an apply answer. Spec 038 (FR-026): the two
// lockout rules are columns of the password policy, so they travel with it; the lock state of a user never does.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { apply, diff, rowOf, source, target, TARGET, uuid } from './helpers.js';

const ok = (answer: { status: number; body: unknown }) => {
	expect(answer.status, JSON.stringify(answer.body)).toBeLessThan(300);
	return answer.body as any;
};

describe.skipIf(!TARGET)('profile sync: password policies (spec 035)', () => {
	const run = uuid().slice(0, 8);
	const policy = uuid();
	let passwordPolicy: string;

	beforeAll(async () => {
		passwordPolicy = (
			await source('POST', '/backoffice/password-policies', {
				name: `Parity sync ${run}`,
				min_length: 12,
				require_number: true,
				lockout_attempts: 5,
				lockout_minutes: 15,
			})
		).data.id;
		await source('POST', '/policies', {
			id: policy,
			name: `Parity sync pp ${run}`,
			icon: 'badge',
			bo_password_policy: passwordPolicy,
		});
	}, 60_000);

	afterAll(async () => {
		await target('DELETE', `/policies/${policy}`);
		await target('DELETE', `/backoffice/password-policies/${passwordPolicy}`);
		await source('DELETE', `/policies/${policy}`).catch(() => undefined);
		await source('DELETE', `/backoffice/password-policies/${passwordPolicy}`).catch(() => undefined);
	}, 60_000);

	test('a row of the access group; the new access policy depends on it; ticking the policy takes it along', async () => {
		const compared = ok(await diff(['access'])).data;
		const ppRow = rowOf(compared.rows, `access/password_policy:${passwordPolicy}`);
		const policyRow = rowOf(compared.rows, `access/policy:${policy}`);

		expect(ppRow).toMatchObject({ state: 'source_only', label: `Parity sync ${run}`, selectable: true });
		expect(policyRow.depends).toContain(`access/password_policy:${passwordPolicy}`);
		expect(JSON.stringify(compared)).not.toContain('password_history');

		const applied = await apply(compared, [policyRow.id, ppRow.id]);
		expect(applied.status, JSON.stringify(applied.body)).toBeLessThan(300);
		expect(JSON.stringify(applied.body)).not.toContain('$argon2');

		const written = ok(await target('GET', `/backoffice/password-policies/${passwordPolicy}`)).data;
		expect(written).toMatchObject({
			name: `Parity sync ${run}`,
			min_length: 12,
			require_number: true,
			lockout_attempts: 5,
			lockout_minutes: 15,
		});
		expect(ok(await target('GET', `/policies/${policy}?fields=bo_password_policy`)).data.bo_password_policy).toBe(
			passwordPolicy,
		);
	});

	test('a lockout rule changed at the source is one changed row; applying it writes the two columns (spec 038)', async () => {
		await source('PATCH', `/backoffice/password-policies/${passwordPolicy}`, { lockout_attempts: 3, lockout_minutes: 60 });

		const compared = ok(await diff(['access'])).data;
		const row = rowOf(compared.rows, `access/password_policy:${passwordPolicy}`);
		expect(row).toMatchObject({ state: 'changed' });
		expect(JSON.stringify(compared)).not.toContain('bo_locked_until');

		const applied = await apply(compared, [row.id]);
		expect(applied.status, JSON.stringify(applied.body)).toBeLessThan(300);

		const written = ok(await target('GET', `/backoffice/password-policies/${passwordPolicy}`)).data;
		expect(written).toMatchObject({ lockout_attempts: 3, lockout_minutes: 60, min_length: 12 });
	});

	test('the state of an instance has the password policies and no password history', async () => {
		const state = ok(await target('GET', '/backoffice/sync/state?groups=access')).data;
		expect(state.state.access.password_policies.map((p: any) => p.id)).toContain(passwordPolicy);
		expect(JSON.stringify(state)).not.toContain('password_history');
		expect(JSON.stringify(state)).not.toContain('$argon2');
	});
});
