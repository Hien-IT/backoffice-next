// Spec 040 (T039, FR-034): the screenshot of the guide page `guides/system-status`.
import { expect, ready, shot, test } from './shot.js';

test('system status', async ({ signedIn: page }) => {
	await ready(page, '/settings/status');
	await expect(page.locator('section[data-section] [data-level]')).toHaveCount(9, { timeout: 20_000 });
	const values = (section: string) => page.locator(`[data-section="${section}"] dd`);
	// The instance name is the machine's host name (FR-037); uptime, read time and probe times change at every run.
	await shot(page, 'system-status-1', {
		mask: [
			page.locator('[data-status-region] .text-gray-500'),
			values('app').nth(2),
			values('app').nth(3),
			values('database').nth(2),
			values('storage'),
		],
	});
});
