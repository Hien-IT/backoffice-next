// Spec 036 (US1, US2, US3, US5, T045, contracts/tests.md): the Sessions card of the user page. At proxy-api and cors
// (the API is Backoffice) a test user signed in in two browser contexts sees two sessions, signs the other one out (the
// other context lands on the login page at its next navigation), then signs out all other sessions; an admin signs out
// every session of that user; a user who may read and update directus_users gets no card on another user's page. At
// proxy-directus (the API is Directus) the first read answers 404 and the card is not there. The test users are created
// per run; the sessions of the shared admin are never revoked.
import { AxeBuilder } from '@axe-core/playwright';
import type { Browser, Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, e2eConfig, webUrl } from './helpers/config.js';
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
	// US3 scenario 4: read and update on directus_users is not enough to see another user's sessions.
	const role = await fixtures.role('sessions', { app: true, read: ['directus_users'], update: ['directus_users'] });
	owner = await fixtures.user('sessions-owner', { role });
	other = await fixtures.user('sessions-other', { role });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
	await expect(page).not.toHaveURL(/\/login/);
}

/** A second browser (another device) signed in as `user`. */
async function secondDevice(browser: Browser, user: TestUser): Promise<Page> {
	const context = await browser.newContext({ baseURL: webUrl });
	const page = await context.newPage();
	await signIn(page, user);
	return page;
}

/** The next navigation of a revoked device ends on the login page. */
async function expectSignedOut(page: Page) {
	await page.reload();
	await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
}

const card = (page: Page) => page.getByTestId('user-sessions');
const rows = (page: Page) => card(page).locator('tbody tr');
const dialog = (page: Page) => page.getByRole('dialog');

async function scan(page: Page) {
	// Like users-passkey.spec.ts: a notice fading in has a mixed color for axe.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('[data-testid="user-sessions"], [role="dialog"]')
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

test('no Sessions card when the API is Directus (US5)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'the card shows when the API is Backoffice');
	await signIn(page, owner);

	const probe = page.waitForResponse((r) => r.url().includes('/backoffice/users/me/sessions'));
	await openUsers(page, `/users/${owner.id}`);
	expect((await probe).status()).toBe(404);
	await expect(card(page)).toHaveCount(0);
});

test('own sessions: list, sign out the other device, then all other sessions (US1, US2)', async ({ page, browser }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no sessions routes at Directus');
	const device = await secondDevice(browser, owner);
	await signIn(page, owner);
	await openUsers(page, `/users/${owner.id}`);

	await expect(rows(page)).toHaveCount(2);
	const current = rows(page).filter({ hasText: 'This device' });
	await expect(current).toHaveCount(1);
	await expect(current.getByRole('button')).toHaveCount(0);
	await scanBothThemes(page);

	// Keyboard only: open, Esc, open again, Tab past Cancel to the sign-out button, Enter.
	const revoke = card(page).getByRole('button', { name: /^Sign out session: / });
	await revoke.focus();
	await page.keyboard.press('Enter');
	await expect(dialog(page)).toContainText('Sign out this session?');
	await scanBothThemes(page);
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(revoke).toBeFocused();

	await page.keyboard.press('Enter');
	await expect(dialog(page).getByRole('button', { name: 'Cancel' })).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(dialog(page).getByRole('button', { name: 'Sign out session', exact: true })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
	await expect(rows(page)).toHaveCount(1);
	await expectSignedOut(device);

	// Sign in again on the second device, then sign out all other sessions from the first.
	await signIn(device, owner);
	await page.reload();
	await expect(rows(page)).toHaveCount(2);
	await card(page).getByRole('button', { name: 'Sign out all other sessions' }).click();
	await expect(dialog(page)).toContainText('1 other session(s) will be signed out.');
	await dialog(page).getByRole('button', { name: 'Sign out all other sessions' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(rows(page)).toHaveCount(1);
	await expect(card(page).getByRole('button', { name: 'Sign out all other sessions' })).toBeDisabled();
	await expectSignedOut(device);

	// This device still works.
	await page.reload();
	await expect(page).not.toHaveURL(/\/login/);
	await expect(card(page)).toBeVisible();
	await device.context().close();
});

test('an admin signs out every session of another user (US3)', async ({ page, browser }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no sessions routes at Directus');
	const device = await secondDevice(browser, owner);
	await signIn(page, ADMIN);
	await openUsers(page, `/users/${owner.id}`);

	await expect(rows(page)).not.toHaveCount(0);
	await expect(card(page)).not.toContainText('This device');
	await card(page).getByRole('button', { name: 'Sign out all sessions' }).click();
	await expect(dialog(page)).toContainText('session(s) of this user will be signed out.');
	await dialog(page).getByRole('button', { name: 'Sign out all sessions' }).click();
	await expect(card(page)).toContainText('No active sessions');
	await expectSignedOut(device);

	// The admin is still signed in.
	await page.reload();
	await expect(page).not.toHaveURL(/\/login/);
	await device.context().close();
});

test('a user who may update directus_users gets no card on another user page (US3)', async ({ page, apiRequests }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no sessions routes at Directus');
	await signIn(page, owner);
	await openUsers(page, `/users/${other.id}`);

	await expect(page.locator('[data-field="email"]')).toBeVisible();
	await expect(card(page)).toHaveCount(0);
	expect(apiRequests.filter((r) => r.path.startsWith(`/backoffice/users/${other.id}/sessions`))).toEqual([]);
});
