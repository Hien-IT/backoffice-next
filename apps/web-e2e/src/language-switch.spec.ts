// D-242 (owner 2026-12-24): the quick language button. In the sidebar it saves the language to the own profile (the
// same value as the user page) and the page on screen stays, with what was typed; on the public pages it is kept in the
// browser and goes to the profile at the next sign-in. Data is removed in afterAll.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { moduleNavigation } from './helpers/layout.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const run = Date.now().toString(36);

let api: AdminApi;
let fixtures: Fixtures;
let role: string;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
	role = await fixtures.role(`language ${run}`, { updateSelf: ['*'] });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
});

const button = (page: Page) => page.getByTestId('language-switch');
const html = (page: Page) => page.locator('html');
const profile = async (user: TestUser) =>
	(await api.call<{ language: string | null }>('GET', `/users/${user.id}?fields=language`)).language;

async function scan(page: Page, include: string) {
	// Like users-suspended.spec.ts: a color in the middle of a transition is not the one a user reads.
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const found: string[] = [];
	for (const dark of [false, true]) {
		await page.evaluate((on) => document.documentElement.classList.toggle('dark', on), dark);
		const { violations } = await new AxeBuilder({ page })
			.include(include)
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		found.push(...violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id));
	}
	await page.evaluate(() => document.documentElement.classList.remove('dark'));
	return found;
}

test('sidebar: one press saves the own language, what was typed on the page stays @core', async ({ page }) => {
	const user = await fixtures.user('language', { role, first_name: 'Ada' });
	await page.goto('/admin/login');
	await login(page, user);
	await expect(page).not.toHaveURL(/\/login/);
	await page.goto(`/admin/users/${user.id}`);
	const firstName = page.locator('[data-field="first_name"] input');
	await expect(firstName).toHaveValue('Ada');
	await firstName.fill('Ada typed');

	await moduleNavigation(page);
	await expect(button(page)).toHaveAccessibleName('VI – Tiếng Việt');
	expect(await scan(page, 'aside#navigation')).toEqual([]);
	await button(page).focus();
	await page.keyboard.press('Enter');

	await expect(html(page)).toHaveAttribute('lang', 'vi-VN');
	await expect(button(page)).toHaveAccessibleName('EN – English');
	await expect(button(page)).toBeFocused();
	expect(await profile(user)).toBe('vi-VN');
	// The form is the same one, in Vietnamese, with the unsaved name.
	await expect(page.getByLabel('Họ', { exact: true })).toBeAttached();
	await expect(firstName).toHaveValue('Ada typed');

	// The saved value, so it is there after a reload (the unsaved name asks first).
	page.once('dialog', (dialog) => dialog.accept());
	await page.reload();
	await expect(html(page)).toHaveAttribute('lang', 'vi-VN');
	await expect(firstName).toHaveValue('Ada');

	// Below `xl` the drawer is closed again (moduleNavigation knows its English name).
	if (!(await button(page).isVisible())) await page.getByRole('button', { name: 'Mở điều hướng' }).click();
	await button(page).click();
	await expect(html(page)).toHaveAttribute('lang', 'en-US');
	expect(await profile(user)).toBe('en-US');
});

test('sign-in page: the choice stays through the sign-in, is saved to the profile and kept after signing out', async ({
	page,
}) => {
	const user = await fixtures.user('language-login', { role, language: 'en-US' });
	await page.goto('/admin/login');
	const email = page.locator('input[name="email"]');
	await email.fill(user.email);
	expect(await scan(page, 'body')).toEqual([]);

	await button(page).click();
	await expect(html(page)).toHaveAttribute('lang', 'vi-VN');
	await expect(page).toHaveTitle(/^Đăng nhập/);
	await expect(email).toHaveValue(user.email);

	await page.locator('input[name="password"]').fill(user.password);
	await page.keyboard.press('Enter');
	await expect(page).not.toHaveURL(/\/login/);
	await expect(html(page)).toHaveAttribute('lang', 'vi-VN');
	expect(await profile(user)).toBe('vi-VN');

	await page.goto('/admin/logout');
	await expect(page).toHaveURL(/reason=SIGN_OUT/);
	await expect(html(page)).toHaveAttribute('lang', 'vi-VN');
	await page.reload();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đăng nhập');
});

test('a user who may not update their own language has no button', async ({ page }) => {
	const user = await fixtures.user('language-fixed', { role: await fixtures.role(`language fixed ${run}`) });
	await page.goto('/admin/login');
	await expect(button(page)).toBeVisible();
	await login(page, user);
	await expect(page).not.toHaveURL(/\/login/);
	await moduleNavigation(page);
	await expect(page.locator('button[aria-label^="Notifications, "]')).toBeVisible();
	await expect(button(page)).toHaveCount(0);
});
