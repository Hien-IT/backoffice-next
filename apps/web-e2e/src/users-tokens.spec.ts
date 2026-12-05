// Spec 037 (US1, US2, US3, US4, T054, contracts/tests.md): the API Tokens card of the user page. At proxy-api and cors
// (the API is Backoffice) a test user creates a token, sees its value once, calls the API with it, renames it by
// keyboard and deletes it (the value then answers 401); an admin creates and deletes a token of another user; a user who
// may read and update directus_users gets no card on another user's page; the DR static Token field is not shown
// (D-221.4). At proxy-directus (the API is Directus) the first read answers 404, no card, and the Token field is there.
// The test users are created per run.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, apiUrl, e2eConfig } from './helpers/config.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';

let api: AdminApi;
let fixtures: Fixtures;
let owner: TestUser;
let other: TestUser;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	// US3: read and update on directus_users is not enough to see another user's tokens.
	const role = await fixtures.role('tokens', { app: true, read: ['directus_users'], update: ['directus_users'] });
	owner = await fixtures.user('tokens-owner', { role });
	other = await fixtures.user('tokens-other', { role });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
	await expect(page).not.toHaveURL(/\/login/);
}

/** The email of the user a token signs in, or the status when refused. */
async function whoAmI(token: string) {
	const response = await fetch(`${apiUrl}/users/me?fields=email`, { headers: { Authorization: `Bearer ${token}` } });
	return response.ok ? ((await response.json()) as { data: { email: string } }).data.email : response.status;
}

const card = (page: Page) => page.getByTestId('user-tokens');
const rows = (page: Page) => card(page).locator('tbody tr');
const dialog = (page: Page) => page.getByRole('dialog');
const tokenField = (page: Page) => page.locator('[data-field="token"]');

async function scan(page: Page) {
	// Like users-sessions.spec.ts: a notice fading in has a mixed color for axe.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('[data-testid="user-tokens"], [role="dialog"]')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

async function scanBothThemes(page: Page) {
	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.add('dark'));
	expect(await scan(page)).toEqual([]);
	await page.evaluate(() => document.documentElement.classList.remove('dark'));
}

/** Fills the create dialog and returns the value shown once. */
async function createToken(page: Page, name: string): Promise<string> {
	await card(page).getByRole('button', { name: 'Create Token' }).click();
	await expect(dialog(page)).toContainText('90 days');
	await dialog(page).getByRole('textbox', { name: 'Name' }).fill(name);
	await dialog(page).getByRole('button', { name: 'Create Token' }).click();
	await expect(dialog(page)).toContainText('Copy this token now. You will not be able to see it again.');
	const value = await dialog(page).getByRole('textbox', { name: 'Token' }).inputValue();
	expect(value).toMatch(/^bo_[\w-]{43}$/);
	return value;
}

test('no API Tokens card and the Token field shows when the API is Directus (US4, D-221.4)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'the card shows when the API is Backoffice');
	await signIn(page, ADMIN);

	const probe = page.waitForResponse((r) => r.url().includes('/backoffice/users/me/tokens'));
	await openUsers(page, `/users/${owner.id}`);
	expect((await probe).status()).toBe(404);
	await expect(page.locator('[data-field="email"]')).toBeVisible();
	await expect(card(page)).toHaveCount(0);
	await expect(tokenField(page)).toBeVisible();
});

test('own tokens: create, the value once, call the API, rename by keyboard, delete (US1, US2)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no token routes at Directus');
	await signIn(page, owner);
	await openUsers(page, `/users/${owner.id}`);

	await expect(card(page)).toContainText('No API tokens');
	// D-221.4: no DR static Token field next to the card.
	await expect(page.locator('[data-field="email"]')).toBeVisible();
	await expect(tokenField(page)).toHaveCount(0);

	const value = await createToken(page, 'E2E script');
	await scanBothThemes(page);
	expect(await whoAmI(value)).toBe(owner.email);

	// An outside click keeps the value dialog; Done closes it and the value is gone from the page.
	await page.mouse.click(5, 5);
	await expect(dialog(page)).toBeVisible();
	await dialog(page).getByRole('button', { name: 'Done' }).click();
	await expect(dialog(page)).toHaveCount(0);
	expect(await page.content()).not.toContain(value);
	await expect(card(page).getByRole('button', { name: 'Create Token' })).toBeFocused();

	await expect(rows(page)).toHaveCount(1);
	await expect(rows(page)).toContainText('E2E script');
	await expect(rows(page)).toContainText(`…${value.slice(-4)}`);
	await scanBothThemes(page);

	// Rename by keyboard: the row menu, Rename token, a new name, Enter.
	const actions = card(page).getByRole('button', { name: 'Token actions: E2E script' });
	await actions.focus();
	await page.keyboard.press('Enter');
	await page.getByRole('menuitem', { name: /Rename token/ }).focus();
	await page.keyboard.press('Enter');
	const rename = dialog(page).getByRole('textbox', { name: 'Name' });
	await expect(rename).toHaveValue('E2E script');
	await rename.fill('E2E script v2');
	await page.keyboard.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
	await expect(rows(page)).toContainText('E2E script v2');

	// Delete: the name in the dialog, then the value is refused.
	await card(page).getByRole('button', { name: 'Token actions: E2E script v2' }).click();
	await page.getByRole('menuitem', { name: /Delete/ }).click();
	await expect(dialog(page)).toContainText('Anything still using "E2E script v2" will be refused.');
	await scanBothThemes(page);
	await dialog(page).getByRole('button', { name: 'Delete' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(card(page)).toContainText('No API tokens');
	expect(await whoAmI(value)).toBe(401);
});

test('an admin creates and deletes a token of another user (US3)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no token routes at Directus');
	await signIn(page, ADMIN);
	await openUsers(page, `/users/${other.id}`);
	await expect(tokenField(page)).toHaveCount(0);

	const value = await createToken(page, 'Service');
	await expect(dialog(page)).toContainText('This token acts as');
	expect(await whoAmI(value)).toBe(other.email);
	await dialog(page).getByRole('button', { name: 'Done' }).click();

	await expect(card(page).getByRole('button', { name: /^Token actions/ })).toHaveCount(0);
	await card(page).getByRole('button', { name: 'Delete token: Service' }).click();
	await expect(dialog(page)).toContainText('This token acts as');
	await dialog(page).getByRole('button', { name: 'Delete' }).click();
	await expect(dialog(page)).toHaveCount(0);
	expect(await whoAmI(value)).toBe(401);
});

test('a user who may update directus_users gets no card on another user page (US3)', async ({ page, apiRequests }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no token routes at Directus');
	await signIn(page, owner);
	await openUsers(page, `/users/${other.id}`);

	await expect(page.locator('[data-field="email"]')).toBeVisible();
	await expect(card(page)).toHaveCount(0);
	expect(apiRequests.filter((r) => r.path.startsWith(`/backoffice/users/${other.id}/tokens`))).toEqual([]);
});
