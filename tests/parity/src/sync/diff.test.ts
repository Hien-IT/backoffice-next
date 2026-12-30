// Spec 032 US1 (FR-007..FR-015, FR-029, contracts/tests.md §2b, profile sync): the comparison of the main Backoffice
// (source) with backoffice-api-sync (target) shows the four states per group and writes nothing on either side.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { diff, FILE_TYPE, rowOf, source, TARGET, TARGET_2_IN_DOCKER, TARGET_TOKEN, target } from './helpers.js';
import { cleanup, newSeed, seed } from './seed.js';

const s = newSeed();
const ALL = [
	'schema',
	'flows',
	'access',
	'settings',
	'translations',
	'presets',
	'dashboards',
	'indexes',
	'folders',
	'extensions',
];

describe.skipIf(!TARGET)('profile sync: diff', () => {
	beforeAll(async () => {
		await seed(s);
	}, 120_000);

	afterAll(async () => {
		await cleanup(s);
	}, 120_000);

	test('every group compares; the seeded rows have the expected state, dependencies and labels', async () => {
		const answer = await diff(ALL);
		expect(answer.status, JSON.stringify(answer.body)).toBe(200);

		const { hash, groups, rows, source: info } = answer.body.data;
		expect(hash).toMatch(/^[0-9a-f]{40}$/);
		expect(groups).toEqual(ALL);
		expect(info.directus).toBe('11.17.4');

		expect(rowOf(rows, `schema/collection:${s.collection}`)).toMatchObject({ state: 'source_only', selectable: true });
		expect(rowOf(rows, `flows/flow:${s.flow}`)).toMatchObject({ state: 'source_only', impact: { active: true } });
		expect(rowOf(rows, `flows/flow:${s.flow}`).source.operations).toHaveLength(1);
		expect(rowOf(rows, `flows/flow:${s.targetFlow}`)).toMatchObject({ state: 'target_only', selectable: true });
		expect(rowOf(rows, `access/policy:${s.policy}`)).toMatchObject({ state: 'changed' });
		expect(rowOf(rows, `access/policy:${s.policy}`).changes.map((c: any) => c.path)).toContain('name');
		// The policy exists at the target (changed): only the missing collection is a dependency.
		expect(rowOf(rows, `access/permission:${s.policy}:${s.collection}:read`)).toMatchObject({
			state: 'source_only',
			depends: [`schema/collection:${s.collection}`],
		});
		expect(rowOf(rows, `access/role:${s.role}`)).toMatchObject({ state: 'source_only' });
		expect(rowOf(rows, `access/link:${s.link}`)).toMatchObject({
			state: 'source_only',
			depends: [`access/role:${s.role}`],
		});
		expect(rowOf(rows, `translations/translation:en-US:${s.translationKey}`)).toMatchObject({ state: 'source_only' });
		expect(rowOf(rows, `presets/preset:${s.collection}:${s.bookmark}`)).toMatchObject({ state: 'source_only' });
		expect(rowOf(rows, `dashboards/dashboard:${s.dashboard}`).source.panels).toHaveLength(1);
		expect(rowOf(rows, `folders/folder:${s.folder}`)).toMatchObject({ state: 'source_only' });
		expect(rowOf(rows, 'settings/field:ai_openai_api_key')).toMatchObject({
			selectable: false,
			reason: 'sync_value_hidden',
		});

		// A same row carries no values (contracts/api.md).
		const sameRow = rows.find((r: any) => r.state === 'same');
		if (sameRow) expect(sameRow).not.toHaveProperty('source');
	}, 120_000);

	test('spec 046: the default save action is one changed row of the settings group', async () => {
		const field = 'bo_default_save_action';
		await target('PATCH', '/settings', { [field]: 'save-and-stay' });

		try {
			const answer = await diff(['settings']);
			expect(answer.status, JSON.stringify(answer.body)).toBe(200);
			expect(rowOf(answer.body.data.rows, `settings/field:${field}`)).toMatchObject({
				state: 'changed',
				selectable: true,
				source: { [field]: null },
				target: { [field]: 'save-and-stay' },
			});
		} finally {
			await target('PATCH', '/settings', { [field]: null });
		}
	}, 120_000);

	test('FR-013: the state served by the source never carries a masked value', async () => {
		const state = await source('GET', '/backoffice/sync/state');
		expect(JSON.stringify(state)).not.toContain('**********');
		expect(state.data.state.settings).not.toHaveProperty('ai_openai_api_key');
	});

	test('FR-015: a comparison writes nothing on either side', async () => {
		const read = async () => ({
			source: (await source('GET', '/backoffice/sync/state?groups=flows,access,folders,translations')).data.state,
			target: (await target('GET', '/backoffice/sync/state?groups=flows,access,folders,translations')).body.data.state,
		});

		const before = await read();
		expect((await diff(ALL)).status).toBe(200);
		expect(await read()).toEqual(before);
	}, 120_000);

	test('analyze E3: node 2 on the same database as the source of node 1 gives only same rows', async () => {
		const answer = await target('POST', '/backoffice/sync/diff', {
			url: TARGET_2_IN_DOCKER,
			token: TARGET_TOKEN,
			groups: ['flows', 'access', 'settings', 'translations', 'presets', 'dashboards', 'folders', 'extensions'],
		});

		expect(answer.status, JSON.stringify(answer.body)).toBe(200);
		expect(answer.body.data.rows.filter((r: any) => r.state !== 'same')).toEqual([]);
	}, 120_000);

	test('spec 037 FR-035: a named API token of a source admin works as the source token', async () => {
		const created = (await source('POST', '/backoffice/users/me/tokens', { name: 'sync source', expires: null })).data;

		try {
			const answer = await diff(['folders'], { token: created.token });
			expect(answer.status, JSON.stringify(answer.body)).toBe(200);
			expect(rowOf(answer.body.data.rows, `folders/folder:${s.folder}`)).toMatchObject({ state: 'source_only' });
		} finally {
			await source('DELETE', `/backoffice/users/me/tokens/${created.id}`);
		}
	}, 120_000);

	test('D-214.2: the export file of the source compares like the source by URL, with no call to it, and applies', async () => {
		// The file is the answer of GET /backoffice/sync/state as is (larger than MAX_PAYLOAD_SIZE on this database).
		const file = await source('GET', '/backoffice/sync/state');
		const byUrl = (await diff(ALL)).body.data;
		const post = (path: string, body: Record<string, unknown>) => target('POST', path, body, { type: FILE_TYPE });

		const byFile = await post('/backoffice/sync/diff', { file, groups: ALL });
		expect(byFile.status, JSON.stringify(byFile.body).slice(0, 500)).toBe(200);
		expect(byFile.body.data).toEqual(byUrl);

		const noGroup = await post('/backoffice/sync/diff', {
			file: { data: { ...file.data, state: {} } },
			groups: ['flows'],
		});
		expect(noGroup.status).toBe(400);
		expect(noGroup.body.errors[0].extensions.reason).toBe('The file has no "flows" group');

		const notExport = await post('/backoffice/sync/diff', { file: { rows: [] } });
		expect(notExport.status).toBe(400);
		expect(notExport.body.errors[0].extensions.reason).toBe('The file is not an environment export');

		const both = await post('/backoffice/sync/diff', { file, url: 'http://unreachable.invalid', token: 'x' });
		expect(both.status).toBe(400);

		const folder = `folders/folder:${s.folder}`;
		const applied = await post('/backoffice/sync/apply', {
			file,
			hash: byFile.body.data.hash,
			groups: ALL,
			selected: [folder],
		});
		expect(applied.status, JSON.stringify(applied.body)).toBe(200);
		expect(applied.body.data.created).toEqual({ folders: 1 });
		expect((await target('GET', `/folders/${s.folder}`)).status).toBe(200);
	}, 120_000);
});
