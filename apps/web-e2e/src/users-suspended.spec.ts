// Owner 2026-12-06 (D-223, recipe Q-57): a suspended user gets a notice above the form of the user page with an
// Activate button, at both APIs (Suspended is a DR status). The admin activates after the confirm dialog; the user signs
// in. Data is removed in
// afterAll.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, isCors } from './helpers/config.js';
import { Fixtures } from './helpers/fixtures.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const run = Date.now().toString(36);

let api: AdminApi;
let fixtures: Fixtures;
let role: string;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	role = await fixtures.role(`suspended ${run}`, { app: true });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
}

const notice = (page: Page) => page.locator('main .suspended-notice');

async function scan(page: Page) {
	// Like users-lockout.spec.ts: a notice fading in has a mixed color for axe.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('main')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test('a suspended user: the admin sees the notice above the form and activates; the user signs in', async ({ page }) => {
	const user = await fixtures.user('suspended', { role, status: 'suspended' });

	await resetLastPage(api);
	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page, `/users/${user.id}`);

	await expect(notice(page)).toContainText('This account is suspended');
	expect(
		await notice(page).evaluate(
			(el) =>
				!!(el.compareDocumentPosition(document.querySelector('main [data-field]')!) & Node.DOCUMENT_POSITION_FOLLOWING),
		),
	).toBe(true);
	if (!isCors) {
		expect(await scan(page)).toEqual([]);
		await page.evaluate(() => document.documentElement.classList.add('dark'));
		expect(await scan(page)).toEqual([]);
		await page.evaluate(() => document.documentElement.classList.remove('dark'));
	}

	const patch = page.waitForResponse(
		(r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname.endsWith(`/users/${user.id}`),
	);
	// Owner 2026-12-06: Activate asks first; Cancel comes first and has the focus.
	await notice(page).getByRole('button', { name: 'Activate', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: 'Activate this account?' });
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Activate', exact: true }).click();
	expect((await patch).status()).toBe(200);
	await expect(dialog).toHaveCount(0);
	await expect(notice(page)).toHaveCount(0);
	await expect(page.getByText('Account activated')).toBeVisible();
	await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
	expect((await api.call<{ status: string }>('GET', `/users/${user.id}?fields=status`)).status).toBe('active');

	await page.goto('/admin/logout');
	await expect(page).toHaveURL(/reason=SIGN_OUT/);
	await signIn(page, user);
	await expect(page).not.toHaveURL(/\/login/);
});
