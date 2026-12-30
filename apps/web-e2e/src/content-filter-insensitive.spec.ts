// Spec 044 (US2, US3, US5; FR-017 to FR-023, D-250.x): the case-insensitive operators in the filter of the Content and
// Users pages (mouse and keyboard, preset and bookmark kept), in the validation and a condition of a field, and in the
// rule tabs of a permission. The collections are made per configuration through the API of the configuration. Behind
// proxy-directus the API is Directus 11.17.4: the operators are listed the same, a list request answers 400 (D-250) and
// a value that breaks the validation is saved (D-250.5).
import type { Locator, Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX, e2eConfig } from './helpers/config.js';
import { e2eName, openCollection, openItem, waitForTable } from './helpers/content.js';
import { moduleNavigation } from './helpers/layout.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const SUFFIX = e2eConfig.replace('-', '_');
const CODES = `bo_ins_${SUFFIX}`;
const ORDERS = `bo_ins_orders_${SUFFIX}`;
const DIRECTUS = e2eConfig === 'proxy-directus';
const OPERATORS = ["Doesn't contain (insensitive)", 'Equals (insensitive)', "Doesn't equal (insensitive)"];

let api: AdminApi;
let policy: string;

const q = (value: unknown) => encodeURIComponent(JSON.stringify(value));

async function drop() {
	for (const collection of [ORDERS, CODES]) {
		await api.call('DELETE', `/collections/${collection}`).catch(() => undefined);
	}
}

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	await drop();

	const id = {
		field: 'id',
		type: 'integer',
		meta: { hidden: true },
		schema: { is_primary_key: true, has_auto_increment: true },
	};

	await api.call('POST', '/collections', {
		data: {
			collection: CODES,
			schema: {},
			meta: { display_template: '{{code}}' },
			fields: [
				id,
				{ field: 'code', type: 'string', meta: { interface: 'input' } },
				{ field: 'total', type: 'integer', meta: { interface: 'input' } },
				{ field: 'country', type: 'string', meta: { interface: 'input' } },
				{
					field: 'tax_code',
					type: 'string',
					meta: {
						interface: 'input',
						hidden: true,
						conditions: [{ name: 'vn', rule: { _and: [{ country: { _ieq: 'VN' } }] }, hidden: false }],
					},
				},
			],
		},
	});

	await api.call('POST', `/items/${CODES}`, {
		data: [
			{ code: 'KH-Abc', total: 1 },
			{ code: 'kh-ABC', total: 2 },
			{ code: 'KH-xyz', total: 3 },
			{ code: null, total: 4 },
		],
	});

	await api.call('POST', '/collections', {
		data: {
			collection: ORDERS,
			schema: {},
			meta: {},
			fields: [id, { field: 'code', type: 'integer', meta: { interface: 'select-dropdown-m2o', special: ['m2o'] } }],
		},
	});

	await api.call('POST', '/relations', {
		data: { collection: ORDERS, field: 'code', related_collection: CODES, schema: {}, meta: {} },
	});

	policy = (await api.createPolicy({ name: `${DATA_PREFIX} insensitive`, icon: 'badge', app_access: true })).id;

	// Two custom permissions, so the matrix has a row for the collection.
	for (const action of ['read', 'update']) {
		await api.call('POST', '/permissions', {
			data: { policy, collection: CODES, action, fields: ['id'], permissions: {}, validation: {} },
		});
	}

	await api.call('POST', '/utils/cache/clear?system');
});

test.beforeEach(async () => {
	const presets = await api.call<{ id: number }[]>(
		'GET',
		`/presets?filter=${q({ collection: { _in: [CODES, ORDERS, 'directus_users'] }, user: { _nnull: true } })}&fields=id`,
	);
	if (presets.length) await api.call('DELETE', '/presets', { data: presets.map((p) => p.id) });
});

test.afterAll(async () => {
	await api.call('DELETE', `/policies/${policy}`).catch(() => undefined);
	await drop();
});

async function signIn(page: Page) {
	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page);
	await expect(page).toHaveURL(CONTENT_URL);
}

const rows = (page: Page) => page.getByRole('main').getByRole('table').locator('tbody tr');

/** The list request with one of the operators in its filter, and its answer. */
const answered = (page: Page, path: string, operator: string) =>
	page.waitForResponse((r) => r.url().includes(path) && decodeURIComponent(r.url()).includes(`"${operator}"`));

/** The operator button of the first rule, by the operator it shows. */
const operator = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true }).first();

async function addRule(page: Page, field: RegExp) {
	await page.getByRole('button', { name: 'Filter', exact: true }).click();
	await page.getByRole('button', { name: 'Add Filter' }).click();
	await page.getByRole('treeitem', { name: field }).first().click();
}

test('Content: equals (insensitive) finds both cases; a reload keeps the rule; doesn’t contain', async ({ page }) => {
	await signIn(page);
	await openCollection(page, CODES);
	await waitForTable(page);
	await expect(rows(page)).toHaveCount(4);

	await addRule(page, /Code$/);
	const popover = page.getByRole('dialog');
	await operator(popover, 'Contains').click();
	for (const name of OPERATORS) await expect(page.getByRole('menuitem', { name, exact: true })).toBeAttached();
	await page.getByRole('menuitem', { name: 'Equals (insensitive)', exact: true }).click();

	const saved = page.waitForRequest(
		(r) =>
			['POST', 'PATCH'].includes(r.method()) &&
			/\/presets(\/\d+)?$/.test(r.url()) &&
			JSON.stringify(r.postDataJSON()?.filter ?? '').includes('"_ieq":"kh-abc"'),
	);
	const response = answered(page, `/items/${CODES}`, '_ieq');
	await popover.getByRole('textbox', { name: 'Value' }).fill('kh-abc');
	await saved;

	if (DIRECTUS) {
		// D-250: Directus refuses the operator; the layout shows the API error and the rule can be removed.
		expect((await response).status()).toBe(400);
		await expect(page.getByRole('main')).toContainText('INVALID_QUERY');
		await popover.getByRole('button', { name: 'Delete' }).first().click();
		await expect(rows(page)).toHaveCount(4);
		return;
	}

	await expect(rows(page)).toHaveCount(2);
	// Regular expressions: a text in hasText ignores case.
	await expect(rows(page).filter({ hasText: /KH-Abc/ })).toHaveCount(1);
	await expect(rows(page).filter({ hasText: /kh-ABC/ })).toHaveCount(1);

	// FR-023: the rule opens again as it was, after a reload.
	await page.keyboard.press('Escape');
	await api.call('POST', '/utils/cache/clear');
	await page.reload();
	await waitForTable(page);
	await expect(rows(page)).toHaveCount(2);
	await page.getByRole('button', { name: 'Filter', exact: true }).click();
	await expect(operator(popover, 'Equals (insensitive)')).toBeVisible();
	await expect(popover.getByRole('textbox', { name: 'Value' })).toHaveValue('kh-abc');

	// Another operator keeps the value; an item without a code never matches.
	await operator(popover, 'Equals (insensitive)').click();
	await page.getByRole('menuitem', { name: "Doesn't contain (insensitive)", exact: true }).click();
	await expect(rows(page)).toHaveCount(1);
	await expect(rows(page).first()).toContainText('KH-xyz');
});

test('Content: a bookmark keeps the rule; opened from the tree after a reload (US2/AC4, SC-008)', async ({ page }) => {
	await signIn(page);
	await openCollection(page, CODES);
	await waitForTable(page);

	await addRule(page, /Code$/);
	const popover = page.getByRole('dialog');
	await operator(popover, 'Contains').click();
	await page.getByRole('menuitem', { name: "Doesn't equal (insensitive)", exact: true }).click();
	const filtered = answered(page, `/items/${CODES}`, '_nieq');
	await popover.getByRole('textbox', { name: 'Value' }).fill('KH-ABC');
	expect((await filtered).status()).toBe(DIRECTUS ? 400 : 200);
	await page.keyboard.press('Escape');
	await expect(popover).toHaveCount(0);

	const name = e2eName('insensitive');
	await page.getByRole('button', { name: 'Create Bookmark' }).click();
	await page.getByRole('dialog').getByRole('textbox').first().fill(name);
	await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(new RegExp(`/content/${CODES}\\?bookmark=\\d+$`));

	// Saved at both APIs (D-250.1). The page's own preset goes, so the rule can come from the bookmark only.
	await api.call('POST', '/utils/cache/clear');
	const presets = await api.call<{ id: number; bookmark: string | null; filter: unknown }[]>(
		'GET',
		`/presets?filter=${q({ collection: { _eq: CODES } })}&fields=id,bookmark,filter`,
	);
	const saved = presets.find((preset) => preset.bookmark === name);
	expect(saved?.filter).toEqual({ _and: [{ code: { _nieq: 'KH-ABC' } }] });
	const own = presets.filter((preset) => preset.bookmark === null).map((preset) => preset.id);

	await page.goto(`/admin/content/${ORDERS}`);
	await expect(page.getByRole('main')).toBeVisible();
	if (own.length) await api.call('DELETE', '/presets', { data: own });
	await api.call('POST', '/utils/cache/clear');
	await page.reload();
	await moduleNavigation(page);
	const opened = answered(page, `/items/${CODES}`, '_nieq');
	await page.getByRole('tree', { name: 'Collections' }).getByRole('link', { name }).click();
	await expect(page).toHaveURL(new RegExp(`\\?bookmark=${saved!.id}$`));
	expect((await opened).status()).toBe(DIRECTUS ? 400 : 200);

	if (DIRECTUS) {
		await expect(page.getByRole('main')).toContainText('INVALID_QUERY');
	} else {
		// Neither the two spellings of KH-ABC nor the items without a code.
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page).first()).toContainText('KH-xyz');
	}

	await page.getByRole('button', { name: 'Filter', exact: true }).click();
	await expect(operator(popover, "Doesn't equal (insensitive)")).toBeVisible();
	await expect(popover.getByRole('textbox', { name: 'Value' })).toHaveValue('KH-ABC');
});

test('Content: with the keyboard only; a number field does not list the operators', async ({ page }) => {
	await signIn(page);
	await openCollection(page, CODES);
	await waitForTable(page);

	await page.getByRole('button', { name: 'Filter', exact: true }).focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Add Filter' }).focus();
	await page.keyboard.press('Enter');
	await page.getByRole('treeitem', { name: /Code$/ }).first().focus();
	await page.keyboard.press('Enter');

	const popover = page.getByRole('dialog');
	await operator(popover, 'Contains').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('menu')).toBeVisible();
	// Contains, Doesn't contain, Contains (insensitive), Doesn't contain (insensitive).
	await page.keyboard.press('Home');
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('menuitem', { name: "Doesn't contain (insensitive)", exact: true })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(operator(popover, "Doesn't contain (insensitive)")).toBeFocused();

	const response = answered(page, `/items/${CODES}`, '_nicontains');
	await page.keyboard.press('Tab');
	await expect(popover.getByRole('textbox', { name: 'Value' })).toBeFocused();
	await page.keyboard.type('XYZ');
	expect((await response).status()).toBe(DIRECTUS ? 400 : 200);
	if (!DIRECTUS) await expect(rows(page)).toHaveCount(2);

	await popover.getByRole('button', { name: 'Delete' }).first().click();
	await page.getByRole('button', { name: 'Add Filter' }).click();
	await page
		.getByRole('treeitem', { name: /Total$/ })
		.first()
		.click();
	await operator(popover, 'Equals').click();
	await expect(page.getByRole('menuitem', { name: 'Greater than', exact: true })).toBeVisible();
	for (const name of OPERATORS) await expect(page.getByRole('menuitem', { name, exact: true })).toHaveCount(0);
});

test('Users: an e-mail typed in another case', async ({ page }) => {
	await signIn(page);
	await page.goto('/admin/users');
	await waitForTable(page);

	await addRule(page, /Email$/);
	const popover = page.getByRole('dialog');
	await operator(popover, 'Contains').click();
	await page.getByRole('menuitem', { name: 'Equals (insensitive)', exact: true }).click();
	const response = answered(page, '/users', '_ieq');
	await popover.getByRole('textbox', { name: 'Value' }).fill(ADMIN.email.toUpperCase());
	expect((await response).status()).toBe(DIRECTUS ? 400 : 200);

	if (DIRECTUS) {
		await expect(page.getByRole('main')).toContainText('INVALID_QUERY');
	} else {
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page).first()).toContainText(ADMIN.email);
	}
});

test('Data Model: the validation of a field; the item page and the item drawer show the error', async ({ page }) => {
	await signIn(page);
	await page.goto(`/admin/settings/data-model/${CODES}/country`);
	const drawer = page.getByRole('dialog', { name: new RegExp(CODES) });
	await drawer.getByRole('tab', { name: 'Validation' }).click();
	await drawer.getByRole('button', { name: 'Add Filter' }).click();
	await operator(drawer, 'Contains').click();
	await page.getByRole('menuitem', { name: 'Equals (insensitive)', exact: true }).click();
	await drawer.getByRole('textbox', { name: 'Value' }).fill('VN');
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/data-model/${CODES}$`));

	const field = await api.call<{ meta: { validation: unknown } }>('GET', `/fields/${CODES}/country`);
	expect(field.meta.validation).toEqual({ _and: [{ country: { _ieq: 'VN' } }] });

	// The item page sends the value; the API refuses it (Directus saves it, D-250.5). FR-018a: the notice at the top.
	await openItem(page, CODES, '+');
	const main = page.getByRole('main');
	await main.getByRole('textbox', { name: 'Country' }).fill('US');
	const posted = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith(`/items/${CODES}`));
	await page.getByRole('button', { name: 'Save and Quit', exact: true }).click();
	expect((await posted).status()).toBe(DIRECTUS ? 200 : 400);

	if (DIRECTUS) {
		await expect(page).toHaveURL(new RegExp(`/content/${CODES}$`));
	} else {
		await expect(main).toContainText('The following fields have invalid values:');
		await expect(main).toContainText('Country');
		await expect(main).toContainText('Value has to be VN (case-insensitive)');

		// The value in another case is saved.
		await main.getByRole('textbox', { name: 'Country' }).fill('vn');
		await page.getByRole('button', { name: 'Save and Quit', exact: true }).click();
		await expect(page).toHaveURL(new RegExp(`/content/${CODES}$`));
	}

	// The item drawer checks before anything is sent, at the field, also when the API is Directus.
	await openItem(page, ORDERS, '+');
	await page.getByRole('button', { name: 'Create Item', exact: true }).click();
	const popup = page.getByRole('dialog').last();
	await popup.getByRole('textbox', { name: 'Country' }).fill('US');
	await popup.getByRole('button', { name: /^(Save|Done)$/ }).click();
	await expect(popup).toContainText('Value has to be VN (case-insensitive)');
});

test('a condition with the operator shows and hides a field as the value changes', async ({ page }) => {
	await signIn(page);
	await openItem(page, CODES, '+');
	const main = page.getByRole('main');
	const taxCode = main.getByRole('textbox', { name: 'Tax Code' });
	await expect(taxCode).toHaveCount(0);

	await main.getByRole('textbox', { name: 'Country' }).fill('vn');
	await expect(taxCode).toBeVisible();
	await main.getByRole('textbox', { name: 'Country' }).fill('us');
	await expect(taxCode).toHaveCount(0);

	// FR-021: the rule of the condition opens in the field drawer as it was saved.
	await page.goto(`/admin/settings/data-model/${CODES}/tax_code`);
	await page
		.getByRole('dialog', { name: new RegExp(CODES) })
		.getByRole('tab', { name: 'Conditions' })
		.click();
	await page.getByRole('button', { name: /^vn/ }).first().click();
	const condition = page.getByRole('dialog').last();
	await expect(operator(condition, 'Equals (insensitive)')).toBeVisible();
	await expect(condition.getByRole('textbox', { name: 'Value' })).toHaveValue('VN');
});

test('permission: the item rule tab does not list the operators, the field validation tab does', async ({ page }) => {
	await signIn(page);
	await page.goto(`/admin/settings/policies/${policy}`);
	const row = page.locator(`[data-permissions-matrix] tr[data-collection="${CODES}"]`);

	/** Opens the detail of a permission on a tab, adds a rule on `code` and opens its operator menu. */
	async function openOperators(action: 'Read' | 'Update', tab: RegExp) {
		await row.getByRole('button', { name: new RegExp(`${action} Access$`) }).click();
		await page.getByRole('menuitem', { name: 'Use Custom' }).click();
		const drawer = page.getByRole('dialog', { name: new RegExp(`${CODES} -> ${action}`) });
		await drawer.getByRole('tab', { name: tab }).click();
		await drawer.getByRole('button', { name: /Add Filter/ }).click();
		await page
			.getByRole('dialog', { name: 'Add Filter' })
			.getByRole('treeitem', { name: /^code$/i })
			.click();
		await operator(drawer, 'Contains').click();
		await expect(page.getByRole('menuitem', { name: 'Contains (insensitive)', exact: true })).toBeVisible();
		return drawer;
	}

	const read = await openOperators('Read', /Item Permissions/);
	for (const name of OPERATORS) await expect(page.getByRole('menuitem', { name, exact: true })).toHaveCount(0);
	await page.keyboard.press('Escape');
	await read.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(read).toBeHidden();

	await openOperators('Update', /Field Validation/);
	for (const name of OPERATORS) await expect(page.getByRole('menuitem', { name, exact: true })).toBeAttached();
});
