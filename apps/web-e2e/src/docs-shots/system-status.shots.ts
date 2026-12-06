// Spec 040 (T039, T061, FR-034): the screenshot of the guide page `guides/system-status`.
import { expect, ready, shot, test } from './shot.js';

test('system status', async ({ signedIn: page }) => {
	await ready(page, '/settings/status');
	await expect(page.locator('section[data-section] [data-level]')).toHaveCount(9, { timeout: 20_000 });
	const values = (section: string) => page.locator(`[data-section="${section}"] dd`);
	await expect(page.locator('[data-instance-row]')).not.toHaveCount(0);
	// The instance name is the machine's host name (FR-037), also in the table (D-224.2) and the details heading; uptime,
	// read time and probe times change at every run.
	const region = page.locator('[data-status-region] .text-gray-500');
	await shot(page, 'system-status-1', {
		mask: [
			region.nth(1),
			region.nth(2),
			page.locator('[data-instance-row] td:first-child button, [data-instance-row] td:first-child > span:first-child'),
			page.locator('h2', { hasText: /^(Details|Chi tiết): / }),
			values('app').nth(2),
			values('app').nth(3),
			values('database').nth(2),
			values('storage'),
		],
	});
});
