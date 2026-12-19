// Spec 042 (T068, FR-057..FR-059, SC-011, contracts/sync.md, profile sync): Custom API definitions in the environment
// sync. An endpoint made at the source is one row of the `endpoints` group matched by method and path, labelled
// "METHOD path"; each access policy it lists is a dependency, and one the target lacks blocks the row until it is ticked
// along; after the apply both target nodes serve it (the definitions reload through the bus). The export carries the
// group without path_shape. Another vendor and a target with the flag off are unit cases (this profile is Postgres
// only and both target nodes read env/postgres.env, where the flag is on).
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { apply, diff, rowOf, source, target, TARGET, TARGET_2, uuid } from './helpers.js';

const ok = (answer: { status: number; body: unknown }) => {
	expect(answer.status, JSON.stringify(answer.body)).toBeLessThan(300);
	return answer.body as any;
};

describe.skipIf(!TARGET)('profile sync: Custom API endpoints (spec 042)', () => {
	const run = uuid().slice(0, 8);
	const policy = uuid();
	const path = `/parity-sync-${run}/ping`;
	const rowId = `endpoints/endpoint:GET:${path}`;
	let endpoint: string;

	const targetEndpoint = async () =>
		(ok(await target('GET', '/backoffice/custom-apis')).data as { id: string; path: string }[]).find(
			(e) => e.path === path,
		);

	beforeAll(async () => {
		await source('POST', '/policies', { id: policy, name: `Parity sync ca ${run}`, icon: 'badge' });
		endpoint = (
			await source('POST', '/backoffice/custom-apis', {
				name: `Parity sync ${run}`,
				method: 'GET',
				path,
				sql: 'select 1 as n',
				policies: [policy],
			})
		).data.id;
	}, 60_000);

	afterAll(async () => {
		const written = await targetEndpoint().catch(() => undefined);
		if (written) await target('DELETE', `/backoffice/custom-apis/${written.id}`);
		await target('DELETE', `/policies/${policy}`);
		await source('DELETE', `/backoffice/custom-apis/${endpoint}`).catch(() => undefined);
		await source('DELETE', `/policies/${policy}`).catch(() => undefined);
	}, 60_000);

	test('a policy missing at the target blocks the row unless its access row is compared and ticked along', async () => {
		const alone = rowOf(ok(await diff(['endpoints'])).data.rows, rowId);
		expect(alone).toMatchObject({ state: 'source_only', label: `GET ${path}`, selectable: false });

		const compared = ok(await diff(['access', 'endpoints'])).data;
		const row = rowOf(compared.rows, rowId);
		expect(row).toMatchObject({ state: 'source_only', selectable: true, depends: [`access/policy:${policy}`] });

		const refused = await apply(compared, [row.id]);
		expect(refused.status).toBe(400);
		expect(JSON.stringify(refused.body)).toContain(`needs \\"access/policy:${policy}\\"`);
	});

	test('apply writes the definition; both target nodes serve it at once', async () => {
		const compared = ok(await diff(['access', 'endpoints'])).data;
		ok(await apply(compared, [rowId, `access/policy:${policy}`]));

		const written = await targetEndpoint();
		expect(written).toMatchObject({ method: 'GET', path, sql: 'select 1 as n', policies: [policy] });

		for (const base of [TARGET!, TARGET_2!]) {
			expect(ok(await target('GET', `/api${path}`, undefined, { base }))).toEqual({ data: [{ n: 1 }] });
		}

		expect(rowOf(ok(await diff(['access', 'endpoints'])).data.rows, rowId)).toMatchObject({ state: 'same' });
	});

	test('a change at the source is one changed row; the export carries the group without path_shape', async () => {
		await source('PATCH', `/backoffice/custom-apis/${endpoint}`, { sql: 'select 2 as n' });

		const compared = ok(await diff(['endpoints'])).data;
		const row = rowOf(compared.rows, rowId);
		expect(row).toMatchObject({ state: 'changed', selectable: true });
		expect(row.changes).toEqual([{ path: 'sql', source: 'select 2 as n', target: 'select 1 as n' }]);

		ok(await apply(compared, [rowId]));
		expect(ok(await target('GET', `/api${path}`, undefined, { base: TARGET_2! }))).toEqual({ data: [{ n: 2 }] });

		const exported = (await source('GET', '/backoffice/sync/state?groups=endpoints')).data;
		expect(exported.state.endpoints.map((e: { path: string }) => e.path)).toContain(path);
		expect(JSON.stringify(exported)).not.toContain('path_shape');
	});
});
