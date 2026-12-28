// Spec 032 (D-214.1, FR-031..FR-036, FR-039, contracts/tests.md §4): Settings > Environment Sync. At proxy-directus (the
// API is Directus) there is no entry and the page is the not-found page. At proxy-api and cors the target is the API of
// the configuration and the source is backoffice-api-sync of profile sync (its own database), seeded through its REST
// API: compare, tick a flow and a collection, confirm, see them in the target; reload empties the form; tick a delete,
// the confirm dialog names it with a danger button, and it is gone after the apply. Owner change 2026-12-24: after a
// comparison the form is one line with the source ("Change source" brings it back) and a row opens what applying it
// changes under itself. D-214.3 (2026-12-25): the export page takes some collections of the data model; a comparison by
// such a file is about those collections only and the page names them. Owner changes 2026-12-29: a folder ticks the
// collections inside it, the notice names the ticked collections behind it, Deselect All clears the ticks.
import type { APIRequestContext, Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX, e2eConfig, parseEnv } from './helpers/config.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

test.describe.configure({ mode: 'serial' });

const SOURCE_API = 'http://127.0.0.1:10856';
const SOURCE_IN_DOCKER = 'http://backoffice-api-sync:8055';
const SOURCE_TOKEN = parseEnv(
	readFileSync(new URL('../../../tests/parity/env/profile-sync.env', import.meta.url), 'utf8'),
)['ADMIN_TOKEN']!;

const run = Date.now().toString(36);
const FLOW = { id: randomUUID(), name: `${DATA_PREFIX} sync flow ${run}` };
const LOCAL_FLOW = { id: randomUUID(), name: `${DATA_PREFIX} local flow ${run}` };
const COLLECTION = `e2e_sync_${e2eConfig.replace(/-/g, '_')}_${run}`;
const FOLDER = `${COLLECTION}_folder`;
const INSIDE = `${COLLECTION}_inside`;
const backoffice = e2eConfig !== 'proxy-directus';

let api: AdminApi;
let source: APIRequestContext;

const sourceCall = (method: 'POST' | 'DELETE', path: string, data?: unknown) =>
	source.fetch(`${SOURCE_API}${path}`, {
		method,
		headers: { authorization: `Bearer ${SOURCE_TOKEN}` },
		...(data ? { data } : {}),
	});

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	source = await playwright.request.newContext();
	if (!backoffice) return;

	for (const [path, data] of [
		[
			'/collections',
			{
				collection: COLLECTION,
				meta: { icon: 'sync' },
				schema: {},
				fields: [
					{
						field: 'id',
						type: 'integer',
						meta: { hidden: true },
						schema: { is_primary_key: true, has_auto_increment: true },
					},
				],
			},
		],
		['/flows', { id: FLOW.id, name: FLOW.name, icon: 'bolt', status: 'active', trigger: 'manual', options: {} }],
	] as const) {
		const response = await sourceCall('POST', path, data);
		expect(response.ok(), `${path}: ${await response.text()}`).toBe(true);
	}
});

test.afterAll(async () => {
	if (!backoffice) return;

	for (const id of [FLOW.id, LOCAL_FLOW.id]) await api.call('DELETE', `/flows/${id}`).catch(() => undefined);
	for (const name of [COLLECTION, INSIDE, FOLDER]) {
		await api.call('DELETE', `/collections/${name}`).catch(() => undefined);
	}
	await sourceCall('DELETE', `/flows/${FLOW.id}`).catch(() => undefined);
	await sourceCall('DELETE', `/collections/${COLLECTION}`).catch(() => undefined);
});

async function open(page: Page) {
	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
	await page.goto('/admin/settings/sync');
}

async function compare(page: Page) {
	await page.getByLabel('Source URL').fill(SOURCE_IN_DOCKER);
	await page.getByLabel('Admin token of the source').fill(SOURCE_TOKEN);
	await page.getByRole('button', { name: 'Compare', exact: true }).click();
	await compared(page);
}

/** The comparison is on screen: the form gave way to the line that names the source. */
async function compared(page: Page) {
	await expect(page.getByTestId('sync-source-summary')).toContainText('Source: Backoffice', { timeout: 30_000 });
	await expect(page.getByRole('button', { name: 'Change source' })).toBeFocused();
}

async function scan(page: Page) {
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('main')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test('no Environment Sync entry and a not-found page when the API is Directus (proxy-directus)', async ({ page }) => {
	test.skip(backoffice, 'the page exists at Backoffice only');

	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
	await page.goto('/admin/settings/data-model');
	await expect(page.getByRole('heading', { level: 1, name: 'Data Model' })).toBeVisible();
	// Below `xl` the sub-menu is in the closed drawer; the row must not exist at any width.
	await expect(page.locator('a[href$="/settings/sync"]')).toHaveCount(0);

	await page.goto('/admin/settings/sync');
	await expect(page.getByLabel('Admin token of the source')).toHaveCount(0);

	// D-214.2: nor the export page.
	await page.goto('/admin/settings/sync/export');
	await expect(page.getByText('Groups to export')).toHaveCount(0);
});

test('compare, tick a flow and a collection, confirm, and find them in the target; reload empties the form', async ({
	page,
}) => {
	test.skip(!backoffice, 'the page exists at Backoffice only');
	test.setTimeout(120_000);

	await open(page);
	await expect(page.getByRole('heading', { level: 1, name: 'Environment Sync' })).toBeVisible();
	await compare(page);
	await expect(page.getByLabel('Admin token of the source')).toHaveCount(0);

	// The row opens under itself (no dialog); the scan below reads the page with it open.
	const flowRow = page.getByTestId('sync-row').filter({ hasText: FLOW.name });
	await flowRow.getByRole('button', { expanded: false }).click();
	await expect(flowRow.getByText('Only at the source. Ticking it creates it here.')).toBeVisible();

	await page.getByRole('checkbox', { name: `Select ${FLOW.name}` }).click();
	await page.getByRole('checkbox', { name: `Select ${COLLECTION}` }).click();
	expect(await scan(page)).toEqual([]);

	await page.getByRole('button', { name: /Apply \(2\)/ }).click();
	const dialog = page.getByRole('dialog', { name: 'Apply environment sync?' });
	await expect(dialog).toBeVisible();
	await expect(dialog).toContainText('These flows are active and start running here at once');
	await expect(dialog).toContainText(FLOW.name);
	await dialog.getByRole('button', { name: 'Apply', exact: true }).click();

	// The result heading (the toast says "Environment sync applied").
	await expect(page.getByRole('heading', { name: 'Applied', exact: true })).toBeVisible({ timeout: 60_000 });
	expect(await api.call('GET', `/flows/${FLOW.id}`)).toMatchObject({ name: FLOW.name });
	expect(await api.call('GET', `/collections/${COLLECTION}`)).toMatchObject({ collection: COLLECTION });

	await page.reload();
	await expect(page.getByLabel('Source URL')).toHaveValue('');
	await expect(page.getByLabel('Admin token of the source')).toHaveValue('');
});

test('a ticked delete is named in the confirm dialog with a danger button and is gone after the apply', async ({
	page,
}) => {
	test.skip(!backoffice, 'the page exists at Backoffice only');
	test.setTimeout(120_000);

	await api.call('POST', '/flows', {
		data: { id: LOCAL_FLOW.id, name: LOCAL_FLOW.name, status: 'inactive', trigger: 'manual', options: {} },
	});

	await open(page);
	await compare(page);
	await page.getByRole('checkbox', { name: `Select ${LOCAL_FLOW.name}` }).click();
	await page.getByRole('button', { name: /Apply \(1\)/ }).click();

	const dialog = page.getByRole('dialog', { name: 'Apply environment sync?' });
	await expect(dialog).toContainText('Deleted here');
	await expect(dialog).toContainText(LOCAL_FLOW.name);
	await expect(dialog).toContainText('Deletes cannot be undone.');
	await dialog.getByRole('button', { name: 'Apply', exact: true }).click();

	// The result heading (the toast says "Environment sync applied").
	await expect(page.getByRole('heading', { name: 'Applied', exact: true })).toBeVisible({ timeout: 60_000 });
	await expect(api.call('GET', `/flows/${LOCAL_FLOW.id}`)).rejects.toThrow();
});

test('D-214.2: this environment exports to a JSON file; an export file of the source compares without a URL', async ({
	page,
}, testInfo) => {
	test.skip(!backoffice, 'the page exists at Backoffice only');
	test.setTimeout(120_000);

	await open(page);
	await page.getByRole('link', { name: 'Export this environment' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Export this environment' })).toBeVisible();
	expect(await scan(page)).toEqual([]);
	// Only the flows: the file holds that group alone.
	for (const name of ['Data model', 'Roles and permissions', 'Settings', 'Translations', 'Presets']) {
		await page.getByRole('checkbox', { name, exact: true }).click();
	}
	for (const name of ['Dashboards', 'Indexes', 'Folders', 'Extensions', 'Custom APIs']) {
		await page.getByRole('checkbox', { name, exact: true }).click();
	}
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export', exact: true }).click();
	const exported = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
	expect(exported.data.info.backoffice).toBeTruthy();
	expect(Object.keys(exported.data.state)).toEqual(['flows']);
	await page.goto('/admin/settings/sync');

	// The file of the source, read as an admin there would save it.
	const state = await source.get(`${SOURCE_API}/backoffice/sync/state`, {
		headers: { authorization: `Bearer ${SOURCE_TOKEN}` },
	});
	const file = testInfo.outputPath('source.json');
	writeFileSync(file, await state.body());

	await page.getByRole('radio', { name: 'Export file' }).click();
	await expect(page.getByLabel('Source URL')).toHaveCount(0);
	expect(await scan(page)).toEqual([]);
	await page.getByTestId('sync-file-input').setInputFiles(file);
	await expect(page.getByTestId('sync-file-name')).toHaveText('source.json');
	// The groups to compare follow the file (all ten here).
	await expect(page.getByRole('checkbox', { name: 'Folders', exact: true })).toBeChecked();
	await page.getByRole('button', { name: 'Compare', exact: true }).click();
	await compared(page);
	await expect(page.getByTestId('sync-source-summary')).toContainText('source.json');

	// The form comes back with the file choice kept.
	await page.getByRole('button', { name: 'Change source' }).click();
	await page.getByTestId('sync-file-input').setInputFiles({
		name: 'other.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{"rows":[]}'),
	});
	await page.getByRole('button', { name: 'Compare', exact: true }).click();
	await expect(page.getByText('The file is not an environment export.')).toBeVisible();
});

test('D-214.3: an export of chosen collections; its file compares those collections only and the page names them', async ({
	page,
}, testInfo) => {
	test.skip(!backoffice, 'the page exists at Backoffice only');
	test.setTimeout(120_000);

	// The collection is here since the apply of the first test.
	await open(page);
	await page.getByRole('link', { name: 'Export this environment' }).click();
	await page.getByRole('radio', { name: 'Only the chosen collections' }).click();
	const exportButton = page.getByRole('button', { name: 'Export', exact: true });
	await expect(exportButton).toBeDisabled();

	const picker = page.getByTestId('sync-collection-picker');
	await picker.getByRole('searchbox', { name: 'Search collections' }).fill(COLLECTION);
	await picker.getByRole('checkbox', { name: COLLECTION }).click();
	await expect(picker.getByTestId('sync-picked')).toContainText('1 of ');
	expect(await scan(page)).toEqual([]);

	const download = page.waitForEvent('download');
	await exportButton.click();
	const file = testInfo.outputPath('partial.json');
	await (await download).saveAs(file);
	const { state } = JSON.parse(readFileSync(file, 'utf8')).data;
	expect(state.schema).toBeUndefined();
	expect(state.schema_partial.scope).toEqual([COLLECTION]);
	expect(state.schema_partial.collections.map((row: { collection: string }) => row.collection)).toEqual([COLLECTION]);

	// The collection changes here after the export, so the comparison has a row to show.
	await api.call('PATCH', `/collections/${COLLECTION}`, { data: { meta: { note: 'changed after the export' } } });

	// Compared by that file: the data model is about that collection only, so the other collections of this environment
	// are not rows that a tick would delete.
	await page.goto('/admin/settings/sync');
	await page.getByRole('radio', { name: 'Export file' }).click();
	await page.getByTestId('sync-file-input').setInputFiles(file);
	await expect(page.getByRole('checkbox', { name: 'Data model', exact: true })).toBeChecked();
	await page.getByRole('button', { name: 'Compare', exact: true }).click();
	await compared(page);

	const card = page.getByTestId('sync-group').filter({ hasText: 'Data model' });
	await expect(card.getByTestId('sync-scope')).toHaveText(
		`Compared only the collections in the file (1): ${COLLECTION}`,
	);
	await expect(card.getByText(COLLECTION).first()).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Different (1)' })).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Only here (0)' })).toBeVisible();
	expect(await scan(page)).toEqual([]);
});

test('the collections of an export: a folder takes what is inside along; the notice says why; Deselect All', async ({
	page,
}) => {
	test.skip(!backoffice, 'the page exists at Backoffice only');

	await api.call('POST', '/collections', { data: { collection: FOLDER, meta: { icon: 'folder' }, schema: null } });
	await api.call('POST', '/collections', {
		data: { collection: INSIDE, meta: { icon: 'sync', group: FOLDER }, schema: {} },
	});

	await open(page);
	await page.goto('/admin/settings/sync/export');
	await page.getByRole('radio', { name: 'Only the chosen collections' }).click();
	const picker = page.getByTestId('sync-collection-picker');
	const picked = picker.getByTestId('sync-picked');
	const related = picker.getByTestId('sync-related');
	const clear = picker.getByRole('button', { name: 'Deselect All' });
	const folder = picker.getByRole('checkbox', { name: FOLDER });
	const inside = picker.getByRole('checkbox', { name: INSIDE });
	await expect(clear).toBeDisabled();

	await folder.click();
	await expect(inside).toBeChecked();
	await expect(picked).toContainText('2 of ');
	await expect(related).toHaveCount(0);
	await inside.click();
	await expect(folder).toBeChecked();
	await expect(picked).toContainText('1 of ');

	await clear.click();
	await expect(folder).not.toBeChecked();
	await expect(picked).toContainText('0 of ');
	await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeDisabled();

	// Ticked alone, the collection still needs its folder: the notice names both, and goes with the last tick.
	await inside.click();
	await expect(related).toContainText(`${FOLDER} (linked to ${INSIDE})`);
	expect(await scan(page)).toEqual([]);
	await inside.click();
	await expect(related).toHaveCount(0);
});
