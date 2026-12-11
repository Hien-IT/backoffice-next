// Owner 2026-12-11 (D-227): a list request that fails (here a user preset of directus_users sorted by a field that does
// not exist, which both APIs answer with 403) shows the layout error notice with the error code and Reset Page
// Preferences instead of a blank page; Reset saves the tabular defaults and the list shows. A fresh admin user, so the
// preset of the shared admin is not touched. Data is removed in afterAll.
import type { Page } from '@playwright/test';
import { AdminApi } from './helpers/api.js';
import { Fixtures } from './helpers/fixtures.js';
import { login } from './helpers/login.js';
import { expect, test } from './helpers/requests.js';
import { openUsers } from './helpers/users.js';

const run = Date.now().toString(36);

let api: AdminApi;
let fixtures: Fixtures;
let presetId: number | undefined;

test.beforeAll(async ({ playwright }) => {
	api = new AdminApi(await playwright.request.newContext());
	fixtures = new Fixtures(api);
});

test.afterAll(async () => {
	if (presetId !== undefined) await api.call('DELETE', `/presets/${presetId}`).catch(() => undefined);
	await fixtures?.cleanup();
});

async function signIn(page: Page, user: { email: string; password: string }) {
	await page.goto('/admin/login');
	await login(page, user);
}

test('a preset sorted by a missing field: the error notice, then Reset Page Preferences shows the list', async ({
	page,
}) => {
	const role = await fixtures.role(`layout error ${run}`, { admin: true, app: true });
	const user = await fixtures.user('layout-error', { role });
	const preset = await api.call<{ id: number }>('POST', '/presets', {
		data: {
			collection: 'directus_users',
			user: user.id,
			layout: 'tabular',
			layout_query: { tabular: { fields: ['email', 'bo_e2e_gone'], sort: ['-bo_e2e_gone'], page: 1 } },
		},
	});
	presetId = preset.id;

	await signIn(page, user);
	await expect(page).not.toHaveURL(/\/login/);
	await openUsers(page);

	const main = page.getByRole('main');
	await expect(main.getByRole('heading', { name: 'Unexpected Error' })).toBeVisible();
	await expect(main.locator('code', { hasText: 'FORBIDDEN' })).toBeVisible();

	const saved = page.waitForResponse(
		(r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname.endsWith(`/presets/${preset.id}`),
	);
	await main.getByRole('button', { name: 'Reset Page Preferences' }).click();
	expect((await saved).status()).toBe(200);

	await expect(main.getByRole('heading', { name: 'Unexpected Error' })).toHaveCount(0);
	// The list of active users is back (page 1 of the default sort; the fresh user need not be on it).
	await expect(main.locator('tbody tr').first()).toBeVisible();
	const stored = await api.call<{ layout: string; layout_query: unknown }>(
		'GET',
		`/presets/${preset.id}?fields=layout,layout_query`,
	);
	expect(stored).toEqual({ layout: 'tabular', layout_query: null });
});
