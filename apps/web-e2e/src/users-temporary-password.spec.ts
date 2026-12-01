// Spec 034 (US1, US2, US3, T032, D-217.3): temporary passwords. At proxy-api and cors (the API is Backoffice) an admin
// sets a password and turns on "Require Password Change at Login" right after the Password field; the user who signs in
// with it sees only /change-password until a new password is saved. At proxy-directus (the API is Directus, no
// /backoffice/users/me/password) the flag sends no one anywhere. The test user is created per run; the shared admin
// password is never changed.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, e2eConfig } from './helpers/config.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';
const TEMPORARY = 'Temporary-pass-1';
const NEW = 'Brand-new-pass-2';
const COLUMN = 'bo_password_change_required';

let api: AdminApi;
let fixtures: Fixtures;
let role: string;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	// App access only: the minimal app permissions, no update on directus_users (FR-017).
	role = await fixtures.role('temporary password', { app: true });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

async function signOut(page: Page) {
	await page.goto('/admin/logout');
	await expect(page).toHaveURL(/reason=SIGN_OUT/);
}

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
}

async function flagged(name: string): Promise<TestUser> {
	const user = await fixtures.user(name, { role });
	await api.call('PATCH', `/users/${user.id}`, { data: { password: TEMPORARY, [COLUMN]: true } });
	return { ...user, password: TEMPORARY };
}

// Password inputs have no textbox role: by their label.
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });

async function scan(page: Page) {
	// Like users-passkey.spec.ts: a notice fading in has a mixed color for axe.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
	return results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary ?? ''}`.slice(0, 300)));
}

test('an admin sets a temporary password with the toggle right after Password (US1)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'the toggle placement is Backoffice only; Directus shows it at the end of the form');
	const user = await fixtures.user('temp-admin-set', { role });

	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page, `/users/${user.id}`);

	const password = page.locator('[data-field="password"]');
	const toggle = page.locator(`[data-field="${COLUMN}"]`);
	await expect(toggle).toBeVisible();
	// The toggle is the next field of the form.
	expect(
		await password.evaluate((el, column) => el.nextElementSibling?.getAttribute('data-field') === column, COLUMN),
	).toBe(true);

	await password.locator('input').fill(TEMPORARY);
	await toggle.getByRole('checkbox').click();
	await expect(toggle.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/users$/);

	const saved = await api.call<Record<string, unknown>>('GET', `/users/${user.id}?fields=${COLUMN}`);
	expect(saved[COLUMN]).toBe(true);
});

test('the flagged user is kept on /change-password until a new password is saved (US2)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no change-password route at Directus');
	const user = await flagged('temp-change');

	await signIn(page, user);
	await expect(page).toHaveURL(/\/admin\/change-password/);
	await expect(page.getByRole('heading', { level: 1, name: 'Change Password' })).toBeVisible();
	expect(await scan(page)).toEqual([]);

	// Any other page sends back here, keeping where the user wanted to go.
	await page.goto('/admin/content');
	await expect(page).toHaveURL(/\/admin\/change-password\?redirect=/);

	// Two different passwords: the error on the second field, nothing sent.
	await field(page, 'New Password').fill(NEW);
	await field(page, 'Confirm New Password').fill(`${NEW}x`);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Passwords do not match')).toBeVisible();
	await expect(field(page, 'Confirm New Password')).toHaveAttribute('aria-invalid', 'true');

	// The temporary password again: refused.
	await field(page, 'New Password').fill(TEMPORARY);
	await field(page, 'Confirm New Password').fill(TEMPORARY);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('alert')).toContainText('The new password must be different from the current one.');
	expect(await scan(page)).toEqual([]);

	// A new password: into the app, the page the user asked for.
	await field(page, 'New Password').fill(NEW);
	await field(page, 'Confirm New Password').fill(NEW);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/content/);

	// The page stays reachable only while the flag is on.
	await page.goto('/admin/change-password');
	await expect(page).not.toHaveURL(/change-password/);

	await signOut(page);
	await signIn(page, { email: user.email, password: TEMPORARY });
	await expect(page.getByText('Wrong username or password')).toBeVisible();
	await signIn(page, { email: user.email, password: NEW });
	await expect(page).not.toHaveURL(/\/login|change-password/);
});

test('a reload keeps the change page; sign out leaves it (US2 scenarios 3, 11)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no change-password route at Directus');
	const user = await flagged('temp-reload');

	await signIn(page, user);
	await expect(page).toHaveURL(/\/admin\/change-password/);
	await page.reload();
	await expect(page).toHaveURL(/\/admin\/change-password/);
	await expect(field(page, 'New Password')).toBeVisible();

	await page.getByRole('link', { name: 'Sign Out', exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/login/);
});

test('when the API is Directus the flag sends no one to a change page (US3)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'only proxy-directus');
	const user = await flagged('temp-directus');

	await signIn(page, user);
	await expect(page).not.toHaveURL(/\/login|change-password/);
	await expect(page.getByRole('main')).toBeVisible();
});
