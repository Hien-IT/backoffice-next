// Spec 038 (US1, US2, T044, D-222, D-222.3, recipe Q-56): temporary lockout. At proxy-api and cors (the API is
// Backoffice) a user whose access policy has the rule "3 failures, 60 minutes" fails three times, is then refused with
// the right password (the wrong-password message), an admin sees the lockout notice above the form of the user page and
// unlocks; the user signs in. At proxy-directus (the API is Directus) a lock end in the future shows no notice. The rule
// sits on the test role's access policy, never on the system default, so no other spec's user is locked. Data is removed
// in afterAll.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, DATA_PREFIX, e2eConfig, isCors } from './helpers/config.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';
const run = Date.now().toString(36);

let api: AdminApi;
let fixtures: Fixtures;
let passwordPolicy: string | undefined;
let role: string;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);

	if (BACKOFFICE_API) {
		passwordPolicy = (
			await api.createPasswordPolicy({ name: `${DATA_PREFIX} lockout ${run}`, lockout_attempts: 3, lockout_minutes: 60 })
		).id;
	}

	role = await fixtures.role(`lockout ${run}`, { app: true, ...(passwordPolicy ? { passwordPolicy } : {}) });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
	if (passwordPolicy) await api.deletePasswordPolicy(passwordPolicy).catch(() => undefined);
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
}

async function signOut(page: Page) {
	await page.goto('/admin/logout');
	await expect(page).toHaveURL(/reason=SIGN_OUT/);
}

const notice = (page: Page) => page.locator('main .lockout-notice');

async function scan(page: Page) {
	// Like users-sessions.spec.ts: a notice fading in has a mixed color for axe.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('main')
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

test('three failures lock the user; the admin sees the notice and unlocks; the user signs in (US1, US2)', async ({
	page,
}) => {
	test.skip(!BACKOFFICE_API, 'the lockout is Backoffice only');
	const user: TestUser = await fixtures.user('lockout', { role });

	for (let i = 0; i < 3; i++) {
		await signIn(page, { email: user.email, password: 'Wrong-password-0' });
		await expect(page.getByText('Wrong username or password')).toBeVisible();
	}

	// The right password during the lock: the same message as a wrong one (FR-012).
	await signIn(page, user);
	await expect(page.getByText('Wrong username or password')).toBeVisible();
	await expect(page).toHaveURL(/\/admin\/login/);

	await resetLastPage(api);
	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page, `/users/${user.id}`);

	await expect(notice(page)).toContainText('This account is temporarily locked after failed logins until');
	// Above the form card: before the first field in the page.
	expect(
		await notice(page).evaluate(
			(el) =>
				!!(el.compareDocumentPosition(document.querySelector('main [data-field]')!) & Node.DOCUMENT_POSITION_FOLLOWING),
		),
	).toBe(true);
	if (!isCors) await scanBothThemes(page);

	const unlock = page.waitForResponse(
		(r) => r.request().method() === 'POST' && r.url().endsWith(`/backoffice/users/${user.id}/unlock`),
	);
	// Owner 2026-12-06: Unlock asks first; Cancel comes first and has the focus.
	await notice(page).getByRole('button', { name: 'Unlock', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: 'Unlock this account?' });
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Unlock', exact: true }).click();
	expect((await unlock).status()).toBe(204);
	await expect(dialog).toHaveCount(0);
	await expect(notice(page)).toHaveCount(0);
	await expect(page.getByText('Temporary lock removed')).toBeVisible();
	await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

	await signOut(page);
	await signIn(page, user);
	await expect(page).not.toHaveURL(/\/login/);
});

test('when the API is Directus a lock end in the future shows no notice (FR-027)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'only proxy-directus');
	const user = await fixtures.user('lockout-directus', { role });
	// Directus writes the column like any other (D-222.4).
	await api.call('PATCH', `/users/${user.id}`, {
		data: { bo_locked_until: new Date(Date.now() + 3_600_000).toISOString() },
	});

	await resetLastPage(api);
	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page, `/users/${user.id}`);
	await expect(page.locator('main [data-field="email"]')).toBeVisible();
	await expect(notice(page)).toHaveCount(0);
});
