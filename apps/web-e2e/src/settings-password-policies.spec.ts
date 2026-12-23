// Spec 035 (US1, T074, D-218.3, recipe Q-53): Settings > Password Policies. At proxy-api and cors (the API is
// Backoffice) an admin creates a policy with the fields of the mockup, gets the server errors under the right field,
// picks it as the system default on Project and on an access policy (right after Enforce TFA), and deletes it while in
// use (the dialog lists where; both selects are empty after). At proxy-directus (no /backoffice/password-policies) there
// is no entry, the route is the Settings not-found page and neither select exists. Data is removed in afterAll.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { ADMIN, CONTENT_URL, DATA_PREFIX, e2eConfig } from './helpers/config.js';
import { moduleNavigation } from './helpers/layout.js';
import { login, resetLastPage } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';

const BACKOFFICE_API = e2eConfig !== 'proxy-directus';
const run = Date.now().toString(36);
const NAME = `${DATA_PREFIX} pp ${run}`;

let api: AdminApi;
let originalDefault: string | null = null;
let accessPolicy: string | undefined;
const created: string[] = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	if (!BACKOFFICE_API) return;

	originalDefault =
		(await api.call<{ bo_password_policy?: string | null }>('GET', '/settings?fields=bo_password_policy'))
			.bo_password_policy ?? null;
	accessPolicy = (await api.createPolicy({ name: `${DATA_PREFIX} pp-access ${run}`, icon: 'badge' })).id;
});

test.afterAll(async () => {
	if (!BACKOFFICE_API) return;

	await api.call('PATCH', '/settings', { data: { bo_password_policy: originalDefault } }).catch(() => undefined);
	if (accessPolicy) await api.deletePolicy(accessPolicy).catch(() => undefined);

	const left = await api
		.call<{ id: string; name: string }[]>('GET', '/backoffice/password-policies?fields=id,name&limit=-1')
		.catch(() => []);

	for (const row of left.filter((r) => r.name.startsWith(`${DATA_PREFIX} pp`) || created.includes(r.id))) {
		await api.deletePasswordPolicy(row.id).catch(() => undefined);
	}
});

async function open(page: Page, path: string) {
	await resetLastPage(api);
	await page.goto('/admin/login');
	await login(page, ADMIN);
	await expect(page).toHaveURL(CONTENT_URL);
	await page.goto(`/admin${path}`);
}

const field = (page: Page, name: string) => page.locator(`main [data-field="${name}"]`);

async function scan(page: Page) {
	await page.addStyleTag({
		content: '*, *::before, *::after { transition: none !important; animation: none !important; }',
	});
	const results = await new AxeBuilder({ page })
		.include('main')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

async function pick(page: Page, name: string, option: string) {
	await field(page, name).getByRole('combobox').click();
	await page.getByRole('option', { name: option, exact: true }).click();
}

test('no entry, a not-found page and no selects when the API is Directus (proxy-directus)', async ({ page }) => {
	test.skip(BACKOFFICE_API, 'the pages exist at Backoffice only');

	await open(page, '/settings/project');
	await expect(field(page, 'project_name')).toBeVisible();
	await expect(page.locator('a[href$="/settings/password-policies"]')).toHaveCount(0);
	// Directus has no select: the column shows as a plain field of its directus_fields row at the end of the form.
	await expect(field(page, 'bo_password_policy').getByRole('combobox')).toHaveCount(0);

	await page.goto('/admin/settings/password-policies');
	await expect(page.getByRole('link', { name: 'Create Password Policy' })).toHaveCount(0);
});

test('create a policy with the fields of the mockup; server errors land under the right field', async ({ page }) => {
	test.skip(!BACKOFFICE_API, 'the pages exist at Backoffice only');

	await open(page, '/settings/project');
	// The sub-menu row (below `xl` the navigation is a drawer to open first).
	await expect((await moduleNavigation(page)).locator('a[href$="/settings/password-policies"]')).toBeVisible();
	await page.goto('/admin/settings/password-policies');
	await expect(page.getByRole('heading', { level: 1, name: 'Password Policies' })).toBeVisible();
	expect(await scan(page)).toEqual([]);

	await page.getByRole('link', { name: 'Create Password Policy' }).first().click();
	await expect(page).toHaveURL(/\/settings\/password-policies\/\+$/);

	// The twelve fields in the order of the mockup (spec 038: the two lockout rules on the last row, after Regex).
	const order = await page
		.locator('main [data-field]')
		.evaluateAll((els) => els.map((el) => el.getAttribute('data-field')));
	expect(order).toEqual([
		'name',
		'min_length',
		'require_uppercase',
		'require_lowercase',
		'require_number',
		'require_special',
		'expiry_days',
		'min_age_days',
		'history_count',
		'regex',
		'lockout_attempts',
		'lockout_minutes',
	]);

	// Every field has a note under it (owner 2026-12-24).
	await expect(
		field(page, 'min_length').getByText('The fewest characters a password may have, 1 to 128.'),
	).toBeVisible();
	await expect(field(page, 'lockout_attempts').getByText('Failed logins in a row, 1 to 100')).toBeVisible();

	// History over 10 and a min age not below the expiry: refused, each error under its field.
	await field(page, 'name').getByRole('textbox').fill(NAME);
	await field(page, 'history_count').getByRole('spinbutton').fill('11');
	await field(page, 'expiry_days').getByRole('spinbutton').fill('5');
	await field(page, 'min_age_days').getByRole('spinbutton').fill('5');
	// Spec 038: one lockout rule without the other is refused under the missing one.
	await field(page, 'lockout_attempts').getByRole('spinbutton').fill('5');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(field(page, 'history_count').getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true');
	await expect(field(page, 'lockout_minutes').getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true');
	await expect(field(page, 'lockout_attempts').getByRole('spinbutton')).not.toHaveAttribute('aria-invalid', 'true');
	await expect(field(page, 'min_age_days').getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true');
	await expect(field(page, 'name').getByRole('textbox')).not.toHaveAttribute('aria-invalid', 'true');
	expect(await scan(page)).toEqual([]);

	await field(page, 'history_count').getByRole('spinbutton').fill('5');
	await field(page, 'min_age_days').getByRole('spinbutton').fill('1');
	await field(page, 'expiry_days').getByRole('spinbutton').fill('90');
	await field(page, 'min_length').getByRole('spinbutton').fill('12');
	await field(page, 'lockout_minutes').getByRole('spinbutton').fill('15');
	// Booleans by their switch inside the field: "Enabled" is also the label of every other boolean (lesson of 034).
	await field(page, 'require_uppercase').getByRole('checkbox').click();
	await field(page, 'require_number').getByRole('checkbox').click();

	const post = page.waitForResponse(
		(r) => r.request().method() === 'POST' && r.url().endsWith('/backoffice/password-policies'),
	);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	const body = (await (await post).json()) as { data: { id: string } };
	created.push(body.data.id);
	await expect(page).toHaveURL(/\/settings\/password-policies$/);
	expect(
		await api.call<Record<string, unknown>>(
			'GET',
			`/backoffice/password-policies/${body.data.id}?fields=lockout_attempts,lockout_minutes`,
		),
	).toEqual({ lockout_attempts: 5, lockout_minutes: 15 });
	await expect(page.getByRole('main').getByText(NAME, { exact: true })).toBeVisible();

	// The same name again: RECORD_NOT_UNIQUE under Name.
	await page.getByRole('link', { name: 'Create Password Policy' }).first().click();
	await field(page, 'name').getByRole('textbox').fill(NAME);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(field(page, 'name').getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
	await expect(page).toHaveURL(/\/settings\/password-policies\/\+$/);
});

// The popups of the role page (a policy, a new user) follow the policy page and the user page (composables/system-form.ts,
// 2026-12-16).
test('role page popups: a policy has the select after Enforce TFA, saved with the role; a user follows the user page', async ({
	page,
}) => {
	test.skip(!BACKOFFICE_API, 'the pages exist at Backoffice only');
	const role = await api.call<{ id: string }>('POST', '/roles', {
		data: { name: `${DATA_PREFIX} pp-role ${run}`, icon: 'badge', policies: [{ policy: accessPolicy }] },
	});

	try {
		await open(page, `/settings/roles/${role.id}`);
		await field(page, 'policies').getByText(`${DATA_PREFIX} pp-access ${run}`).click();

		const popup = page.getByRole('dialog');
		const select = popup.locator('[data-field="bo_password_policy"]');
		await expect(select.getByRole('combobox')).toBeVisible();
		expect(
			await popup
				.locator('[data-field="enforce_tfa"]')
				.evaluate((el) => el.nextElementSibling?.getAttribute('data-field')),
		).toBe('bo_password_policy');

		await select.getByRole('combobox').click();
		await page.getByRole('option', { name: NAME, exact: true }).click();
		await popup.getByRole('button', { name: 'Save', exact: true }).click();
		await expect(popup).toHaveCount(0);
		await page.getByRole('button', { name: 'Save', exact: true }).click();

		await expect
			.poll(
				async () =>
					(await api.call<Record<string, unknown>>('GET', `/policies/${accessPolicy}?fields=bo_password_policy`))[
						'bo_password_policy'
					],
			)
			.toBe(created[0]);

		// Users in Role > Create New: no static Token nor theme fields, the temporary password toggle after Password.
		await page.goto(`/admin/settings/roles/${role.id}`);
		await field(page, 'users').getByRole('button', { name: 'Create New' }).click();
		await expect(popup.locator('[data-field="password"]')).toBeVisible();
		await expect(popup.locator('[data-field="token"]')).toHaveCount(0);
		await expect(popup.locator('[data-field^="theme_"]')).toHaveCount(0);
		expect(
			await popup
				.locator('[data-field="password"]')
				.evaluate((el) => el.nextElementSibling?.getAttribute('data-field')),
		).toBe('bo_password_change_required');
	} finally {
		// The next test picks it on the policy page itself.
		await api.call('PATCH', `/policies/${accessPolicy}`, { data: { bo_password_policy: null } });
		await api.call('DELETE', `/roles/${role.id}`);
	}
});

test('pick it as the system default and on an access policy right after Enforce TFA; delete it while in use', async ({
	page,
}) => {
	test.skip(!BACKOFFICE_API, 'the pages exist at Backoffice only');
	expect(created).toHaveLength(1);

	// Project: the select in the place of Auth Password Policy, which is hidden (D-219).
	await open(page, '/settings/project');
	const select = field(page, 'bo_password_policy');
	await expect(select).toBeVisible();
	await expect(page.locator('main [data-field="auth_password_policy"]')).toHaveCount(0);
	expect(
		await page
			.locator('main [data-field="auth_login_attempts"]')
			.evaluate((el) => el.previousElementSibling?.getAttribute('data-field')),
	).toBe('bo_password_policy');
	await pick(page, 'bo_password_policy', NAME);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect
		.poll(
			async () =>
				(await api.call<Record<string, unknown>>('GET', '/settings?fields=bo_password_policy'))['bo_password_policy'],
		)
		.toBe(created[0]);

	// Access policy: right after Enforce TFA.
	await page.goto(`/admin/settings/policies/${accessPolicy}`);
	await expect(field(page, 'enforce_tfa')).toBeVisible();
	// The select comes once the password policies probe answers, after the DR fields.
	await expect(field(page, 'bo_password_policy')).toBeVisible();
	expect(
		await page
			.locator('main [data-field="enforce_tfa"]')
			.evaluate((el) => el.nextElementSibling?.getAttribute('data-field')),
	).toBe('bo_password_policy');
	await pick(page, 'bo_password_policy', NAME);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect
		.poll(
			async () =>
				(await api.call<Record<string, unknown>>('GET', `/policies/${accessPolicy}?fields=bo_password_policy`))[
					'bo_password_policy'
				],
		)
		.toBe(created[0]);

	// Delete while in use: the dialog names the system default and the access policy.
	await page.goto(`/admin/settings/password-policies/${created[0]}`);
	await expect(field(page, 'name').getByRole('textbox')).toHaveValue(NAME);
	await page.getByRole('button', { name: 'Delete', exact: true }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('System default');
	await expect(dialog).toContainText(`${DATA_PREFIX} pp-access ${run}`);
	expect(await scan(page)).toEqual([]);
	await dialog.getByRole('button', { name: 'Delete' }).click();
	await expect(page).toHaveURL(/\/settings\/password-policies$/);

	expect(
		(await api.call<Record<string, unknown>>('GET', '/settings?fields=bo_password_policy'))['bo_password_policy'],
	).toBeNull();
	expect(
		(await api.call<Record<string, unknown>>('GET', `/policies/${accessPolicy}?fields=bo_password_policy`))[
			'bo_password_policy'
		],
	).toBeNull();
	created.splice(0);
});
