// D-243 (owner 2026-12-24): the app on a phone of 360 px, the smallest supported width, with touch. Its own project
// (`chromium-360`, one browser, only this spec). No page is wider than the screen and its header controls are on it; a
// finger beside a checkbox selects the row; a swipe scrolls the Kanban board and a hold picks up a card; a dashboard
// shows its tiles in one column; every page part opens inside the screen. Its own admin, so the language and the
// presets of the shared admin stay. Nothing is saved: the spec only reads the fixture set.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { flowId, FLOWS } from './helpers/flows.js';
import { dashboardId, DASHBOARDS } from './helpers/insights.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

let api: AdminApi;
let fixtures: Fixtures;
let user: TestUser;
let dashboard: string;
let flow: string;
let policy: string;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	const role = await fixtures.role(`responsive ${Date.now().toString(36)}`, { admin: true });
	user = await fixtures.user('responsive', { role, language: 'en-US' });
	dashboard = await dashboardId(api, DASHBOARDS.all);
	flow = await flowId(api, FLOWS.webhook);
	policy = (await api.call<{ id: string }[]>('GET', '/policies?filter[name][_eq]=bo-editor&fields=id&limit=1'))[0]!.id;
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

test.beforeEach(async ({ page }) => {
	await page.goto('/admin/login');
	await login(page, user);
	await expect(page).toHaveURL(/\/admin\/(?!login)/);
});

const width = (page: Page) => page.viewportSize()!.width;

/** Opens a page and waits until nothing is loading. */
async function open(page: Page, path: string) {
	await page.goto(`/admin${path}`);
	await expect(page.locator('main h1')).toBeAttached({ timeout: 15_000 });
	await page.waitForLoadState('networkidle');
}

/** The page is as wide as the screen, and no control of the page header is past its edge. */
async function expectFits(page: Page, path: string) {
	const { scrollWidth, outside } = await page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		outside: Array.from(document.querySelectorAll('header button, header a'))
			.filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth)
			.map((el) => el.getAttribute('aria-label') ?? el.textContent),
	}));
	expect({ path, scrollWidth, outside }).toEqual({ path, scrollWidth: width(page), outside: [] });
}

async function violations(page: Page) {
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const found: string[] = [];
	for (const dark of [false, true]) {
		await page.evaluate((on) => document.documentElement.classList.toggle('dark', on), dark);
		const { violations } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			// The credit line of the map library.
			.exclude('.maplibregl-ctrl-attrib')
			.analyze();
		found.push(
			...violations
				.filter((v) => v.impact === 'serious' || v.impact === 'critical')
				.map((v) => `${dark ? 'dark' : 'light'} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
		);
	}
	return found;
}

test('no page is wider than the screen', async ({ page }) => {
	for (const path of [
		'/content/bo_content',
		'/content/bo_std',
		'/content/bo_content/1',
		'/content/bo_rel/1',
		'/content/bo_std/+',
		'/files',
		'/users',
		`/users/${user.id}`,
		'/activity',
		'/insights',
		`/insights/${dashboard}`,
		'/settings/project',
		'/settings/appearance',
		'/settings/data-model',
		'/settings/data-model/bo_content',
		'/settings/roles',
		'/settings/policies',
		`/settings/policies/${policy}`,
		'/settings/password-policies/+',
		'/settings/presets',
		'/settings/translations',
		'/settings/flows',
		`/settings/flows/${flow}`,
		'/settings/extensions',
		'/settings/custom-apis/+',
		'/settings/sync',
		'/settings/sync/export',
		'/settings/status',
		'/docs/guides/content',
	]) {
		await open(page, path);
		await expectFits(page, path);
	}
});

test('the opened parts of a page stay on the screen', async ({ page }) => {
	const inside = async (name: string) => {
		const layer = page.locator('[role="dialog"]:visible, [role="menu"]:visible').last();
		await expect(layer).toBeVisible();
		await expect
			.poll(async () => {
				const box = (await layer.boundingBox())!;
				return { name, start: box.x >= 0, end: box.x + box.width <= width(page) };
			})
			.toEqual({ name, start: true, end: true });
		await expectFits(page, name);
	};

	await open(page, '/content/bo_content');
	await page.getByRole('main').getByRole('button', { name: 'Search', exact: true }).tap();
	await expectFits(page, 'search');
	await expect(page.getByRole('main').getByRole('link', { name: 'Create Item' })).toBeInViewport({ ratio: 1 });
	await page.getByRole('button', { name: 'Open navigation', exact: true }).tap();
	await inside('navigation');

	await open(page, '/content/bo_content/1');
	await page.getByRole('button', { name: 'Open sidebar', exact: true }).tap();
	await inside('detail panel');
	await page.keyboard.press('Escape');
	await page.getByRole('main').getByRole('button', { name: 'Delete', exact: false }).first().tap();
	await inside('delete dialog');

	// Spec 045: the keyword and the filter of the Flows page.
	await open(page, '/settings/flows');
	await page.getByRole('main').getByRole('button', { name: 'Search', exact: true }).tap();
	await page.getByRole('searchbox', { name: 'Search Flow...' }).fill('bo');
	await expectFits(page, 'flows search');
	await expect(page.getByRole('main').getByRole('button', { name: 'Create Flow' })).toBeInViewport({ ratio: 1 });
	await page.getByRole('main').getByRole('button', { name: 'Filter', exact: true }).tap();
	await page.getByRole('button', { name: 'Add Filter' }).tap();
	await page.getByRole('treeitem', { name: 'Trigger', exact: true }).tap();
	await inside('flows filter');
	await page.keyboard.press('Escape');

	await open(page, `/settings/policies/${policy}`);
	await page.locator('[data-permissions-matrix] tbody td button').first().tap();
	await inside('permission menu');
});

test('a finger beside a checkbox selects the row (40 px)', async ({ page }) => {
	await open(page, '/content/bo_std');
	const checkbox = page.getByRole('main').getByRole('row').nth(1).getByRole('checkbox');
	const box = (await checkbox.boundingBox())!;

	await page.touchscreen.tap(box.x - 8, box.y + box.height / 2);
	await expect(checkbox).toBeChecked();
	await page.touchscreen.tap(box.x + box.width / 2, box.y - 8);
	await expect(checkbox).not.toBeChecked();
});

test('dashboard: one column in reading order; edit mode shows the saved grid', async ({ page }) => {
	await open(page, `/insights/${dashboard}`);
	const tiles = page.locator('[data-panel-id]');
	await expect(tiles).toHaveCount(11);
	const boxes = () => tiles.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));

	await expect.poll(async () => new Set((await boxes()).map((box) => box.left)).size).toBe(1);
	const stacked = await boxes();
	for (const [i, box] of stacked.entries()) {
		expect(box.right).toBeLessThanOrEqual(width(page));
		if (i > 0) expect(box.top).toBeGreaterThan(stacked[i - 1]!.bottom);
	}

	await page.getByRole('button', { name: 'Edit Panels', exact: true }).tap();
	await expect.poll(async () => new Set((await boxes()).map((box) => box.left)).size).toBeGreaterThan(1);
});

test('Kanban: a swipe scrolls the group, a hold picks up the card', async ({ page }) => {
	const preset = await api.call<{ id: number }>('POST', '/presets', {
		data: {
			collection: 'bo_content',
			user: user.id,
			layout: 'kanban',
			layout_options: { kanban: { groupField: 'status' } },
		},
	});
	await api.call('POST', '/utils/cache/clear');
	const writes: string[] = [];
	page.on('request', (request) => {
		if (request.method() === 'PATCH' && request.url().includes('/items/')) writes.push(request.url());
	});

	try {
		await open(page, '/content/bo_content');
		const card = page.locator('[data-card]').nth(2);
		const box = (await card.boundingBox())!;
		const scrolled = () => card.evaluate((el) => el.parentElement!.scrollTop);
		const dragging = () => page.locator('.sortable-ghost, .sortable-fallback').count();
		const cdp = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
			cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + 60, y }] });

		const y = box.y + 20;
		await touch('touchStart', y);
		for (let step = 1; step <= 10; step++) await touch('touchMove', y - step * 15);
		expect(await dragging()).toBe(0);
		await touch('touchEnd');
		await expect.poll(scrolled).toBeGreaterThan(50);

		await touch('touchStart', y);
		await page.waitForTimeout(450);
		await touch('touchMove', y + 12);
		await expect.poll(dragging).toBeGreaterThan(0);
		await touch('touchMove', y);
		await touch('touchEnd');
		expect(writes).toEqual([]);
	} finally {
		await api.call('DELETE', `/presets/${preset.id}`);
		await api.call('POST', '/utils/cache/clear');
	}
});

test('axe: list, item, permissions and dashboard at 360 px, light and dark', async ({ page }) => {
	for (const path of [
		'/content/bo_std',
		'/content/bo_content/1',
		`/settings/policies/${policy}`,
		`/insights/${dashboard}`,
	]) {
		await open(page, path);
		expect({ path, violations: await violations(page) }).toEqual({ path, violations: [] });
	}
});
