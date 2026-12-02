// Spec 035 (US2, US4, T075, D-218.3, D-218.4, recipe Q-52): the password rules checklist, the rule errors and the
// expiry page. At proxy-api and cors (the API is Backoffice) the test user's role picks a password policy; on the user
// page the checklist shows on the first focus of Password and ticks while typing, a weak password is refused under the
// field, a good one saves, an old one is refused by the history; a flagged user (034) sees the checklist on
// /change-password; an expired password (the GET answer faked with page.route: real expiry is measured in parity) opens
// the change page with the expiry text. At proxy-directus there is no checklist and no redirect. Data is created per run.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, DATA_PREFIX, e2eConfig } from './helpers/config.js';
import { Fixtures, type TestUser } from './helpers/fixtures.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';
const GOOD = 'Good-password-12';
const WEAK = 'weak';
const TEMPORARY = 'Temporary-pass-13';

let api: AdminApi;
let fixtures: Fixtures;
let role: string;
let passwordPolicy: string | undefined;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);

	if (BACKOFFICE_API) {
		passwordPolicy = (
			await api.createPasswordPolicy({
				name: `${DATA_PREFIX} pp-users ${Date.now().toString(36)}`,
				min_length: 12,
				require_uppercase: true,
				require_number: true,
				history_count: 3,
			})
		).id;
	}

	role = await fixtures.role('password policy', { app: true, ...(passwordPolicy ? { passwordPolicy } : {}) });
});

test.afterAll(async () => {
	await fixtures?.cleanup();
	if (passwordPolicy) await api.deletePasswordPolicy(passwordPolicy).catch(() => undefined);
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
}

// Password inputs have no textbox role: by their label.
const input = (page: Page, name: string) => page.getByLabel(name, { exact: true });

async function scan(page: Page, include?: string) {
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
	const results = await (include ? builder.include(include) : builder).analyze();
	return results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary ?? ''}`.slice(0, 300)));
}

test('user page: the checklist on the first focus, ticks while typing; weak refused, good saved, old refused', async ({
	page,
}) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no password rules at Directus');
	const user = await fixtures.user('pp-user-page', { role });

	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);

	const rules = page.waitForRequest((r) => r.url().includes(`/backoffice/users/${user.id}/password-rules`));
	await openUsers(page, `/users/${user.id}`);
	const password = page.locator('main [data-field="password"]');
	const box = password.locator('input');
	await box.focus();
	await rules;

	const list = password.getByRole('list');
	await expect(list).toBeVisible();
	await expect(list).toContainText('At least 12 characters');
	await expect(list).toContainText('An uppercase letter');
	await expect(list).toContainText('A number');
	await expect(list).toContainText('Not one of your last 3 passwords');
	// The input points at the checklist.
	const id = await list.getAttribute('id');
	expect(await box.getAttribute('aria-describedby')).toContain(id!);

	await box.fill('abc');
	await expect(list.getByRole('listitem').filter({ hasText: 'At least 12 characters' })).toContainText('Not met yet');
	await box.fill(GOOD);
	await expect(list.getByRole('listitem').filter({ hasText: 'At least 12 characters' })).toContainText('Met');
	// The new part of the user page: the Password field with its checklist.
	expect(await scan(page, 'main [data-field="password"]')).toEqual([]);

	// A weak password: refused, one line per broken rule in the validation notice at the top of the form, and the
	// Password field marked invalid (owner 2026-12-02: the page gives the rule errors the users collection).
	await box.fill(WEAK);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	const notice = page.getByRole('main').getByRole('alert').filter({ hasText: 'Password' });
	await expect(notice).toContainText('At least 12 characters');
	await expect(notice).toContainText('An uppercase letter');
	await expect(notice).toContainText('A number');
	await expect(box).toHaveAttribute('aria-invalid', 'true');
	await expect(page).toHaveURL(new RegExp(`/users/${user.id}$`));

	// A good one: saved.
	await box.fill(GOOD);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/admin\/users$/);

	// The password the user was created with is one of the last 3: refused.
	await openUsers(page, `/users/${user.id}`);
	const reused = page.locator('main [data-field="password"] input');
	await reused.fill(user.password);
	const refused = page.waitForResponse(
		(r) => r.request().method() === 'PATCH' && r.url().includes(`/users/${user.id}`),
	);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	const answer = await refused;
	expect(answer.status()).toBe(400);
	expect(JSON.stringify(await answer.json())).toContain('password_history');
	await expect(page.getByRole('main').getByRole('alert').filter({ hasText: 'Password' })).toContainText(
		'Not one of your last 3 passwords',
	);
	await expect(reused).toHaveAttribute('aria-invalid', 'true');
});

test('a flagged user sees the checklist on /change-password (US2 with 034)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no change-password route at Directus');
	const user: TestUser = await fixtures.user('pp-change', { role });
	await api.call('PATCH', `/users/${user.id}`, { data: { password: TEMPORARY, bo_password_change_required: true } });

	await signIn(page, { email: user.email, password: TEMPORARY });
	await expect(page).toHaveURL(/\/admin\/change-password/);
	await expect(page.getByText('At least 12 characters')).toBeVisible();

	await input(page, 'New Password').fill(WEAK);
	await input(page, 'Confirm New Password').fill(WEAK);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('alert')).toContainText('At least 12 characters');
	expect(await scan(page)).toEqual([]);

	await input(page, 'New Password').fill(GOOD);
	await input(page, 'Confirm New Password').fill(GOOD);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/change-password|\/login/);
});

test('an expired password opens the change page with the expiry text (US4)', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'proxy-directus: no change-password route at Directus');
	const user = await fixtures.user('pp-expired', { role });

	// Real expiry needs a clock older than the policy; parity measures it. Here the answer of the flag read is faked.
	await page.route('**/backoffice/users/me/password', (route) =>
		route.request().method() === 'GET'
			? route.fulfill({ json: { data: { change_required: true, expired: true } } })
			: route.fallback(),
	);

	await signIn(page, user);
	await expect(page).toHaveURL(/\/admin\/change-password/);
	await expect(page.getByText('Your password has expired. Set a new one to continue.')).toBeVisible();
});

test('when the API is Directus there is no checklist (proxy-directus)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'only proxy-directus');
	const user = await fixtures.user('pp-directus', { role });

	await signIn(page, ADMIN);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page, `/users/${user.id}`);
	const password = page.locator('main [data-field="password"]');
	await password.locator('input').focus();
	await password.locator('input').fill(GOOD);
	await expect(password.getByRole('list')).toHaveCount(0);
	await expect(page.getByText('Password requirements')).toHaveCount(0);
});
