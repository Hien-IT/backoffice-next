// Spec 043 (contracts/tests.md "E2E"): the Backoffice layouts of the Content module, on a collection made for the run
// through the API of the configuration. They use only routes both APIs have, so the steps are the same in the three
// configurations. The last test measures the Directus app with such a preset (D-239.1).
import { randomBytes } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, e2eConfig } from './helpers/config.js';
import { chooseLayout, clearAdminPresets, openCollection, openLayoutOptions } from './helpers/content.js';
import { goto, layoutOption, onDirectusApp, openSidebarSection, sidebar } from './helpers/directus-app.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const TREE = `bo_e2e_tree_${randomBytes(3).toString('hex')}`;
const LINKS = `${TREE}_links`;

type Row = { id: number; title: string; parent: number | null; sort: number };

/** Two roots with children, one of them three levels deep, and a root without children. */
const ROWS: [id: number, title: string, parent: number | null, sort: number][] = [
	[1, 'Company', null, 1],
	[2, 'Engineering', 1, 1],
	[3, 'Platform', 2, 1],
	[4, 'Mobile', 2, 2],
	[5, 'Sales', 1, 2],
	[6, 'Partners', null, 2],
	[7, 'North', 6, 1],
	[8, 'South', 6, 2],
	[9, 'Archive', null, 3],
];

let api: AdminApi;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());

	const id = {
		field: 'id',
		type: 'integer',
		meta: { hidden: true },
		schema: { is_primary_key: true, has_auto_increment: true },
	};

	await api.call('POST', '/collections', {
		data: {
			collection: TREE,
			schema: {},
			meta: { display_template: '{{title}}', sort_field: 'sort' },
			fields: [
				id,
				{
					field: 'title',
					type: 'string',
					meta: { interface: 'input', required: true },
					schema: { is_nullable: false },
				},
				{ field: 'parent', type: 'integer', meta: { interface: 'select-dropdown-m2o', special: ['m2o'] }, schema: {} },
				{ field: 'sort', type: 'integer', meta: { interface: 'input', hidden: true }, schema: {} },
				{ field: 'start', type: 'date', meta: { interface: 'datetime' }, schema: {} },
				{ field: 'end', type: 'date', meta: { interface: 'datetime' }, schema: {} },
				{ field: 'color', type: 'string', meta: { interface: 'select-color', display: 'color' }, schema: {} },
			],
		},
	});
	await api.call('POST', '/relations', { data: { collection: TREE, field: 'parent', related_collection: TREE } });

	await api.call('POST', '/collections', {
		data: {
			collection: LINKS,
			schema: {},
			meta: {},
			fields: [
				id,
				{
					field: 'target',
					type: 'integer',
					meta: { interface: 'select-dropdown-m2o', special: ['m2o'], options: { template: '{{title}}' } },
					schema: {},
				},
			],
		},
	});
	await api.call('POST', '/relations', { data: { collection: LINKS, field: 'target', related_collection: TREE } });
});

test.beforeEach(async () => {
	await api.call('DELETE', `/items/${TREE}`, { data: { query: { filter: { id: { _nnull: true } }, limit: -1 } } });
	await api.call('POST', `/items/${TREE}`, {
		data: ROWS.map(([id, title, parent, sort]) => ({ id, title, parent, sort })),
	});
	await clearAdminPresets(api, TREE);
	await resetLastPage(api);
});

test.afterAll(async () => {
	await clearAdminPresets(api, TREE).catch(() => undefined);
	await api.call('DELETE', `/collections/${LINKS}`);
	// Both APIs answer 500 to the delete of a collection with a relation to itself: the parent field goes first.
	await api.call('DELETE', `/fields/${TREE}/parent`);
	await api.call('DELETE', `/collections/${TREE}`);
});

const row = (id: number) => api.call<Row>('GET', `/items/${TREE}/${id}?fields=id,title,parent,sort`);

const me = async () => (await api.call<{ id: string }>('GET', '/users/me?fields=id')).id;

const presets = () =>
	api.call<{ id: number; layout: string; user: string | null; layout_options: any }[]>(
		'GET',
		`/presets?limit=-1&filter[collection][_eq]=${TREE}&filter[bookmark][_null]=true&sort=id`,
	);

async function signIn(page: Page) {
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(/\/admin\/(?!login)/);
}

const treeOf = (page: Page | Locator) => page.locator('[data-layout="bo-tree"]');
const titles = (scope: Page | Locator) => treeOf(scope).locator('.tree-title');

/** Opens the collection in the Tree layout from a preset. */
async function openTree(page: Page) {
	await api.call('POST', '/presets', { data: { collection: TREE, layout: 'bo-tree', user: await me() } });
	await api.call('POST', '/utils/cache/clear');
	await signIn(page);
	await openCollection(page, TREE);
	await expect(titles(page)).toHaveText(['Company', 'Partners', 'Archive']);
}

async function rowMenu(page: Page, title: string, item: string) {
	await page.getByRole('button', { name: `Options for ${title}`, exact: true }).click();
	await page.getByRole('menuitem', { name: item }).click();
}

test('Tree: choose the layout, open an item, move by the menu; the preset stays @core', async ({ page }, testInfo) => {
	await signIn(page);
	await openCollection(page, TREE);
	const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/presets'));
	await chooseLayout(page, 'Tree');
	await saved;
	await page.keyboard.press('Escape');

	await expect(titles(page)).toHaveText(['Company', 'Partners', 'Archive']);
	await expect(page.getByText('9 Items', { exact: true })).toBeAttached();
	await page.getByRole('button', { name: 'Expand Company' }).click();
	await expect(titles(page)).toHaveText(['Company', 'Engineering', 'Sales', 'Partners', 'Archive']);

	const patched = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().endsWith(`/items/${TREE}`));
	await rowMenu(page, 'Archive', 'Indent');
	expect((await patched).postDataJSON()).toEqual([{ id: 9, parent: 6 }]);
	await expect(titles(page)).toHaveText(['Company', 'Engineering', 'Sales', 'Partners', 'North', 'South', 'Archive']);
	await expect(page.getByRole('button', { name: 'Options for Archive', exact: true })).toBeFocused();
	expect(await row(9)).toMatchObject({ parent: 6 });

	await rowMenu(page, 'Sales', 'Move up');
	await expect(titles(page)).toHaveText(['Company', 'Sales', 'Engineering', 'Partners', 'North', 'South', 'Archive']);
	await expect.poll(async () => (await row(5)).sort).toBe(1);
	expect((await row(2)).sort).toBe(2);

	if (testInfo.project.name.endsWith('-768')) {
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	}

	await page.reload();
	await expect(titles(page)).toHaveText(['Company', 'Partners']);
	expect(await presets()).toMatchObject([{ layout: 'bo-tree' }]);
});

test('Tree: "Move into…" picks the new parent in the item drawer, which is a tree to select from', async ({ page }) => {
	await openTree(page);
	await rowMenu(page, 'Archive', 'Move into…');

	const drawer = page.getByRole('dialog', { name: /Select Item/ });
	await expect(titles(drawer)).toHaveText(['Company', 'Partners', 'Archive']);
	await expect(drawer.locator('.drag-handle, .row-menu')).toHaveCount(0);
	await drawer.getByRole('button', { name: 'Expand Company' }).click();
	await drawer.getByRole('button', { name: 'Sales', exact: true }).click();
	await expect(drawer.getByRole('checkbox', { name: 'Select Sales' })).toBeChecked();
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();

	await expect.poll(async () => (await row(9)).parent).toBe(5);
	await expect(titles(page)).toHaveText(['Company', 'Partners']);

	// An item cannot go under its own descendant, also when that one is not loaded in the tree.
	await rowMenu(page, 'Company', 'Move into…');
	await drawer.getByRole('button', { name: 'Expand Company' }).click();
	await drawer.getByRole('button', { name: 'Engineering', exact: true }).click();
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('This item cannot be moved there')).toBeVisible();
	expect((await row(1)).parent).toBeNull();
});

test('Tree: drag an item between two children of another parent', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium');
	await openTree(page);
	await page.getByRole('button', { name: 'Expand Partners' }).click();
	await expect(titles(page)).toHaveText(['Company', 'Partners', 'North', 'South', 'Archive']);

	const handle = (await page.locator('li[data-row-key="9"] .drag-handle').boundingBox())!;
	const south = (await page.locator('li[data-row-key="8"]').boundingBox())!;
	const from = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();

	// Up to the top of South, the place between North and South. The rows slide for 150 ms, so the pointer waits.
	for (let step = 1; step <= 20; step++) {
		await page.mouse.move(from.x + 4 * step, from.y + ((south.y + 14 - from.y) * step) / 20);
		await page.waitForTimeout(40);
	}

	await page.waitForTimeout(200);
	await page.mouse.up();
	await expect(titles(page)).toHaveText(['Company', 'Partners', 'North', 'Archive', 'South']);
	await expect.poll(() => row(9)).toMatchObject({ parent: 6, sort: 2 });
	expect(await row(8)).toMatchObject({ parent: 6, sort: 3 });
});

test('Tree: a search shows a flat list and clearing it the tree', async ({ page }) => {
	await openTree(page);
	const search = page.getByRole('searchbox').or(page.getByPlaceholder('Search Items...')).first();
	if (!(await search.isVisible())) await page.getByRole('button', { name: 'Search', exact: true }).first().click();
	await search.fill('or');

	await expect(page.getByText('The tree is off while a search or filter is active.')).toBeVisible();
	await expect(titles(page)).toHaveCount(2);
	expect((await titles(page).allTextContents()).map((title) => title.trim()).sort()).toEqual(['North', 'Platform']);
	await expect(page.locator('.drag-handle, .row-menu')).toHaveCount(0);

	await search.fill('');
	await expect(titles(page)).toHaveText(['Company', 'Partners', 'Archive']);
});

test('the drawer of a relational field shows the tree of the preset and selects an item', async ({ page }) => {
	await openTree(page);
	await page.goto(`/admin/content/${LINKS}/+`);
	await page.locator('[data-field="target"]').getByText('Select an item').first().click();

	const drawer = page.getByRole('dialog', { name: /Select Item/ });
	await drawer.getByRole('button', { name: 'Partners', exact: true }).click();
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.locator('[data-field="target"]')).toContainText('Partners');
});

test('Timeline: choose the fields, bars and a milestone, another period, the table by keyboard @core', async ({
	page,
}) => {
	const day = (offset: number) => {
		const date = new Date();
		date.setDate(date.getDate() + offset);
		return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
	};

	await api.call('PATCH', `/items/${TREE}`, {
		data: [
			{ id: 1, start: day(-800), end: day(1200) },
			{ id: 2, start: day(20), end: day(80), color: '#12B76A' },
			{ id: 3, start: day(40) },
			{ id: 4, start: day(-900), end: day(-800) },
		],
	});

	await signIn(page);
	await openCollection(page, TREE);
	await chooseLayout(page, 'Timeline');
	const layout = page.locator('[data-layout="bo-timeline"]');
	await expect(layout).toContainText('Choose the start date field');

	// By the option in the body: the page saves a choice after a short delay, so the write of the one before may come now.
	const saved = (option: string) =>
		page.waitForResponse(
			(r) =>
				r.url().includes('/presets') &&
				r.request().method() !== 'GET' &&
				(r.request().postData() ?? '').includes(option),
		);

	for (const [name, option, written] of [
		['Start Date Field', 'Start', '"startDateField":"start"'],
		['End Date Field', 'End', '"endDateField":"end"'],
		['Color Field', 'Color', '"colorField":"color"'],
	] as const) {
		await openLayoutOptions(page);
		const choice = saved(written);
		await page.getByRole('combobox', { name, exact: true }).click();
		await page.getByRole('option', { name: option, exact: true }).click();
		await choice;
	}

	await openLayoutOptions(page);
	const template = saved('"template":"{{title}}"');
	await page.getByRole('textbox', { name: 'Display Template', exact: true }).fill('{{title}}');
	await template;

	// This environment keeps cached answers after a write.
	await api.call('POST', '/utils/cache/clear');
	await page.goto(`/admin/content/${TREE}`);
	const rows = layout.locator('.timeline-title');
	await expect(rows).toHaveText(['Company', 'Engineering', 'Platform']);
	await expect(layout.locator('.apexcharts-rangebar-area')).toHaveCount(3);
	await expect(layout.locator('.apexcharts-point-annotation-marker')).toHaveCount(1);
	await expect(page.getByRole('status').filter({ hasText: 'items have no start date' })).toContainText('3 of 9');

	// The next period is kept in the preset.
	const next = saved('"viewStart":"');
	await layout.getByRole('button', { name: 'Next', exact: true }).click();
	await next;
	await expect(rows).toHaveText(['Company']);
	await api.call('POST', '/utils/cache/clear');
	await page.reload();
	await expect(rows).toHaveText(['Company']);
	await layout.getByRole('button', { name: 'Today', exact: true }).click();
	await expect(rows).toHaveCount(3);

	// The page saves a preset change after a short delay, so leaving at once would lose it.
	const table = saved('"view":"table"');
	await layout.getByRole('button', { name: 'Table', exact: true }).press('Enter');
	await table;
	const line = layout.getByRole('row').filter({ hasText: 'Platform' });
	await line.focus();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(new RegExp(`/admin/content/${TREE}/3$`));
	await page.goBack();

	// A click on a bar opens its item too.
	await layout.getByRole('button', { name: 'Chart', exact: true }).click();
	await layout.locator('.apexcharts-rangebar-area').nth(1).click();
	await expect(page).toHaveURL(new RegExp(`/admin/content/${TREE}/2$`));
});

const grid = (page: Page) => page.locator('[data-layout="bo-spreadsheet"]');
const gridRow = (page: Page, index: number) => grid(page).locator('tbody tr').nth(index);
const gridCell = (page: Page, index: number, field: string) =>
	gridRow(page, index).locator(`td[data-grid-col="${field}"]`);

/** Opens the collection in the Spreadsheet layout from a preset. */
async function openSpreadsheet(page: Page) {
	await api.call('POST', '/presets', {
		data: {
			collection: TREE,
			layout: 'bo-spreadsheet',
			layout_query: { 'bo-spreadsheet': { fields: ['title', 'color', 'parent'], sort: ['id'] } },
			user: await me(),
		},
	});
	await api.call('POST', '/utils/cache/clear');
	await signIn(page);
	await openCollection(page, TREE);
	// The nine items and the empty row for a new one.
	await expect(grid(page).locator('tbody tr')).toHaveCount(ROWS.length + 1);
}

async function typeInCell(page: Page, index: number, field: string, text: string) {
	await gridCell(page, index, field).press('Enter');
	const input = gridCell(page, index, field).getByRole('textbox');
	await expect(input).toBeFocused();
	await input.fill(text);
	await input.press('Enter');
	await expect(input).toHaveCount(0);
	await expect(gridCell(page, index, field)).toBeFocused();
}

test('Spreadsheet: edit by keyboard, a new row, one Save writes both @core', async ({ page }, testInfo) => {
	await openSpreadsheet(page);
	await typeInCell(page, 0, 'title', 'Head Office');
	await gridCell(page, 0, 'title').press('ArrowDown');
	await expect(gridCell(page, 1, 'title')).toBeFocused();
	await typeInCell(page, 1, 'title', 'Research');
	// The empty row: one click, then type.
	await gridCell(page, 9, 'title').click();
	await expect(gridCell(page, 9, 'title').getByRole('textbox')).toBeFocused();
	await page.keyboard.type('Fresh');
	await page.keyboard.press('Enter');
	await expect(grid(page).locator('tbody tr')).toHaveCount(ROWS.length + 2);
	await expect(grid(page).getByText('3 unsaved changes')).toBeVisible();
	await expect(gridCell(page, 0, 'parent')).toHaveAttribute('aria-readonly', 'true');

	if (testInfo.project.name.endsWith('-768')) {
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	}

	const writes: { method: string; body: unknown }[] = [];

	page.on('request', (request) => {
		if (['POST', 'PATCH'].includes(request.method()) && request.url().endsWith(`/items/${TREE}`)) {
			writes.push({ method: request.method(), body: request.postDataJSON() });
		}
	});

	await grid(page).getByRole('button', { name: 'Save Changes' }).click();
	await expect(page.getByText('Created 1 item')).toBeVisible();
	expect(writes).toEqual([
		{ method: 'POST', body: [{ title: 'Fresh' }] },
		{
			method: 'PATCH',
			body: [
				{ id: 1, title: 'Head Office' },
				{ id: 2, title: 'Research' },
			],
		},
	]);
	await expect(grid(page).getByRole('button', { name: 'Save Changes' })).toHaveCount(0);
	expect(await row(1)).toMatchObject({ title: 'Head Office', parent: null, sort: 1 });
	expect(await row(2)).toMatchObject({ title: 'Research', parent: 1 });
	const created = await api.call<Row[]>('GET', `/items/${TREE}?filter[title][_eq]=Fresh&fields=id,title`);
	expect(created).toHaveLength(1);
});

test('Spreadsheet: a box in each column of the empty row; a press outside keeps the value and closes the cell @core', async ({
	page,
}) => {
	await openSpreadsheet(page);
	const editor = grid(page).locator('[data-grid-editor]');
	const empty = gridRow(page, ROWS.length);
	const boxes = await empty.locator('[data-waiting]').allTextContents();
	expect(boxes.map((name) => name.trim())).toContain('Title');

	// The end of the row, which takes no focus.
	await empty.locator('[data-waiting]', { hasText: 'Title' }).click();
	await expect(editor.getByRole('textbox')).toBeFocused();
	await expect(empty.locator('[data-waiting]')).toHaveCount(boxes.length);
	await empty.locator('td').last().click();
	await expect(editor).toHaveCount(0);

	// The empty page under the table.
	await empty.locator('[data-add]').click();
	await expect(editor.getByRole('textbox')).toBeFocused();
	await page.keyboard.type('Kept');
	const { width, height } = page.viewportSize()!;
	await page.mouse.click(width - 100, height - 20);
	await expect(editor).toHaveCount(0);
	await expect(gridCell(page, ROWS.length, 'title')).toContainText('Kept');
	await expect(grid(page).getByText('1 unsaved change')).toBeVisible();
});

test('Spreadsheet: an error stays at its cell with the changes, and is saved once it is fixed', async ({ page }) => {
	await openSpreadsheet(page);
	await typeInCell(page, 0, 'title', 'Good');
	// The API refuses a second value of a unique column; the page cannot know it before.
	await api.call('PATCH', `/fields/${TREE}/title`, { data: { schema: { is_unique: true } } });

	try {
		await typeInCell(page, 1, 'title', 'Archive');
		await grid(page).getByRole('button', { name: 'Save Changes' }).click();
		await expect(grid(page).getByRole('alert')).toContainText('Nothing was saved');
		await expect(grid(page).getByRole('alert')).toBeFocused();
		await expect(gridCell(page, 1, 'title')).toHaveAttribute('aria-invalid', 'true');
		await expect(gridCell(page, 0, 'title')).not.toHaveAttribute('aria-invalid', 'true');
		expect(await row(1)).toMatchObject({ title: 'Company' });

		await grid(page).getByRole('button', { name: 'Go to the First Error' }).click();
		await expect(gridCell(page, 1, 'title')).toBeFocused();
		await typeInCell(page, 1, 'title', 'Unique');
		await grid(page).getByRole('button', { name: 'Save Changes' }).click();
		await expect(grid(page).getByRole('button', { name: 'Save Changes' })).toHaveCount(0);
		expect(await row(1)).toMatchObject({ title: 'Good' });
		expect(await row(2)).toMatchObject({ title: 'Unique' });
	} finally {
		await api.call('PATCH', `/fields/${TREE}/title`, { data: { schema: { is_unique: false } } });
	}
});

test('Spreadsheet: asks before the changes are lost; batch actions wait for Save or Discard', async ({ page }) => {
	await openSpreadsheet(page);
	await grid(page).locator('tbody').getByRole('checkbox').first().click();
	await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeEnabled();
	await typeInCell(page, 0, 'title', 'Changed');
	await expect(page.getByRole('button', { name: 'Save or discard your changes first' }).first()).toBeDisabled();

	const dialog = page.getByRole('dialog', { name: 'Unsaved Changes' });
	const openItem = () => gridRow(page, 1).getByRole('link').click();

	// An item is a path under this page.
	await openItem();
	await dialog.getByRole('button', { name: 'Keep Editing' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page).toHaveURL(new RegExp(`/admin/content/${TREE}$`));
	await expect(gridCell(page, 0, 'title')).toContainText('Changed');

	await grid(page).getByRole('columnheader', { name: /Title/ }).getByRole('button').first().click();
	await page.getByRole('menuitemradio', { name: 'Sort Descending' }).click();
	await dialog.getByRole('button', { name: 'Keep Editing' }).click();
	await expect(gridCell(page, 0, 'title')).toContainText('Changed');

	await openItem();
	await dialog.getByRole('button', { name: 'Discard Changes' }).click();
	await expect(page).toHaveURL(new RegExp(`/admin/content/${TREE}/2$`));
	expect(await row(1)).toMatchObject({ title: 'Company' });
});

test('only user collections offer the layout (D-239.2)', async ({ page }) => {
	await openTree(page);

	const options = async () => {
		await openLayoutOptions(page);
		await page.getByRole('combobox', { name: 'Layout', exact: true }).click();
		const names = await page.getByRole('option').allTextContents();
		await page.keyboard.press('Escape');
		return names.map((name) => name.trim()).join(' ');
	};

	expect(await options()).toContain('Tree');

	for (const path of ['/admin/users', '/admin/files']) {
		await page.goto(path);
		await expect(page.getByRole('main')).toBeVisible();
		const names = await options();
		expect(names).toContain('Cards');
		expect(names).not.toContain('Tree');
	}

	const [preset] = await presets();
	await page.goto(`/admin/settings/presets/${preset!.id}`);
	await expect(page.locator('[data-field="layout"]').getByRole('combobox')).toContainText('Tree');
	await expect(titles(page)).toHaveCount(0);
});

test('Directus app: a preset with this layout shows an empty page, and Table brings it back (D-239.1)', async ({
	browser,
}, testInfo) => {
	test.skip(e2eConfig !== 'proxy-directus' || testInfo.project.name !== 'chromium-1280', 'one run against Directus');
	const user = await me();
	const { role } = await api.call<{ role: string }>('GET', '/users/me?fields=role');
	const layout_options = { 'bo-tree': { parentField: 'parent' } };

	for (const scope of [{ user }, { role }, {}]) {
		const all = await presets();
		if (all.length) await api.call('DELETE', '/presets', { data: all.map(({ id }) => id) });
		await api.call('POST', '/presets', { data: { collection: TREE, layout: 'bo-tree', layout_options, ...scope } });

		await onDirectusApp(browser, async (page) => {
			await goto(page, `/content/${TREE}`);
			await expect(page.locator('layout-bo-tree')).toBeAttached();
			await expect(page.locator('main table')).toHaveCount(0);
			await openSidebarSection(page, 'Layout Options');
			await expect(sidebar(page).locator('.v-input input').first()).toHaveValue('bo-tree');

			await layoutOption(page, 'Layout', 'Table');
			await expect(page.locator('main table')).toBeVisible();
			await expect(page.locator('main').getByText('Company')).toBeVisible();
			await expect.poll(async () => (await presets()).some(({ layout }) => layout === 'tabular')).toBe(true);
		});

		// The user preset is changed; a role or global one stays and the user gets an own preset.
		const after = await presets();
		expect(after.find((preset) => preset.user === user)?.layout).toBe('tabular');

		if ('user' in scope) {
			expect(after).toHaveLength(1);
			expect(after[0]!.layout_options['bo-tree']).toEqual(layout_options['bo-tree']);
		} else {
			expect(after.map(({ layout }) => layout).sort()).toEqual(['bo-tree', 'tabular']);
		}
	}

	const left = await presets();
	await api.call('DELETE', '/presets', { data: left.map(({ id }) => id) });
});
