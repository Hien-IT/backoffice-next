// Feature 017 US1 (T036; US1-1 to US1-7, FR-010 to FR-016): the flows overview and the flow drawer in the three
// configurations. The list shows the fixture flows sorted by name with their status; a flow made in the drawer (one per
// trigger) is stored with the drawer's values and opens its page; the row menu toggles the status, edits and deletes;
// a save error keeps the drawer open. Every flow a test creates is named `${DATA_PREFIX}-overview-<n>` and deleted
// after the file. The flow page is the 012 frame until wave 2, so after "Finish Setup" only the URL is checked (O1).
// Spec 045 (US1, US3, US4): a copy of bo_all_ops compared with it through the API, a refused copy, a `$t:<key>` name in
// both languages, and a key chosen or made in the drawer. Spec 045 US2: keyword and filter on the page; the cases of
// tests/fixtures/flow-filter/cases.json are the ones of filter-items.test.ts and are sent here to the API that runs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX, e2eConfig } from './helpers/config.js';
import { Fixtures } from './helpers/fixtures.js';
import { createTempFlow, deleteTempFlows, flowId, flowRow, FLOWS, tempFlowName } from './helpers/flows.js';
import { moduleNavigation } from './helpers/layout.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

let api: AdminApi;

test.describe.configure({ mode: 'serial' });

type Flow = {
	id: string;
	name: string;
	status: string;
	trigger: string | null;
	accountability: string | null;
	description: string | null;
};

const flowByName = async (name: string) =>
	(await api.call<Flow[]>('GET', `/flows?filter[name][_eq]=${encodeURIComponent(name)}&fields=*`))[0];

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	await deleteTempFlows(api, 'overview');
});

test.beforeEach(async () => {
	await api.call('PATCH', '/users/me', { data: { last_page: null } });
});

test.afterAll(async () => {
	await deleteTempFlows(api, 'overview');
});

async function openFlows(page: Page) {
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
	await page.goto('/admin/settings/flows');
	await expect(page.getByRole('heading', { level: 1, name: 'Flows' })).toBeVisible();
}

async function rowMenu(page: Page, name: string, entry: string) {
	await page.getByRole('button', { name: `Options for ${name}` }).click();
	await page.getByRole('menuitem', { name: entry }).click();
}

const drawer = (page: Page) => page.getByRole('dialog');

test('the list: the fixture flows sorted by name, their status, the Settings sub-menu (US1-1)', async ({ page }) => {
	await openFlows(page);

	// The fourth cell: select (D-231), icon, status, name.
	const names = await page.locator('main tbody tr td:nth-child(4)').allInnerTexts();
	const fixture = names.filter((name) => (Object.values(FLOWS) as string[]).includes(name.trim()));
	expect(fixture).toEqual([...fixture].sort());
	expect(fixture).toHaveLength(Object.values(FLOWS).length);
	await expect(flowRow(page, FLOWS.schedule)).toContainText('Inactive');
	await expect(flowRow(page, FLOWS.all)).toContainText('Active');
	const toggle = page.getByRole('button', { name: 'Open navigation', exact: true });
	if (await toggle.isVisible()) await toggle.click();
	await expect(page.getByRole('link', { name: 'Flows' })).toHaveAttribute('aria-current', 'page');
});

test('create one flow per trigger: POST /flows with the drawer values, then the flow URL (US1-3 to US1-5)', async ({
	page,
}) => {
	await openFlows(page);
	const triggers = ['Event Hook', 'Webhook', 'Schedule (CRON)', 'Another Flow', 'Manual'];

	for (const [index, trigger] of triggers.entries()) {
		const name = tempFlowName('overview', `trigger-${index}`);
		await page.goto('/admin/settings/flows');
		await page.getByRole('button', { name: 'Create Flow' }).first().click();
		await expect(drawer(page)).toContainText('Creating New Flow');
		await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
		await drawer(page).getByRole('textbox', { name: /^Name/ }).fill(name);
		await page.getByRole('button', { name: 'Next' }).click();
		await expect(page.getByRole('button', { name: 'Finish Setup' })).toBeDisabled();
		await drawer(page)
			.getByRole('button', { name: new RegExp(`^${trigger.replace(/[()]/g, '\\$&')}`) })
			.click();
		await page.getByRole('button', { name: 'Finish Setup' }).click();

		await expect(page).toHaveURL(/\/admin\/settings\/flows\/[0-9a-f-]{36}$/);
		const flow = await flowByName(name);
		expect(flow).toMatchObject({ status: 'active', accountability: 'all', description: null });
		expect(page.url()).toContain(flow!.id);
	}

	const stored = await api.call<Flow[]>(
		'GET',
		`/flows?filter[name][_starts_with]=${encodeURIComponent(tempFlowName('overview', 'trigger-'))}&fields=trigger&sort=name`,
	);
	expect(stored.map((flow) => flow.trigger)).toEqual(['event', 'webhook', 'schedule', 'operation', 'manual']);
});

test('the drawer tabs are a 160 px column from 1024 px, the trigger cards get the rest (D-194)', async ({ page }) => {
	await openFlows(page);
	await page.getByRole('button', { name: 'Create Flow' }).first().click();
	await drawer(page).getByRole('textbox', { name: /^Name/ }).fill(tempFlowName('overview', 'tabs'));
	await page.getByRole('button', { name: 'Next' }).click();

	const tabs = drawer(page).getByRole('tablist');
	if (page.viewportSize()!.width < 1024) {
		await expect(tabs).toHaveAttribute('aria-orientation', 'horizontal');
		return;
	}
	await expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
	expect((await tabs.boundingBox())!.width).toBe(160);
	// The longest trigger description is not cut in the 640 px drawer (`truncate`).
	const manual = drawer(page).getByText('Triggers on manual run within selected collection(s)', { exact: true });
	await expect(manual).toBeVisible();
	expect(await manual.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('row menu: set inactive, edit the description, delete (US1-6)', async ({ page }) => {
	const name = tempFlowName('overview', 'menu');
	await createTempFlow(api, name);
	await openFlows(page);

	await rowMenu(page, name, 'Set Flow to Inactive');
	await expect(flowRow(page, name)).toContainText('Inactive');
	await expect.poll(async () => (await flowByName(name))!.status).toBe('inactive');

	await rowMenu(page, name, 'Edit Flow');
	await expect(drawer(page)).toContainText('Updating Flow');
	await drawer(page).getByLabel('Description').fill('Edited in the drawer');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(drawer(page)).toHaveCount(0);
	await expect(page).toHaveURL(/\/admin\/settings\/flows$/);
	await expect(flowRow(page, name)).toContainText('Edited in the drawer');

	await rowMenu(page, name, 'Delete Flow');
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText(`Are you sure you want to delete Flow "${name}"`);
	await dialog.getByRole('button', { name: 'Delete' }).click();
	await expect(flowRow(page, name)).toHaveCount(0);
	await expect.poll(() => flowByName(name)).toBeUndefined();
});

// Backoffice (D-231, DR 12 PR 28321): select flows, then set them inactive or active with the header buttons.
test('selected flows: Set Flows to Inactive, then to Active (D-231)', async ({ page }) => {
	const names = [tempFlowName('overview', 'bulk-a'), tempFlowName('overview', 'bulk-b')];
	for (const name of names) await createTempFlow(api, name);
	await openFlows(page);

	await expect(page.getByRole('button', { name: 'Set Flows to Inactive' })).toHaveCount(0);
	for (const name of names) await flowRow(page, name).getByRole('checkbox', { name: 'Select Item' }).click();

	await expect(page.getByRole('button', { name: 'Set Flows to Active' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Set Flows to Inactive' }).click();
	for (const name of names) {
		await expect(flowRow(page, name)).toContainText('Inactive');
		await expect.poll(async () => (await flowByName(name))!.status).toBe('inactive');
	}

	await expect(page.getByRole('button', { name: 'Set Flows to Inactive' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Set Flows to Active' }).click();
	for (const name of names) await expect.poll(async () => (await flowByName(name))!.status).toBe('active');
});

/* ---------------------------------------------------------------- spec 045: copies and translated names */

type Operation = Record<string, unknown> & { id: string; key: string; resolve: string | null; reject: string | null };
type WholeFlow = Record<string, unknown> & { id: string; operation: string | null; operations: Operation[] };

const wholeFlow = (id: string) =>
	api.call<WholeFlow>('GET', `/flows/${id}?fields=*,operations.*&deep[operations][_limit]=-1`);
const counts = async () => {
	const count = async (path: string) =>
		(await api.call<{ count: { id: number | string } }[]>('GET', `${path}?aggregate[count]=id`))[0]!.count.id;
	return [await count('/flows'), await count('/operations')].map(Number);
};

/** What a copy has in common with its original (spec 045 FR-004), the links by the key of their operation. */
function copied(flow: WholeFlow) {
	const key = (id: string | null) => (id ? flow.operations.find((operation) => operation.id === id)!.key : null);
	const { icon, color, description, accountability, trigger, options } = flow;

	return {
		flow: { icon, color, description, accountability, trigger, options, operation: key(flow.operation) },
		operations: flow.operations
			.map(({ name, key: own, type, position_x, position_y, options, resolve, reject }) => ({
				...{ name, key: own, type, position_x, position_y, options },
				...{ resolve: key(resolve), reject: key(reject) },
			}))
			.sort((a, b) => a.key.localeCompare(b.key)),
	};
}

test('duplicate a flow with the 15 operations: the same fields and links, inactive, the original unchanged (045 US1)', async ({
	page,
}) => {
	const source = await wholeFlow(await flowId(api, FLOWS.all));
	const name = tempFlowName('overview', 'copy');
	await openFlows(page);
	await rowMenu(page, FLOWS.all, 'Duplicate Flow');
	const input = drawer(page).getByRole('textbox', { name: 'Name' });
	await expect(input).toHaveValue(`${FLOWS.all} (copy)`);
	await expect(input).toBeFocused();
	await input.fill(name);
	await page.keyboard.press('Enter');

	await expect(drawer(page)).toHaveCount(0);
	await expect(page.getByText(`Flow "${name}" created. It is inactive.`)).toBeVisible();
	await expect(flowRow(page, name)).toContainText('Inactive');
	await expect(page).toHaveURL(/\/admin\/settings\/flows$/);

	const copy = await wholeFlow(await flowId(api, name));
	expect(copy['status']).toBe('inactive');
	expect(copy.operations).toHaveLength(15);
	expect(copied(copy)).toEqual(copied(source));
	expect(copy.operations.filter(({ id }) => source.operations.some((operation) => operation.id === id))).toEqual([]);
	expect(await wholeFlow(source.id)).toEqual(source);
	// The runs of the original are not the runs of the copy.
	const runs = `/revisions?filter[item][_eq]=${copy.id}&filter[activity][action][_eq]=run&fields=id`;
	expect(await api.call<unknown[]>('GET', runs)).toEqual([]);
});

test('a refused copy: the API error, the dialog with the name, no flow or operation left (045 FR-009)', async ({
	page,
}) => {
	await openFlows(page);
	const before = await counts();
	await rowMenu(page, FLOWS.all, 'Duplicate Flow');
	const long = `${tempFlowName('overview', 'long')}${'x'.repeat(260)}`;
	await drawer(page).getByRole('textbox', { name: 'Name' }).fill(long);
	await page.getByRole('button', { name: 'Duplicate', exact: true }).click();

	await expect(page.getByText('VALUE_TOO_LONG')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(drawer(page).getByRole('textbox', { name: 'Name' })).toHaveValue(long);
	expect(await counts()).toEqual(before);
});

test('the duplicate dialog: no copy without a name; Cancel and Escape write nothing, the focus goes back (045 US1/AC6, AC8)', async ({
	page,
}) => {
	const name = tempFlowName('overview', 'cancel');
	await createTempFlow(api, name);
	await openFlows(page);
	const before = await counts();
	const menu = page.getByRole('button', { name: `Options for ${name}`, exact: true });
	const submit = page.getByRole('button', { name: 'Duplicate', exact: true });
	const input = drawer(page).getByRole('textbox', { name: 'Name' });
	const open = async () => {
		await menu.press('Enter');
		await page.getByRole('menuitem', { name: 'Duplicate Flow' }).press('Enter');
		await expect(input).toBeFocused();
	};

	await open();
	for (const empty of ['', '   ']) {
		await input.fill(empty);
		await expect(submit).toBeDisabled();
		await input.press('Enter');
		await expect(input).toBeVisible();
	}
	await page.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(drawer(page)).toHaveCount(0);
	await expect(menu).toBeFocused();

	await open();
	await page.keyboard.press('Escape');
	await expect(drawer(page)).toHaveCount(0);
	await expect(menu).toBeFocused();

	// Cancel while the flow is still being read.
	const posts: string[] = [];
	page.on('request', (request) => {
		if (request.method() === 'POST' && /\/flows$/.test(new URL(request.url()).pathname)) posts.push(request.url());
	});
	let answer!: () => void;
	const held = new Promise<void>((resolve) => (answer = resolve));
	const reading = /\/flows\/[0-9a-f-]{36}\?/;
	await page.route(reading, async (route) => {
		await held;
		await route.continue();
	});
	await open();
	const asked = page.waitForRequest(reading);
	const read = page.waitForResponse(reading);
	await submit.click();
	await asked;
	await page.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(drawer(page)).toHaveCount(0);
	answer();
	await (await read).finished();
	// The page goes on working, so a copy that was still sent would show by now.
	await open();
	await page.keyboard.press('Escape');
	await expect(menu).toBeFocused();
	expect(posts).toEqual([]);
	expect(await counts()).toEqual(before);
});

test('translated names: sorted and found by the shown name; the copy starts from it, in Vietnamese (045 US3/AC3, AC5)', async ({
	page,
}) => {
	const key = `${DATA_PREFIX}_flow_sort`.replaceAll('-', '_');
	// Only the texts have it, so the keyword finds the first flow by its translation, never by its key.
	const mark = `mark${Date.now().toString(36)}`;
	const fixtures = new Fixtures(api);
	const strings = await api.call<{ id: string }[]>('POST', '/translations?fields=id', {
		data: [
			{ language: 'en-US', key, value: `Alpha ${mark}` },
			{ language: 'vi-VN', key, value: `Ưu tiên ${mark}` },
		],
	});
	const flows = [await createTempFlow(api, `$t:${key}`), await createTempFlow(api, `Middle ${mark}`)];
	const names = async () =>
		(await page.locator('main tbody tr td:nth-child(4)').allInnerTexts()).map((name) => name.trim());
	const find = async () => {
		await page.goto('/admin/settings/flows');
		await page.locator('main .search-input .icon-search').click();
		await page.locator('main .search-input input').fill(mark);
	};

	try {
		const user = await fixtures.user('flow-sort', {
			role: await fixtures.role('flow sort', { admin: true }),
			language: 'en-US',
		});
		await page.goto('/admin/login');
		await login(page, user);
		await expect(page).not.toHaveURL(/\/login/);

		await find();
		await expect.poll(names).toEqual([`Alpha ${mark}`, `Middle ${mark}`]);
		await page.getByRole('columnheader', { name: 'Name' }).getByRole('button').click();
		await expect.poll(names).toEqual([`Middle ${mark}`, `Alpha ${mark}`]);

		await api.call('PATCH', `/users/${user.id}`, { data: { language: 'vi-VN' } });
		await api.call('POST', '/utils/cache/clear');
		await find();
		await expect.poll(names).toEqual([`Middle ${mark}`, `Ưu tiên ${mark}`]);

		await page.locator('main tbody tr', { hasText: 'Ưu tiên' }).locator('.ctx-toggle').click();
		await page.getByRole('menuitem', { name: 'Nhân bản flow' }).click();
		await expect(drawer(page).getByRole('textbox')).toHaveValue(`Ưu tiên ${mark} (copy)`);
	} finally {
		await api.call('DELETE', '/flows', { data: flows });
		await api.call('DELETE', '/translations', { data: strings.map(({ id }) => id) });
		await fixtures.cleanup();
	}
});

test('a translated name: the list, the flow page, the run button and its notice in both languages (045 US3)', async ({
	page,
}) => {
	const key = `${DATA_PREFIX}_flow_name`.replaceAll('-', '_');
	const fixtures = new Fixtures(api);
	const strings = await api.call<{ id: string }[]>('POST', '/translations?fields=id', {
		data: [
			{ language: 'en-US', key, value: 'Approve order' },
			{ language: 'vi-VN', key, value: 'Duyệt đơn hàng' },
		],
	});
	const flow = await createTempFlow(api, `$t:${key}`, { options: { collections: ['bo_content'], location: 'item' } });

	try {
		// Its own admin: the other specs read the English of the shared one.
		const user = await fixtures.user('flow-names', { role: await fixtures.role('flow names', { admin: true }) });
		await page.goto('/admin/login');
		await login(page, user);
		await expect(page).not.toHaveURL(/\/login/);
		// Not by role: below `xl` the open navigation is a modal drawer, which hides the page from the roles.
		const row = (name: string) => page.locator('main tbody tr', { hasText: name });

		/** The flow page, then a run from the item page: the title, the button and the notice have the name. */
		const check = async (name: string, texts: { sidebar: string; flows: RegExp; notice: string }) => {
			await page.goto(`/admin/settings/flows/${flow}`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
			await expect(page).toHaveTitle(new RegExp(`^${name}`));

			await page.goto('/admin/content/bo_content/1');
			await expect(page.locator('[data-field]').first()).toBeVisible();
			const open = page.getByRole('button', { name: texts.sidebar, exact: true });
			if (await open.isVisible()) await open.click();
			const section = page.locator('#sidebar').getByRole('button', { name: texts.flows });
			if ((await section.getAttribute('aria-expanded')) !== 'true') await section.click();
			await page.locator('#sidebar').getByRole('button', { name, exact: true }).click();
			await expect(page.getByText(texts.notice)).toBeVisible();
			await expect(page.getByText(`$t:${key}`)).toHaveCount(0);
		};

		await check('Approve order', {
			sidebar: 'Open sidebar',
			flows: /^Flows/,
			notice: 'Flow "Approve order" triggered successfully',
		});

		await page.goto('/admin/settings/flows');
		await expect(row('Approve order')).toBeVisible();
		await expect(page.locator('main')).not.toContainText('$t:');
		// The language button changes the names on screen, without a reload.
		await page.evaluate(() => Object.assign(window, { sameDocument: true }));
		await moduleNavigation(page);
		await page.getByTestId('language-switch').click();
		await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
		await expect(row('Duyệt đơn hàng')).toHaveCount(1);
		await expect(row('Approve order')).toHaveCount(0);
		expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);

		await check('Duyệt đơn hàng', {
			sidebar: 'Mở thanh bên',
			flows: /^Flows/,
			notice: 'Đã chạy flow "Duyệt đơn hàng"',
		});
	} finally {
		await api.call('DELETE', `/flows/${flow}`);
		await api.call('DELETE', '/translations', { data: strings.map(({ id }) => id) });
		await fixtures.cleanup();
	}
});

test('the name in the drawer: a translation key is chosen and stored as `$t:<key>` (045 US4)', async ({ page }) => {
	const key = `${DATA_PREFIX}_flow_key`.replaceAll('-', '_');
	const name = tempFlowName('overview', 'key');
	const id = await createTempFlow(api, name);
	const string = await api.call<{ id: string }>('POST', '/translations?fields=id', {
		data: { language: 'en-US', key, value: `${name} translated` },
	});

	try {
		await openFlows(page);
		await rowMenu(page, name, 'Edit Flow');
		await drawer(page).getByRole('button', { name: 'Translations' }).click();
		const keys = page.locator('.translation-key').getByRole('button', { name: key, exact: true });
		if (!(await keys.isVisible())) await page.getByRole('searchbox', { name: 'Search' }).fill(key);
		await keys.click();
		await page.getByRole('button', { name: 'Save' }).click();

		await expect(drawer(page)).toHaveCount(0);
		await expect(flowRow(page, `${name} translated`)).toBeVisible();
		expect((await wholeFlow(id))['name']).toBe(`$t:${key}`);
	} finally {
		await api.call('DELETE', `/flows/${id}`);
		await api.call('DELETE', `/translations/${string.id}`);
	}
});

test('the name in the drawer: a new key made there is chosen and the other values stay (045 US4/AC3)', async ({
	page,
}) => {
	const name = tempFlowName('overview', 'new-key');
	const key = name.replaceAll('-', '_');
	const id = await createTempFlow(api, name);
	const drop = () =>
		api
			.call('DELETE', '/translations', { data: { query: { filter: { key: { _eq: key } }, limit: -1 } } })
			.catch(() => undefined);
	await drop();

	try {
		await openFlows(page);
		await rowMenu(page, name, 'Edit Flow');
		await drawer(page).getByRole('textbox', { name: 'Description' }).fill('Kept while the key is made');
		await drawer(page).getByRole('button', { name: 'Translations' }).click();
		await page.getByRole('button', { name: 'New Custom Translation' }).click();

		// The form starts with the typed name as the text and a key made from it.
		const form = page.getByRole('dialog').last();
		await expect(form.locator('[data-field="value"]').getByRole('textbox')).toHaveValue(name);
		await form.locator('[data-field="key"]').getByRole('textbox').fill(key);
		await form.getByRole('button', { name: 'Save', exact: true }).click();

		await expect(page.locator('#flow-drawer-name')).toHaveText(key);
		await expect(drawer(page).getByRole('textbox', { name: 'Description' })).toHaveValue('Kept while the key is made');
		await page.getByRole('button', { name: 'Save', exact: true }).click();
		await expect(drawer(page)).toHaveCount(0);
		await expect(flowRow(page, name)).toBeVisible();
		expect(await wholeFlow(id)).toMatchObject({ name: `$t:${key}`, description: 'Kept while the key is made' });
	} finally {
		await api.call('DELETE', `/flows/${id}`);
		await drop();
	}
});

/* ---------------------------------------------------------------- spec 045 US2: keyword and filter */

test.describe('keyword and filter (045 US2)', () => {
	type Case = { filter: Record<string, unknown>; expected: string[] };
	const { flows, cases } = JSON.parse(
		readFileSync(join(import.meta.dirname, '../../../tests/fixtures/flow-filter/cases.json'), 'utf8'),
	) as { flows: { id: string; name: string; date_created: string }[]; cases: Case[] };
	const ids = flows.map(({ id }) => id);
	const names = flows.map(({ name }) => name);

	const drop = () =>
		api
			.call('DELETE', '/flows', { data: { query: { filter: { id: { _in: ids } }, limit: -1 } } })
			.catch(() => undefined);

	test.beforeAll(async () => {
		await drop();
		for (const { date_created, ...flow } of flows) {
			await api.call('POST', '/flows', { data: flow });
			// The API sets the date of a new flow itself.
			await api.call('PATCH', `/flows/${flow.id}`, { data: { date_created } });
		}
		await api.call('POST', '/utils/cache/clear');
	});

	test.afterAll(drop);

	/** The flows of the cases in the table, in the order of the file; the other flows of the environment do not count. */
	const shown = async (page: Page) => {
		const cells = await page.locator('main tbody tr td:nth-child(4)').allInnerTexts();
		return names.filter((name) => cells.some((cell) => cell.trim() === name));
	};
	const main = (page: Page) => page.getByRole('main');
	const add = async (page: Page, field: string) => {
		await page.getByRole('button', { name: 'Add Filter' }).click();
		await page.getByRole('treeitem', { name: field, exact: true }).click();
	};
	const choose = async (page: Page, value: string) => {
		await page.getByRole('button', { name: 'Select...' }).click();
		await page.getByRole('menuitem', { name: value, exact: true }).click();
	};
	const expectedOf = (filter: unknown) =>
		cases.find((entry) => JSON.stringify(entry.filter) === JSON.stringify(filter))!.expected;

	test('the API answers every case as recorded (SC-011)', async () => {
		const wrong: unknown[] = [];
		// Directus 11.17.4 does not know the operators of spec 044 (D-250).
		const sent = cases.filter(
			({ filter }) => e2eConfig !== 'proxy-directus' || !/"_(ieq|nieq|nicontains)"/.test(JSON.stringify(filter)),
		);
		expect(sent.length).toBeGreaterThan(200);
		const queue = [...sent];

		const worker = async () => {
			for (let entry = queue.shift(); entry; entry = queue.shift()) {
				const filter = encodeURIComponent(JSON.stringify({ _and: [{ id: { _in: ids } }, entry.filter] }));
				const rows = await api.call<{ name: string }[]>('GET', `/flows?limit=-1&fields=name&filter=${filter}`);
				const found = names.filter((name) => rows.some((row) => row.name === name));
				if (found.join() !== entry.expected.join()) wrong.push({ ...entry, found });
			}
		};

		await Promise.all(Array.from({ length: 6 }, worker));
		expect(wrong).toEqual([]);
	});

	test('the keyword finds without diacritics; "No Results" clears; the page sends no request for flows', async ({
		page,
	}) => {
		await openFlows(page);
		await expect.poll(() => shown(page)).toEqual(names);
		const sent: string[] = [];
		page.on('request', (request) => {
			if (/\/(flows|operations)\b/.test(new URL(request.url()).pathname) && request.resourceType() === 'fetch')
				sent.push(request.url());
		});

		await main(page).getByRole('button', { name: 'Search', exact: true }).click();
		const box = main(page).getByRole('searchbox', { name: 'Search Flow...' });
		await box.fill('bao CAO');
		await expect.poll(() => shown(page)).toEqual(['Báo cáo tuần']);
		await box.fill('alert low');
		await expect.poll(() => shown(page)).toEqual(['low stock ALERT', 'Low stock alert']);

		await box.fill('no flow has this text');
		await expect(main(page).getByRole('heading', { name: 'No Results' })).toBeVisible();
		await main(page).getByRole('button', { name: 'Clear Filters' }).click();
		await expect.poll(() => shown(page)).toEqual(names);
		await expect(box).toHaveValue('');

		await box.fill('alert');
		await expect.poll(() => shown(page)).toEqual(['low stock ALERT', 'Low stock alert']);
		expect(sent).toEqual([]);
		// Nothing is kept (FR-019).
		await page.reload();
		await expect.poll(() => shown(page)).toEqual(names);
	});

	test('the filter: choices of Status and Trigger, "Equals (insensitive)" on the name, an empty description', async ({
		page,
	}) => {
		const operator = async (name: string) => {
			await page.locator('.comparator').click();
			await page.getByRole('menuitem', { name, exact: true }).click();
		};
		const open = async () => {
			await page.goto('/admin/settings/flows');
			await expect.poll(() => shown(page)).toEqual(names);
			await main(page).getByRole('button', { name: 'Filter', exact: true }).click();
		};

		await openFlows(page);
		await open();
		await add(page, 'Status');
		// A rule without a value does not empty the table.
		expect(await shown(page)).toEqual(names);
		await choose(page, 'Active');
		await add(page, 'Trigger');
		await choose(page, 'Webhook');
		const both = { _and: [{ status: { _eq: 'active' } }, { trigger: { _eq: 'webhook' } }] };
		await expect.poll(() => shown(page)).toEqual(expectedOf(both));

		await open();
		await add(page, 'Name');
		await operator('Equals (insensitive)');
		await page.getByRole('textbox', { name: 'Value' }).fill('low stock alert');
		await expect.poll(() => shown(page)).toEqual(expectedOf({ name: { _ieq: 'low stock alert' } }));

		await open();
		await add(page, 'Description');
		await operator('Is empty');
		await expect.poll(() => shown(page)).toEqual(expectedOf({ description: { _empty: true } }));
	});

	test('keyword and filter together: the description, the number on the button, the sort, a page left and opened again', async ({
		page,
	}) => {
		await openFlows(page);
		await expect.poll(() => shown(page)).toEqual(names);
		const filter = main(page).getByRole('button', { name: 'Filter', exact: true });
		const box = main(page).getByRole('searchbox', { name: 'Search Flow...' });
		await main(page).getByRole('button', { name: 'Search', exact: true }).click();

		// AC2: only the description of the first flow has these words.
		await box.fill('ton kho');
		await expect.poll(() => shown(page)).toEqual(['Báo cáo tuần']);

		// AC6: the sort works on the rows shown and keeps the keyword.
		await box.fill('alert');
		const rows = async () =>
			(await page.locator('main tbody tr td:nth-child(4)').allInnerTexts())
				.map((name) => name.trim())
				.filter((name) => names.includes(name));
		await expect.poll(rows).toEqual(['Low stock alert', 'low stock ALERT']);
		await main(page).getByRole('columnheader', { name: 'Name' }).getByRole('button').click();
		await expect.poll(rows).toEqual(['low stock ALERT', 'Low stock alert']);
		await expect(box).toHaveValue('alert');

		// AC12, AC10: both must match; the closed filter shows its two rules.
		await filter.click();
		await add(page, 'Status');
		await choose(page, 'Inactive');
		await expect.poll(rows).toEqual(['low stock ALERT']);
		await add(page, 'Trigger');
		await choose(page, 'Event Hook');
		await expect.poll(rows).toEqual(['low stock ALERT']);
		await page.keyboard.press('Escape');
		await expect(filter).toContainText('2');

		// AC8: another page and back, without a reload.
		await (await moduleNavigation(page)).getByRole('link', { name: 'Translations', exact: true }).click();
		await expect(page).toHaveURL(/\/settings\/translations$/);
		await (await moduleNavigation(page)).getByRole('link', { name: 'Flows', exact: true }).click();
		await expect(page).toHaveURL(/\/settings\/flows$/);
		await expect.poll(() => shown(page)).toEqual(names);
		await expect(page.locator('main .search-input input')).toHaveValue('');
		await expect(page.locator('main .search-input .icon-filter')).not.toContainText(/\d/);
	});

	test('the selection: another keyword or filter clears it; "select all" and the batch button take the shown rows only', async ({
		page,
	}) => {
		const buttons = page.getByRole('button', { name: /^Set Flows to/ });
		const checked = main(page).locator('tbody [role="checkbox"][aria-checked="true"]');
		const select = (name: string) =>
			page
				.locator('main tbody tr', { has: page.getByText(name, { exact: true }) })
				.getByRole('checkbox')
				.click();
		const statuses = async () =>
			Object.fromEntries(
				(await api.call<{ name: string; status: string }[]>('GET', '/flows?fields=name,status&limit=-1&sort=name')).map(
					({ name, status }) => [name, status],
				),
			);
		await openFlows(page);
		await expect.poll(() => shown(page)).toEqual(names);

		// AC5
		await main(page).getByRole('button', { name: 'Search', exact: true }).click();
		const box = main(page).getByRole('searchbox', { name: 'Search Flow...' });
		for (const name of ['Low stock alert', 'low stock ALERT', '100%_done']) await select(name);
		await expect(checked).toHaveCount(3);
		await expect(buttons).toHaveCount(2);
		await box.fill('alert');
		await expect(checked).toHaveCount(0);
		await expect(buttons).toHaveCount(0);

		await select('Low stock alert');
		await expect(buttons).toHaveCount(1);
		await main(page).getByRole('button', { name: 'Filter', exact: true }).click();
		await add(page, 'Status');
		await expect(checked).toHaveCount(0);
		await expect(buttons).toHaveCount(0);
		await page.keyboard.press('Escape');

		// AC7: two flows are shown, one of them active; every other flow keeps its status.
		const before = await statuses();
		expect(before['Low stock alert']).toBe('active');
		await main(page).locator('thead').getByRole('checkbox').click();
		await expect(checked).toHaveCount(2);

		try {
			await page.getByRole('button', { name: 'Set Flows to Inactive' }).click();
			await expect.poll(async () => (await statuses())['Low stock alert']).toBe('inactive');
			expect(await statuses()).toEqual({ ...before, 'Low stock alert': 'inactive' });
		} finally {
			const { id } = flows.find(({ name }) => name === 'Low stock alert')!;
			await api.call('PATCH', `/flows/${id}`, { data: { status: 'active' } });
		}
	});
});

test('a save error keeps the drawer open with its values (FR-012, CHK001)', async ({ page }) => {
	await openFlows(page);
	await page.route('**/flows?fields=id', (route) =>
		route.request().method() === 'POST'
			? route.fulfill({
					status: 500,
					json: { errors: [{ message: 'Broken', extensions: { code: 'INTERNAL_SERVER_ERROR' } }] },
				})
			: route.fallback(),
	);

	await page.getByRole('button', { name: 'Create Flow' }).first().click();
	await drawer(page).getByRole('textbox', { name: /^Name/ }).fill(tempFlowName('overview', 'error'));
	await page.getByRole('button', { name: 'Next' }).click();
	await drawer(page)
		.getByRole('button', { name: /^Schedule/ })
		.click();
	await page.getByRole('button', { name: 'Finish Setup' }).click();

	await expect(page.getByRole('alertdialog').or(page.getByRole('dialog').filter({ hasText: 'Broken' }))).toBeVisible();
	await expect(page).toHaveURL(/\/admin\/settings\/flows$/);
});
