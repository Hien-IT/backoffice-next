// Spec 041 (FR-039, SC-009, contracts/tests.md "E2E"): the type and length change of an existing field in the field
// drawer of Data Model. At proxy-api and cors: string to integer (converted values; the field list, the Content page and
// the item form read the new type without a page load), a row the database cannot convert (the error stays in the
// drawer), decimal to integer (the rounding sentence, 1.5 becomes 2), a unique field inside a composite index of spec
// 030 to bigInteger (the indexes are kept), the length down then up; at proxy-api: Cancel sends nothing, locked fields
// with their reason. At proxy-directus (the API is Directus): Type and Length stay locked with the "API" reason only.
// The web env runs Postgres.
import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX, e2eConfig } from './helpers/config.js';
import { waitForTable } from './helpers/content.js';
import { moduleBar, moduleNavigation } from './helpers/layout.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const P = DATA_PREFIX.replaceAll('-', '_');
const C = `${P}_ftype`;
const COMPOSITE = `${C}_ref_grp_index`;

test.describe.configure({ mode: 'serial' });

let api: AdminApi;

type FieldRow = { field: string; type: string; schema: Record<string, any> | null };
type ItemRow = Record<string, unknown> & { id: number };

const fieldOf = (field: string) => api.call<FieldRow>('GET', `/fields/${C}/${field}`);
const items = () => api.call<ItemRow[]>('GET', `/items/${C}?sort=id`);

async function cleanup() {
	await api.call('DELETE', `/collections/${C}`).catch(() => undefined);
}

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	await cleanup();
	await api.call('POST', '/collections', {
		data: {
			collection: C,
			schema: {},
			meta: {},
			fields: [
				{
					field: 'id',
					type: 'integer',
					meta: { hidden: true },
					schema: { is_primary_key: true, has_auto_increment: true },
				},
				{ field: 'num_text', type: 'string', meta: { interface: 'input' } },
				{ field: 'bad_text', type: 'string', meta: { interface: 'input' } },
				{
					field: 'amount',
					type: 'decimal',
					meta: { interface: 'input' },
					schema: { numeric_precision: 10, numeric_scale: 2 },
				},
				{ field: 'ref', type: 'integer', meta: { interface: 'input' }, schema: { is_unique: true } },
				{ field: 'grp', type: 'string', meta: { interface: 'input' } },
				{ field: 'label', type: 'string', meta: { interface: 'input' }, schema: { max_length: 255 } },
				{ field: 'tags', type: 'csv', meta: { interface: 'tags', special: ['cast-csv'] } },
				{
					field: 'divider',
					type: 'alias',
					meta: { interface: 'presentation-divider', special: ['alias', 'no-data'] },
				},
				{ field: 'owner', type: 'uuid', meta: { interface: 'select-dropdown-m2o', special: ['m2o'] } },
			],
		},
	});
	await api.call('POST', '/relations', {
		data: { collection: C, field: 'owner', related_collection: 'directus_users' },
	});
	await api.call('POST', `/items/${C}`, {
		data: [
			{ num_text: '12', bad_text: '1', amount: 1.5, ref: 1, grp: 'a', label: 'abcdef' },
			{ num_text: '34', bad_text: 'abc', amount: 2.25, ref: 2, grp: 'b', label: 'xyz' },
		],
	});
});

test.beforeEach(async () => {
	await api.call('PATCH', '/users/me', { data: { last_page: null } });
});

test.afterAll(async () => {
	await cleanup();
});

async function signIn(page: Page) {
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
}

// The Type label ends with the required mark, so the select is named "Type Required".
const TYPE = { name: /^Type\b/ };

/** Opens the field drawer of an existing field (advanced mode, Schema tab). */
async function openField(page: Page, field: string): Promise<Locator> {
	await page.goto(`/admin/settings/data-model/${C}/${field}`);
	const drawer = page.getByRole('dialog', { name: new RegExp(`\\(${C}\\)`) });
	await expect(drawer.getByRole('tab', { name: 'Schema' })).toHaveAttribute('aria-selected', 'true');
	return drawer;
}

async function chooseType(page: Page, drawer: Locator, name: string) {
	await drawer.getByRole('combobox', TYPE).click();
	await page.getByRole('option', { name, exact: true }).click();
}

const confirmDialog = (page: Page, field: string, length = false) =>
	page.getByRole('dialog', { name: `Change the ${length ? 'length' : 'type'} of "${field}"?` });

async function scan(page: Page, include: string) {
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include(include)
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test('proxy-directus: Type and Length stay locked with the API reason only (FR-003, SC-009)', async ({ page }) => {
	test.skip(e2eConfig !== 'proxy-directus', 'the API is Directus only there');
	await signIn(page);
	const drawer = await openField(page, 'label');

	await expect(drawer.getByRole('combobox', TYPE)).toBeDisabled();
	await expect(drawer.getByRole('spinbutton', { name: 'Length' })).toBeDisabled();
	await expect(drawer.getByText('The type cannot be changed with this API.')).toBeVisible();
	await expect(drawer.locator('small[id]')).toHaveCount(1);
});

// T071: opening the drawer from the collection page. Only the probe of spec 032 may join the requests from before 041,
// once per app session: below 1280 px the Settings menu that sends it earlier sits in a closed drawer (FR-003).
test('proxy-directus: opening a field adds no request but the probe of spec 032 (FR-003, SC-009)', async ({
	page,
	apiRequests,
}) => {
	test.skip(e2eConfig !== 'proxy-directus', 'the API is Directus only there');
	await signIn(page);
	await page.goto(`/admin/settings/data-model/${C}`);
	await expect(page.getByRole('heading', { name: 'Fields & Layout' })).toBeVisible();
	await page.waitForLoadState('networkidle');

	const PROBE = 'GET /backoffice/sync';
	// The shell writes last_page 500 ms after every navigation (before 041 too), so it can land in any step.
	const TRACK = 'PATCH /users/me/track/page';
	const wide = page.viewportSize()!.width >= 1280;

	async function requestsOfOpening(field: string): Promise<string[]> {
		const before = apiRequests.length;
		await page.getByRole('button', { name: new RegExp(`^${field}\\b`) }).click();
		const drawer = page.getByRole('dialog', { name: new RegExp(`\\(${C}\\)`) });
		await expect(drawer.getByText('The type cannot be changed with this API.')).toBeVisible();
		await page.waitForLoadState('networkidle');
		await drawer.getByRole('button', { name: 'Cancel', exact: true }).first().click();
		await expect(drawer).toBeHidden();
		return apiRequests
			.slice(before)
			.map((r) => `${r.method} ${r.path}`)
			.filter((r) => r !== TRACK);
	}

	const first = await requestsOfOpening('label');
	expect(first.filter((r) => r !== PROBE)).toEqual([`GET /fields/${C}/label`]);
	expect(first.filter((r) => r === PROBE)).toHaveLength(wide ? 0 : 1);
	expect(await requestsOfOpening('grp')).toEqual([`GET /fields/${C}/grp`]);
});

test.describe('Backoffice API', () => {
	test.skip(e2eConfig === 'proxy-directus', 'the type change needs the Backoffice API');

	test('string to integer: the targets of Postgres, the dialog, the new type read without a page load', async ({
		page,
	}) => {
		await signIn(page);
		const drawer = await openField(page, 'num_text');

		await drawer.getByRole('combobox', TYPE).click();
		const options = page.getByRole('option');
		await expect(options).toHaveText(
			[
				'String',
				'Text',
				'Boolean',
				'Integer',
				'Big Integer',
				'Float',
				'Decimal',
				'Timestamp',
				'DateTime',
				'Date',
				'Time',
				'JSON',
			].map((name) => new RegExp(`^\\s*${name}`)),
		);
		await page.getByRole('option', { name: 'Integer', exact: true }).click();

		await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		const dialog = confirmDialog(page, 'num_text');
		await expect(dialog).toContainText('This changes the structure of a table that holds data.');
		await expect(dialog).toContainText('If a value cannot be converted, the database refuses the change');
		expect(await scan(page, '[role="dialog"]')).toEqual([]);
		await dialog.getByRole('button', { name: 'Change Type' }).click();

		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}$`), { timeout: 30_000 });
		await expect(page.locator('[title^="Num Text (Integer)"]').first()).toBeVisible();
		expect((await fieldOf('num_text')).type).toBe('integer');
		expect((await items()).map((row) => row['num_text'])).toEqual([12, 34]);

		// The Content page and the item form, reached from the menus (FR-030).
		await (await moduleBar(page)).locator('a[href="/admin/content"]').click();
		await expect(page).toHaveURL(CONTENT_URL);
		// Content opens a collection by itself; a click on the link of the open one would leave the menu open below `xl`.
		if (!page.url().endsWith(`/${C}`))
			await (await moduleNavigation(page)).locator(`a[href="/admin/content/${C}"]`).click();
		const table = await waitForTable(page);
		await expect(table.getByRole('cell', { name: '34', exact: true })).toBeVisible();
		await table.getByRole('cell', { name: '12', exact: true }).click();
		await expect(page).toHaveURL(new RegExp(`/admin/content/${C}/\\d+$`));
		// A string field has a text box here.
		await expect(page.getByRole('spinbutton', { name: 'Num Text' })).toHaveValue('12');
		expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
	});

	test('a value the database cannot convert: the error stays in the drawer, the field keeps its type (FR-029)', async ({
		page,
	}) => {
		await signIn(page);
		const drawer = await openField(page, 'bad_text');
		await chooseType(page, drawer, 'Integer');
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		await confirmDialog(page, 'bad_text').getByRole('button', { name: 'Change Type' }).click();

		const alert = drawer.getByRole('alert');
		await expect(alert).toContainText('The database refused the change. The field keeps its type.', {
			timeout: 30_000,
		});
		await expect(drawer.getByRole('region', { name: 'Message from the database' })).not.toBeEmpty();
		await expect(drawer.getByRole('combobox', TYPE)).toContainText('Integer');
		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}/bad_text$`));
		expect(await scan(page, '[role="dialog"]')).toEqual([]);
		expect((await fieldOf('bad_text')).type).toBe('string');
	});

	test('decimal to integer: the rounding sentence, 1.5 becomes 2', async ({ page }) => {
		await signIn(page);
		const drawer = await openField(page, 'amount');
		await chooseType(page, drawer, 'Integer');
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		const dialog = confirmDialog(page, 'amount');
		await expect(dialog).toContainText('Values are rounded to whole numbers.');
		await dialog.getByRole('button', { name: 'Change Type' }).click();

		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}$`), { timeout: 30_000 });
		expect((await fieldOf('amount')).type).toBe('integer');
		expect((await items()).map((row) => Number(row['amount']))).toEqual([2, 2]);
	});

	test('a unique field in a composite index to bigInteger: both indexes are there afterwards (FR-025)', async ({
		page,
	}) => {
		await api.call('POST', `/backoffice/collections/${C}/indexes`, {
			data: { fields: ['ref', 'grp'], type: 'btree', unique: false },
		});
		await expect
			.poll(
				async () =>
					(await api.call<{ name: string; status: string }[]>('GET', `/backoffice/collections/${C}/indexes`)).find(
						(row) => row.name === COMPOSITE,
					)?.status,
				{ timeout: 90_000 },
			)
			.toBe('ready');

		await signIn(page);
		const drawer = await openField(page, 'ref');
		await chooseType(page, drawer, 'Big Integer');
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		const dialog = confirmDialog(page, 'ref');
		await expect(dialog).not.toContainText('are deleted');
		await dialog.getByRole('button', { name: 'Change Type' }).click();
		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}$`), { timeout: 30_000 });

		const card = page.getByTestId('collection-indexes');
		await expect(card).toContainText(COMPOSITE);
		await expect(card.getByText('Ready')).toBeVisible();
		expect(await fieldOf('ref')).toMatchObject({ type: 'bigInteger', schema: { is_unique: true } });
		const refused = await api
			.call('POST', `/items/${C}`, { data: { ref: 1, grp: 'z' } })
			.then(() => null)
			.catch((error: unknown) => String(error));
		expect(refused).toContain('RECORD_NOT_UNIQUE');
	});

	test('the length down warns about cut text, up does not (FR-013, FR-014)', async ({ page }) => {
		await signIn(page);
		let drawer = await openField(page, 'label');
		await drawer.getByRole('spinbutton', { name: 'Length' }).fill('100');
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		let dialog = confirmDialog(page, 'label', true);
		await expect(dialog).toContainText('length 255');
		await expect(dialog).toContainText('length 100');
		await expect(dialog).toContainText('Text longer than the new length is cut off');
		await dialog.getByRole('button', { name: 'Change Length' }).click();
		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}$`), { timeout: 30_000 });
		expect((await fieldOf('label')).schema?.['max_length']).toBe(100);

		drawer = await openField(page, 'label');
		await drawer.getByRole('spinbutton', { name: 'Length' }).fill('1000');
		await drawer.getByRole('button', { name: 'Save', exact: true }).click();
		dialog = confirmDialog(page, 'label', true);
		await expect(dialog).toContainText('length 1000');
		await expect(dialog).not.toContainText('Text longer than the new length is cut off');
		await dialog.getByRole('button', { name: 'Change Length' }).click();
		await expect(page).toHaveURL(new RegExp(`/admin/settings/data-model/${C}$`), { timeout: 30_000 });
		expect((await fieldOf('label')).schema?.['max_length']).toBe(1000);
		expect((await items()).map((row) => row['label'])).toEqual(['abcdef', 'xyz']);
	});

	test('Cancel in the dialog sends no PATCH /fields (proxy-api)', async ({ page, apiRequests }) => {
		test.skip(e2eConfig !== 'proxy-api', 'one configuration is enough for a request count');
		await signIn(page);
		const drawer = await openField(page, 'grp');
		await chooseType(page, drawer, 'Text');
		// Keyboard: a click does not focus a button in WebKit, so the focus return would have nothing to return to.
		const save = drawer.getByRole('button', { name: 'Save', exact: true });
		await save.focus();
		await page.keyboard.press('Enter');
		const dialog = confirmDialog(page, 'grp');
		await dialog.getByRole('button', { name: 'Cancel' }).click();
		await expect(dialog).toHaveCount(0);
		await expect(save).toBeFocused();

		expect(apiRequests.filter((r) => r.method === 'PATCH' && r.path.startsWith('/fields'))).toEqual([]);
		expect((await fieldOf('grp')).type).toBe('string');
	});

	test('locked fields say why: primary key, m2o, alias, csv (proxy-api)', async ({ page }) => {
		test.skip(e2eConfig !== 'proxy-api', 'the reasons are web only; one configuration');
		await signIn(page);

		for (const [field, reason] of [
			['id', 'The type of the primary key cannot be changed.'],
			['owner', 'The type of a relational field follows its relationship.'],
			['tags', 'This type cannot be changed to another type on this database.'],
		]) {
			const drawer = await openField(page, field!);
			await expect(drawer.getByRole('combobox', TYPE)).toBeDisabled();
			await expect(drawer.getByText(reason!)).toBeVisible();
		}

		const drawer = await openField(page, 'divider');
		await expect(drawer.getByRole('textbox', { name: 'Type' })).toBeDisabled();
		await expect(
			drawer.getByText('This field has no column in the database, so it has no data type to change.'),
		).toBeVisible();
		expect(await scan(page, '[role="dialog"]')).toEqual([]);
	});
});
