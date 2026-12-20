// Spec 042 (FR-070, contracts/tests.md "E2E", recipe Q-60): Settings > Custom APIs. At proxy-api (the API is Backoffice
// with the flag on) an admin creates a GET endpoint with one path parameter, runs the statement being edited and sees
// the rows, saves it and calls /api/...; creates a POST endpoint with a two-statement script and calls it (a syntax
// hint shows while a statement is broken); a save error shows under
// its control; deletes; axe is clean in light and dark. At proxy-directus (Directus) and cors (Backoffice with the flag
// off, profile-web-cors.env) there is no row and the route is the Settings not-found page. The table and endpoints of a
// run are created for it and removed in afterAll.
import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, e2eConfig } from './helpers/config.js';
import { moduleNavigation } from './helpers/layout.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const ENABLED = e2eConfig === 'proxy-api';
const run = Date.now().toString(36);
const TABLE = `web_e2e_capi_${run}`;
const BASE = `/web-e2e-${run}`;

let api: AdminApi;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	if (!ENABLED) return;

	await api.call('POST', '/collections', {
		data: {
			collection: TABLE,
			schema: {},
			meta: { hidden: true },
			fields: [
				{
					field: 'id',
					type: 'integer',
					meta: { hidden: true },
					schema: { is_primary_key: true, has_auto_increment: true },
				},
				{ field: 'name', type: 'string', meta: { interface: 'input' } },
			],
		},
	});
	await api.call('POST', `/items/${TABLE}`, { data: { name: 'alpha' } });
});

test.afterAll(async () => {
	if (!ENABLED) return;

	const left = await api
		.call<{ id: string; path: string }[]>('GET', '/backoffice/custom-apis?fields=id,path&limit=-1')
		.catch(() => []);
	for (const row of left.filter((r) => r.path.startsWith(BASE))) {
		await api.call('DELETE', `/backoffice/custom-apis/${row.id}`).catch(() => undefined);
	}
	await api.call('DELETE', `/collections/${TABLE}`).catch(() => undefined);
});

async function signIn(page: Page) {
	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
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

async function choose(page: Page, scope: Locator, label: string, option: string) {
	await scope.getByRole('combobox', { name: label }).click();
	await page.getByRole('option', { name: new RegExp(`^\\s*${option}\\b`) }).click();
}

/** Replaces the text of the CodeMirror editor (the nth one in `scope`). */
async function writeSql(scope: Locator, sql: string, nth = 0) {
	const editor = scope.locator('.CodeMirror').nth(nth);
	await editor.click();
	await editor.page().keyboard.press('ControlOrMeta+A');
	await editor.page().keyboard.insertText(sql);
}

test('no Custom APIs row and a not-found page (proxy-directus: Directus; cors: flag off)', async ({
	page,
	apiRequests,
}) => {
	test.skip(ENABLED, 'the flag is on at proxy-api');

	await signIn(page);
	await page.goto('/admin/settings/data-model');
	await expect(page.getByRole('heading', { level: 1, name: 'Data Model' })).toBeVisible();
	await expect(page.locator('a[href$="/settings/custom-apis"]')).toHaveCount(0);

	await page.goto('/admin/settings/custom-apis');
	await expect(page.getByRole('heading', { name: 'Page Not Found' }).first()).toBeVisible();
	await expect(page.getByRole('table')).toHaveCount(0);
	// Only the probe reads the route.
	expect(apiRequests.filter((r) => r.path.startsWith('/backoffice/custom-apis') && r.method !== 'GET')).toEqual([]);
});

test('GET: create with a path parameter, test run rows, save, call /api; a save error under its control', async ({
	page,
}) => {
	test.skip(!ENABLED, 'Backoffice with the flag on only');

	await signIn(page);
	await page.goto('/admin/settings/data-model');
	await (await moduleNavigation(page)).getByRole('link', { name: 'Custom APIs' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Custom APIs' })).toBeVisible();
	await page.goto('/admin/settings/custom-apis/+');
	await expect(page.getByRole('heading', { level: 1, name: 'Create Custom API' })).toBeVisible();

	const main = page.locator('main');
	const endpoint = main.locator('section').filter({ has: page.getByRole('heading', { name: 'Endpoint' }) });
	await endpoint.getByRole('textbox', { name: 'Name' }).fill('E2E read');
	await endpoint.getByRole('textbox', { name: 'Path' }).fill(`${BASE}/items/:id`);

	await main.getByRole('button', { name: 'Add Parameter' }).click();
	const param = main.getByRole('group', { name: /^Parameter 1/ });
	await param.getByRole('textbox', { name: 'Name' }).fill('id');
	await choose(page, param, 'Location', 'path');
	await choose(page, param, 'Type', 'integer');

	const sql = main.locator('section').filter({ has: page.getByRole('heading', { name: 'SQL Statement' }) });
	await writeSql(sql, `select id, name from ${TABLE} where id = :id`);

	// Test run: the statement being edited, not saved.
	const testRun = main.locator('section').filter({ has: page.getByRole('heading', { name: 'Test Run' }) });
	await testRun.getByRole('textbox', { name: 'id' }).fill('1');
	await testRun.getByRole('button', { name: 'Run' }).click();
	await expect(testRun.getByRole('status')).toHaveText(/^1 rows · \d+ ms$/);
	await expect(
		testRun.getByRole('region', { name: 'Test run results' }).getByRole('cell', { name: 'alpha' }),
	).toBeVisible();

	expect(await scan(page), 'light').toEqual([]);
	await page.evaluate(() => document.documentElement.classList.add('dark'));
	expect(await scan(page), 'dark').toEqual([]);
	await page.evaluate(() => document.documentElement.classList.remove('dark'));

	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/admin\/settings\/custom-apis$/);
	await expect(main.getByRole('row', { name: new RegExp(`E2E read .*/api${BASE}/items/:id`) })).toBeVisible();

	expect(await api.call('GET', `/api${BASE}/items/1`)).toEqual([{ id: 1, name: 'alpha' }]);

	// The same method and path again: the server error shows under Path.
	await page.goto('/admin/settings/custom-apis/+');
	await endpoint.getByRole('textbox', { name: 'Name' }).fill('E2E twin');
	await endpoint.getByRole('textbox', { name: 'Path' }).fill(`${BASE}/items/:id`);
	await main.getByRole('button', { name: 'Add Parameter' }).click();
	await param.getByRole('textbox', { name: 'Name' }).fill('id');
	await choose(page, param, 'Location', 'path');
	await writeSql(sql, 'select :id as id');
	await page.getByRole('button', { name: 'Save' }).click();
	const path = endpoint.getByRole('textbox', { name: 'Path' });
	await expect(path).toHaveAttribute('aria-invalid', 'true');
	await expect(endpoint).toContainText(/already uses (this path|a path of the same shape)/);
	await expect(main.locator('.summary')).toBeFocused();
});

test('POST: a script of two statements in one transaction, called with a body; then deleted', async ({ page }) => {
	test.skip(!ENABLED, 'Backoffice with the flag on only');

	await signIn(page);
	await page.goto('/admin/settings/custom-apis/+');
	const main = page.locator('main');
	const endpoint = main.locator('section').filter({ has: page.getByRole('heading', { name: 'Endpoint' }) });
	await endpoint.getByRole('textbox', { name: 'Name' }).fill('E2E add');
	await choose(page, endpoint, 'Method', 'POST');
	await endpoint.getByRole('textbox', { name: 'Path' }).fill(`${BASE}/items`);

	await main.getByRole('button', { name: 'Add Parameter' }).click();
	const param = main.getByRole('group', { name: /^Parameter 1/ });
	await param.getByRole('textbox', { name: 'Name' }).fill('name');
	await choose(page, param, 'Location', 'body');
	await param.getByRole('switch', { name: 'Required' }).click();

	const statements = main.locator('section').filter({ has: page.getByRole('heading', { name: 'SQL Statements' }) });
	// A broken statement shows the parser hint (a warning: Save stays open); the fixed script clears it.
	await writeSql(statements, `insert into ${TABLE} (name) values (:name);\nselect name frm ${TABLE}`);
	await expect(statements).toContainText(/Possible syntax error at line 2/);
	await writeSql(
		statements,
		`insert into ${TABLE} (name) values (:name);\nselect name from ${TABLE} where name = :name`,
	);
	await expect(statements).not.toContainText(/Possible syntax error/);

	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/admin\/settings\/custom-apis$/);

	expect(await api.call('POST', `/api${BASE}/items`, { data: { name: 'beta' } })).toEqual([{ name: 'beta' }]);
	expect(await api.call('GET', `/items/${TABLE}?filter[name][_eq]=beta&fields=name`)).toEqual([{ name: 'beta' }]);

	await main.getByRole('row', { name: /E2E add/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'E2E add' })).toBeVisible();
	await page.getByRole('button', { name: 'Delete' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
	await expect(page).toHaveURL(/\/admin\/settings\/custom-apis$/);
	await expect(main.getByRole('row', { name: /E2E add/ })).toHaveCount(0);
});
