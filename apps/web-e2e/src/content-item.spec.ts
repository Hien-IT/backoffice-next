// Feature 014 US2 (T039; US2-1 to US2-8, FR-050 to FR-062, FR-115c/d): the item page on the fixture set bo_*. Items a
// test creates carry DATA_PREFIX in their title and are deleted in afterAll; the singleton value is restored.
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX } from './helpers/config.js';
import { e2eName, openCollection, openItem } from './helpers/content.js';
import { Fixtures, type PolicyOptions } from './helpers/fixtures.js';
import { moduleBar } from './helpers/layout.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

// Test values of the fixture users, from apps/web/fixtures/interfaces/lib.mjs (USERS).
const VIEWER = { email: 'bo-viewer@example.com', password: 'bo-viewer-test-password' };

let api: AdminApi;
let tagline: string | null;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	tagline = (await api.call<{ tagline: string | null }>('GET', '/items/bo_singleton')).tagline;
});

test.beforeEach(async () => {
	await api.call('PATCH', '/users/me', { data: { last_page: null } });
	await api.call('POST', '/utils/cache/clear');
});

test.afterAll(async () => {
	const created = await api.call<{ id: number }[]>(
		'GET',
		`/items/bo_content?fields=id&limit=-1&filter[title][_starts_with]=${encodeURIComponent(DATA_PREFIX)}`,
	);
	if (created.length) await api.call('DELETE', '/items/bo_content', { data: created.map((i) => i.id) });
	await api.call('PATCH', '/items/bo_singleton', { data: { tagline } });
});

async function signIn(page: Page, user = ADMIN) {
	await page.goto('/admin/login');
	await login(page, user);
	// The viewer's last_page is not reset (only the admin's): any landing page in the app will do.
	await expect(page).toHaveURL(user === ADMIN ? CONTENT_URL : /\/admin\/(?!login)/);
}

const title = (page: Page) => page.getByRole('textbox', { name: 'Title' });
// Spec 046 (D-252.2): the button carries the name of what it does; without a chosen action it saves and quits.
const save = (page: Page, name = 'Save and Quit') => page.getByRole('button', { name, exact: true });

async function saveOption(page: Page, name: string) {
	await page.getByRole('button', { name: 'More Save Options' }).click();
	await page.getByRole('menuitem', { name }).click();
}

test('create, save and quit; save and stay goes to the new key (US2-1, FR-052)', { tag: '@core' }, async ({ page }) => {
	await signIn(page);
	await openItem(page, 'bo_content', '+');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Creating Item in Bo Content');

	await title(page).fill(e2eName('created'));
	const created = page.waitForRequest((r) => r.method() === 'POST' && /\/items\/bo_content$/.test(r.url()));
	await save(page).click();
	expect((await created).postDataJSON()).toMatchObject({ title: e2eName('created') });
	await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);

	await openItem(page, 'bo_content', '+');
	await title(page).fill(e2eName('stay'));
	await saveOption(page, 'Save and Stay');
	await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\d+$/);
	await expect(title(page)).toHaveValue(e2eName('stay'));
});

test('save and create new; save as copy; discard (FR-053 to FR-056)', { tag: '@core' }, async ({ page }) => {
	await signIn(page);
	await openItem(page, 'bo_content', '+');
	await title(page).fill(e2eName('first'));
	await saveOption(page, 'Save and Create New');
	await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\+$/);
	await expect(title(page)).toHaveValue('');

	await openItem(page, 'bo_content', 1);
	await title(page).fill(e2eName('copy'));
	const copy = page.waitForRequest((r) => r.method() === 'POST' && /\/items\/bo_content$/.test(r.url()));
	await saveOption(page, 'Save as Copy');
	const body = (await copy).postDataJSON();
	expect(body).toMatchObject({ title: e2eName('copy') });
	expect(body).not.toHaveProperty('id');
	await expect(page).not.toHaveURL(/\/bo_content\/1$/);
	await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\d+$/);

	await openItem(page, 'bo_content', 2);
	await title(page).fill('changed');
	await saveOption(page, 'Discard All Changes');
	await expect(title(page)).toHaveValue('Content 02');
});

test(
	'a required field blocks the save and shows the validation notice (FR-057)',
	{ tag: '@core' },
	async ({ page }) => {
		await signIn(page);
		await openItem(page, 'bo_content', '+');
		await page.getByRole('textbox', { name: 'Body' }).fill('no title');

		let posted = false;
		page.on('request', (r) => {
			if (r.method() === 'POST' && /\/items\/bo_content$/.test(r.url())) posted = true;
		});
		await save(page).click();

		await expect(page.getByText('The following fields have invalid values:')).toBeVisible();
		expect(posted).toBe(false);
	},
);

test('leaving with edits asks first (FR-084 of 013, FR-060)', { tag: '@core' }, async ({ page, browserName }) => {
	await signIn(page);
	await openItem(page, 'bo_content', 2);
	await title(page).fill('unsaved');

	// D-101 of 016: no breadcrumb; the back button leaves the page.
	await page.getByRole('link', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Unsaved Changes' });
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Keep Editing' }).click();
	await expect(page).toHaveURL(/\/bo_content\/2$/);

	// D-240: closing the tab asks too, with the question of the browser. A real close: an event sent by a test also
	// reaches a listener the browser never calls.
	if (browserName === 'chromium') {
		const asked = page.waitForEvent('dialog');
		await page.close({ runBeforeUnload: true });
		const question = await asked;
		expect(question.type()).toBe('beforeunload');
		await question.dismiss();
		await expect(title(page)).toHaveValue('unsaved');
	}

	// D-101 of 016: no breadcrumb; the back button leaves the page.
	await page.getByRole('link', { name: 'Back' }).click();
	await page.getByRole('dialog', { name: 'Unsaved Changes' }).getByRole('button', { name: 'Discard Changes' }).click();
	await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
});

// D-225 (owner 2026-12-10): the back button opens the collection page, never the browser history, which is the login
// page right after a sign-in that led to the item.
test('after a sign-in that leads to the item, the back button opens the collection (D-225)', async ({ page }) => {
	await page.goto('/admin/content/bo_content/2');
	await expect(page).toHaveURL(/\/admin\/login\?redirect=/);
	await login(page, ADMIN);
	await expect(page).toHaveURL(/\/admin\/content\/bo_content\/2$/);

	await page.getByRole('link', { name: 'Back' }).click();
	await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
});

test(
	'archive, unarchive and delete with confirmations (FR-054, FR-055, FR-115d)',
	{ tag: '@core' },
	async ({ page }) => {
		const { id } = await api.call<{ id: number }>('POST', '/items/bo_content', {
			data: { title: e2eName('archive'), status: 'draft' },
		});
		await signIn(page);
		await openItem(page, 'bo_content', id);

		await page.getByRole('button', { name: 'Archive', exact: true }).click();
		const archive = page.getByRole('dialog', { name: 'Are you sure you want to archive this item?' });
		await expect(archive.getByRole('button', { name: 'Cancel' })).toBeFocused();
		await archive.getByRole('button', { name: 'Archive' }).click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);

		await openItem(page, 'bo_content', id);
		await page.getByRole('button', { name: 'Unarchive', exact: true }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Unarchive' }).click();
		await expect(page.getByRole('button', { name: 'Archive', exact: true })).toBeVisible();

		await page.getByRole('button', { name: 'Delete', exact: true }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
		await expect
			.poll(async () => (await api.call<unknown[]>('GET', `/items/bo_content?filter[id][_eq]=${id}`)).length)
			.toBe(0);
	},
);

test(
	'singleton: the form at the collection URL, PATCH on the collection, no delete (FR-058)',
	{ tag: '@core' },
	async ({ page }) => {
		await signIn(page);
		await page.goto('/admin/content/bo_singleton');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bo Singleton');
		await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0);

		await page.getByRole('textbox', { name: 'Tagline' }).fill(e2eName('tagline'));
		const patched = page.waitForRequest((r) => r.method() === 'PATCH' && /\/items\/bo_singleton$/.test(r.url()));
		await save(page, 'Save').click();
		expect((await patched).postDataJSON()).toEqual({ tagline: e2eName('tagline') });

		await page.goto('/admin/content/bo_singleton/1');
		await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();
	},
);

test('tab title and a read-only form for a viewer (FR-051, FR-098)', { tag: '@core' }, async ({ page }) => {
	await signIn(page, VIEWER);
	await openItem(page, 'bo_content', 2);

	await expect(page).toHaveTitle('Bo Content | Content 02 · Backoffice');
	await expect(title(page)).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Not Allowed' }).first()).toBeDisabled();
});

test('a string id typed by hand: refused when its field is left, saved once it is right (D-275)', async ({ page }) => {
	const KEYS = 'web_e2e_item_keys';
	const drop = () => api.call('DELETE', `/collections/${KEYS}`).catch(() => undefined);
	await drop();

	await api.call('POST', '/collections', {
		data: {
			collection: KEYS,
			schema: {},
			meta: {},
			fields: [
				{
					field: 'id',
					type: 'string',
					meta: { interface: 'input' },
					schema: { is_primary_key: true, has_auto_increment: false },
				},
				{ field: 'name', type: 'string', meta: { interface: 'input' }, schema: {} },
			],
		},
	});

	try {
		const posts: string[] = [];
		page.on('request', (r) => {
			if (r.method() === 'POST' && r.url().endsWith(`/items/${KEYS}`)) posts.push(r.postData() ?? '');
		});

		await signIn(page);
		await openItem(page, KEYS, '+');
		const id = page.getByRole('textbox', { name: 'ID', exact: true });
		const message = page.locator('[data-field="id"]').getByText('Only unaccented letters');

		await id.fill('đơn hàng');
		await expect(message).toBeHidden();
		await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Đơn hàng');
		await expect(message).toBeVisible();
		await expect(id).toHaveAttribute('aria-invalid', 'true');

		await saveOption(page, 'Save and Stay');
		await expect(page.getByText('The following fields have invalid values:')).toBeVisible();
		expect(posts).toEqual([]);

		await id.fill('don-hang_01.A:1');
		await expect(message).toBeHidden();
		await saveOption(page, 'Save and Stay');
		await expect(page).toHaveURL(new RegExp(`/admin/content/${KEYS}/don-hang_01\\.A(:|%3A)1$`));
		expect(posts).toHaveLength(1);

		// The page opens again from its address, with a dot and a colon in the id.
		await page.reload();
		await expect(id).toHaveValue('don-hang_01.A:1');

		// An item whose id has accents already (made through the API) is saved when its id is not changed.
		await api.call('POST', `/items/${KEYS}`, { data: { id: 'đơn cũ', name: 'Old' } });
		await openItem(page, KEYS, encodeURIComponent('đơn cũ'));
		await page.getByRole('textbox', { name: 'Name', exact: true }).fill('New');
		await save(page).click();
		await expect(page).toHaveURL(new RegExp(`/admin/content/${KEYS}$`));
		expect(await api.call('GET', `/items/${KEYS}/${encodeURIComponent('đơn cũ')}`)).toMatchObject({ name: 'New' });
	} finally {
		await drop();
	}
});

test('repeater: "View Raw Value" in the row menu shows the row JSON read-only (013 D-197)', async ({ page }) => {
	await signIn(page);
	await openItem(page, 'bo_std', 1);

	const trigger = page.getByRole('button', { name: 'Options for Row B (1)' });
	await trigger.click();
	await page.getByRole('menuitem', { name: 'View Raw Value' }).click();

	const dialog = page.getByRole('dialog', { name: 'View Raw Value' });
	await expect(dialog).toContainText('"title": "Row B"');
	await expect(dialog).toContainText('"count": 1');

	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(trigger).toBeFocused();
});

// Spec 046 (D-252, D-252.2, D-252.4; contracts/tests.md, cases 1 to 8). The three configurations share a database that has
// the column, so the app follows it at Directus too (FR-022). The setting is one for the whole project: it goes back to
// what it was after the file.
test.describe('default save action (spec 046)', () => {
	const SETTING = 'bo_default_save_action';
	let original: unknown;
	let fixtures: Fixtures;

	test.beforeAll(async () => {
		original = (await api.getSettings())[SETTING];
		fixtures = new Fixtures(api);
	});

	test.afterAll(async () => {
		await setAction(original);
		await fixtures.cleanup();
	});

	/** A page load reads the settings, from the response cache when it still has them (research R7). */
	async function setAction(value: unknown) {
		await api.patchSettings({ [SETTING]: value });
		await api.call('POST', '/utils/cache/clear');
	}

	const userWith = async (name: string, options: PolicyOptions) =>
		fixtures.user(name, { role: await fixtures.role(name, options) });

	const titled = async (name: string) =>
		(
			await api.call<{ id: number }[]>(
				'GET',
				`/items/bo_content?fields=id&limit=-1&filter[title][_starts_with]=${encodeURIComponent(e2eName(name))}`,
			)
		).length;

	const total = async () =>
		Number((await api.call<{ count: { id: number } }[]>('GET', '/items/bo_content?aggregate[count]=id'))[0]!.count.id);

	test('chosen at Settings > Project: the button saves and stays, by keyboard', { tag: '@core' }, async ({ page }) => {
		await setAction(null);
		await signIn(page);
		// The Content tile opens the collection that was open last.
		await openCollection(page, 'bo_content');
		await page.goto('/admin/settings/project');
		await page.locator(`main [data-field="${SETTING}"]`).getByRole('combobox').click();
		await page.getByRole('option', { name: 'Save and Stay' }).click();
		const patched = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith('/settings'));
		await save(page, 'Save').click();
		expect((await patched).request().postDataJSON()).toEqual({ [SETTING]: 'save-and-stay' });

		// The same tab, without loading the page again (FR-014).
		await (await moduleBar(page)).getByRole('link', { name: 'Content', exact: true }).click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
		await page.getByRole('link', { name: 'Create Item' }).click();
		await title(page).fill(e2eName('046 new'));
		await save(page, 'Save and Stay').press('Enter');
		await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\d+$/);

		await title(page).fill(e2eName('046 changed'));
		const url = page.url();
		// The button is disabled while saving as well: wait for the answer first.
		const saved = page.waitForResponse(
			(r) => r.request().method() === 'PATCH' && /\/items\/bo_content\/\d+/.test(r.url()),
		);
		await save(page, 'Save and Stay').press('Enter');
		expect((await saved).ok()).toBe(true);
		await expect(save(page, 'Save and Stay')).toBeDisabled();
		await expect(page).toHaveURL(url);
		expect((await api.call<{ title: string }>('GET', `/items/bo_content/${url.split('/').at(-1)}`)).title).toBe(
			e2eName('046 changed'),
		);

		// Tab goes on after the button, not from the top of the page (FR-029).
		await page.keyboard.press('Tab');
		const goesOn = await save(page, 'Save and Stay').evaluate((button) => {
			const next = document.activeElement;
			return (
				next !== null &&
				next !== document.body &&
				(button.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
			);
		});
		expect(goesOn).toBe(true);
	});

	test('save and create new, twice in a row: a blank form each time, no empty item (D-252.4)', async ({ page }) => {
		await setAction('save-and-create-new');
		await signIn(page);
		await openItem(page, 'bo_content', '+');
		const before = await total();

		for (const round of [1, 2]) {
			await title(page).fill(e2eName(`046 row ${round}`));
			await save(page, 'Save and Create New').click();
			await expect(title(page)).toHaveValue('');
			await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\+$/);
			await expect(page.locator('main [data-field]').locator(':focus')).toHaveCount(1);

			await expect(save(page, 'Save and Create New')).toBeDisabled();
			await save(page, 'Save and Create New').click({ force: true });
			await page.keyboard.press('Control+s');
			expect(await total()).toBe(before + round);
		}
	});

	test('the menu leaves the action of the button out and has "Save and Quit" (FR-012)', async ({ page }) => {
		await setAction('save-and-create-new');
		await signIn(page);
		await openItem(page, 'bo_content', '+');
		await title(page).fill(e2eName('046 quit'));

		await page.getByRole('button', { name: 'More Save Options' }).click();
		await expect(page.getByRole('menuitem', { name: 'Save and Create New' })).toHaveCount(0);
		await page.getByRole('menuitem', { name: 'Save and Quit' }).click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
		expect(await titled('046 quit')).toBe(1);
	});

	test('app access alone reads the setting; without create permission it saves and quits (FR-005, FR-008)', async ({
		page,
		browser,
		baseURL,
	}) => {
		const all = { read: ['bo_content'], update: ['bo_content'] };
		const writer = await userWith('046-writer', { ...all, create: ['bo_content'] });
		const updater = await userWith('046-updater', all);
		const { id } = await api.call<{ id: number }>('POST', '/items/bo_content', {
			data: { title: e2eName('046 shared') },
		});
		await setAction('save-and-create-new');

		await signIn(page, writer);
		await openItem(page, 'bo_content', id);
		await title(page).fill(e2eName('046 shared by writer'));
		await save(page, 'Save and Create New').click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\+$/);

		const context = await browser.newContext({ baseURL: baseURL! });
		const other = await context.newPage();
		await signIn(other, updater);
		await openItem(other, 'bo_content', id);
		await title(other).fill(e2eName('046 shared by updater'));
		await save(other).click();
		await expect(other).toHaveURL(/\/admin\/content\/bo_content$/);
		await context.close();
	});

	test('singleton: "Save", stays on its page, no menu (FR-008)', async ({ page }) => {
		await setAction('save-and-create-new');
		await signIn(page);
		await page.goto('/admin/content/bo_singleton');
		await page.getByRole('textbox', { name: 'Tagline' }).fill(e2eName('046 tagline'));
		await expect(page.getByRole('button', { name: 'More Save Options' })).toHaveCount(0);

		await save(page, 'Save').click();
		await expect(save(page, 'Save')).toBeDisabled();
		await expect(page).toHaveURL(/\/admin\/content\/bo_singleton$/);
		await expect
			.poll(async () => (await api.call<{ tagline: string }>('GET', '/items/bo_singleton')).tagline)
			.toBe(e2eName('046 tagline'));
	});

	test('an API without the key: save and quit as before (FR-010)', async ({ page }) => {
		await setAction('save-and-stay');
		let removed = 0;
		await page.route(
			(url) => url.pathname.endsWith('/settings') && !url.pathname.includes('/admin/'),
			async (route) => {
				if (route.request().method() !== 'GET') return route.fallback();
				const response = await route.fetch();
				const body = await response.json();
				if (body.data && SETTING in body.data) removed++;
				delete body.data?.[SETTING];
				return route.fulfill({ response, json: body });
			},
		);

		await signIn(page);
		await openItem(page, 'bo_content', '+');
		expect(removed).toBeGreaterThan(0);
		await title(page).fill(e2eName('046 no key'));
		await save(page).click();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
	});

	test('save and stay on a new item its author may not read: the list and the notice (FR-007a)', async ({ page }) => {
		const author = await userWith('046-author', {
			read: ['bo_content'],
			readFilter: { id: { _lt: 0 } },
			create: ['bo_content'],
		});
		await setAction('save-and-stay');
		await signIn(page, author);
		await openItem(page, 'bo_content', '+');
		await title(page).fill(e2eName('046 unreadable'));
		await save(page, 'Save and Stay').click();

		await expect(page.getByRole('status').filter({ hasText: 'Item Created' })).toBeVisible();
		await expect(page).toHaveURL(/\/admin\/content\/bo_content$/);
		expect(await titled('046 unreadable')).toBe(1);
	});

	test('Ctrl+S twice while the first save runs: one item (D-252.4)', async ({ page }) => {
		await setAction(null);
		await signIn(page);
		let posts = 0;
		await page.route(/\/items\/bo_content(\?|$)/, async (route) => {
			if (route.request().method() === 'POST') {
				posts++;
				await new Promise((resolve) => setTimeout(resolve, 1_500));
			}
			await route.continue();
		});

		await openItem(page, 'bo_content', '+');
		await title(page).fill(e2eName('046 twice'));
		await page.keyboard.press('Control+s');
		await page.keyboard.press('Control+s');
		await expect(page).toHaveURL(/\/admin\/content\/bo_content\/\d+$/);
		expect(posts).toBe(1);
		expect(await titled('046 twice')).toBe(1);
	});
});
