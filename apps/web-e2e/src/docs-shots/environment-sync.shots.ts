// Spec 033 (T087): the screenshots of the guide page `guides/environment-sync`.
import { expect, ready, shot, test } from './shot.js';
import { COLLECTION, SOURCE_TOKEN, SOURCE_URL } from './seed.js';
import { L } from './lang.js';

test('environment sync', async ({ signedIn: page }) => {
	test.skip(!SOURCE_TOKEN, 'DOCS_SYNC_SOURCE_TOKEN names an admin token of the source API (an API token, spec 037)');
	await ready(page, '/settings/sync');
	await page.getByLabel(L('URL nguồn')).fill(SOURCE_URL);
	await page.getByLabel(L('Token admin của nguồn')).fill(SOURCE_TOKEN);
	await page.getByRole('button', { name: L('So sánh'), exact: true }).click();
	await expect(page.getByText(L('Gửi hóa đơn')).first()).toBeVisible({ timeout: 30_000 });
	// The URL of the source names a machine: masked (FR-037); the form with the token is gone after the comparison.
	await shot(page, 'environment-sync-1', { mask: [page.getByTestId('sync-source-name')] });
});

// Spec 032 (D-214.2): the export page, for a target that cannot call the source.
test('environment export', async ({ signedIn: page }) => {
	await ready(page, '/settings/sync/export');
	await expect(page.getByRole('button', { name: L('Xuất'), exact: true })).toBeVisible();
	// Spec 032 (D-214.3): the data model of some collections only.
	await page.getByRole('radio', { name: L('Chỉ các collection đã chọn') }).click();
	await page.getByTestId('sync-collection-picker').getByRole('checkbox', { name: COLLECTION }).click();
	await shot(page, 'environment-sync-2');
});
