// Spec 040 (D-224.1, FR-029, FR-033, SC-001, SC-004, SC-009..SC-011, contracts/tests.md "E2E"): Settings > System
// Status. At proxy-api and cors (the API is Backoffice) the row follows Environment Sync, the page shows the overall
// label and nine cards with their level in words, Refresh sends one request and the read time changes, axe is clean in
// light and dark, other Settings pages never call the route; a non-admin gets the app's not-found page. At
// proxy-directus (the API is Directus) there is no row and the route is the Settings not-found page. No request to
// /backoffice/status is a probe. D-224.2 (T060): the instance table lists every Backoffice node of the environment, all
// answered, one marked as the one that answered the request; choosing another sends no request.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, e2eConfig } from './helpers/config.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { moduleNavigation } from './helpers/layout.js';
import { login, resetLastPage } from './helpers/login.js';
import { type ApiRequest, expect, test } from './helpers/requests.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';
const SECTIONS = [
	'Application',
	'Database',
	'Migrations',
	'Indexes',
	'Cache',
	'Redis',
	'Storage',
	'Extensions',
	'Flows',
];

let api: AdminApi;
let fixtures: Fixtures;
let editor: TestUser;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	editor = await fixtures.user('status-editor', { role: await fixtures.role('status', { app: true }) });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

async function signIn(page: Page, user: { email: string; password: string } = ADMIN) {
	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page, user);
	await expect(page).toHaveURL(CONTENT_URL);
}

const statusCalls = (requests: ApiRequest[]) => requests.filter((r) => r.path === '/backoffice/status');
const levels = (page: Page) => page.locator('main section[data-section] [data-level]');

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

test('no System Status row and a not-found page when the API is Directus (proxy-directus)', async ({
	page,
	apiRequests,
}) => {
	test.skip(BACKOFFICE_API, 'the page exists at Backoffice only');

	await signIn(page);
	await page.goto('/admin/settings/data-model');
	await expect(page.getByRole('heading', { level: 1, name: 'Data Model' })).toBeVisible();
	// Below `xl` the sub-menu is in the closed drawer; the row must not exist at any width.
	await expect(page.locator('a[href$="/settings/status"]')).toHaveCount(0);

	await page.goto('/admin/settings/status');
	await expect(page.getByRole('heading', { name: 'Page Not Found' }).first()).toBeVisible();
	await expect(page.getByRole('region', { name: 'Application' })).toHaveCount(0);
	expect(statusCalls(apiRequests)).toEqual([]);
});

test('the row, nine cards with words, one request per Refresh, axe in light and dark (proxy-api, cors)', async ({
	page,
	apiRequests,
}) => {
	test.skip(!BACKOFFICE_API, 'the page exists at Backoffice only');

	await signIn(page);
	await page.goto('/admin/settings/project');
	await expect((await moduleNavigation(page)).locator('a[href$="/settings/status"]')).toBeVisible();
	await page.goto('/admin/settings/data-model');
	await expect(page.getByRole('heading', { level: 1, name: 'Data Model' })).toBeVisible();
	// SC-009: only the System Status page calls the route.
	expect(statusCalls(apiRequests)).toEqual([]);

	await page.goto('/admin/settings/status');
	await expect(page.getByRole('heading', { level: 1, name: 'System Status' })).toBeVisible();
	await expect(levels(page)).toHaveCount(9, { timeout: 15_000 });
	for (const name of SECTIONS) await expect(page.getByRole('region', { name })).toBeVisible();
	for (const text of await levels(page).allTextContents()) expect(text).toMatch(/^(OK|Warning|Error)$/);

	const region = page.locator('[role="status"][data-status-region]');
	await expect(region).toContainText('Overall status');
	const readAt = (await region.textContent())!.match(/Read at .+$/)![0];
	expect(statusCalls(apiRequests)).toHaveLength(1);

	// The read time shows seconds: wait for the next one, then Refresh.
	await page.waitForTimeout(1100);
	await page.getByRole('button', { name: 'Refresh' }).click();
	await expect(region).not.toContainText(readAt);
	await expect(levels(page)).toHaveCount(9);
	expect(statusCalls(apiRequests)).toHaveLength(2);

	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.add('dark'));
	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.remove('dark'));
});

test('the instance table: every row answered, one coordinator, choosing another row sends no request (D-224.2)', async ({
	page,
	apiRequests,
}) => {
	test.skip(!BACKOFFICE_API, 'the page exists at Backoffice only');

	await signIn(page);
	await page.goto('/admin/settings/status');
	await expect(levels(page)).toHaveCount(9, { timeout: 15_000 });

	const table = page.getByRole('table', { name: 'Instances' });
	const rows = table.locator('[data-instance-row]');
	expect(await rows.count()).toBeGreaterThanOrEqual(1);
	await expect(table).not.toContainText('No answer');
	await expect(rows.filter({ hasText: 'Answered this request' })).toHaveCount(1);

	const details = page.getByRole('heading', { level: 2, name: /^Details: / });
	const pressed = table.locator('button[aria-pressed="true"]');
	await expect(pressed).toHaveCount(1);

	if ((await rows.count()) > 1) {
		// A stable locator: `[aria-pressed="false"]` would point at the previous row once this one is chosen.
		const name = (await table.locator('button[aria-pressed="false"]').first().textContent())!.trim();
		const other = table.getByRole('button', { name: `Show the details of ${name}`, exact: true });
		await other.click();
		await expect(other).toHaveAttribute('aria-pressed', 'true');
		await expect(details).toHaveText(`Details: ${name}`);
		await expect(other).toBeFocused();
	}

	expect(statusCalls(apiRequests)).toHaveLength(1);
	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.add('dark'));
	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.remove('dark'));
});

test('SC-001: the nine labels show within 3 s of opening the page (proxy-api, chromium-1280)', async ({
	page,
}, info) => {
	test.skip(e2eConfig !== 'proxy-api' || info.project.name !== 'chromium-1280', 'measured on one configuration');

	await signIn(page);
	await page.goto('/admin/settings/status');
	await expect(levels(page)).toHaveCount(9, { timeout: 15_000 });
	// Since the start of this navigation (performance.timeOrigin of the new document).
	const elapsed = await page.evaluate(() => performance.now());
	info.annotations.push({ type: 'SC-001', description: `System Status: ${Math.round(elapsed)} ms` });
	expect(elapsed).toBeLessThan(3000);
});

test('a non-admin gets the not-found page and no status request (US2)', async ({ page, apiRequests }) => {
	await signIn(page, editor);
	await expect(page.locator('a[href$="/settings/status"]')).toHaveCount(0);

	await page.goto('/admin/settings/status');
	await expect(page.getByRole('heading', { name: 'Page Not Found' }).first()).toBeVisible();
	await expect(page.getByRole('region', { name: 'Application' })).toHaveCount(0);
	expect(statusCalls(apiRequests)).toEqual([]);
});
