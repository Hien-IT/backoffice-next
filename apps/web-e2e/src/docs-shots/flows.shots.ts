// Spec 033 (T078), spec 045 (T049): the screenshots of the guide page `guides/flows`.
import { L } from './lang.js';
import { expect, ready, shot, test } from './shot.js';

test('flows', async ({ signedIn: page, data }) => {
	await ready(page, `/settings/flows/${data.flowId}`);
	await expect(page.locator('[data-panel-key="kiem_tra_ton"]')).toBeVisible();
	await expect(page.locator('[data-panel-key="ghi_log"]')).toBeVisible();
	await shot(page, 'flows-1');
});

// These flows exist only for this picture: the other ones show the flow of the sample data alone.
test('flows list', async ({ signedIn: page, api }) => {
	const flow = (name: string, trigger: string, icon: string, status = 'active', description: string | null = null) => ({
		...{ name: L(name), trigger, icon, status, description: description && L(description) },
		options: trigger === 'schedule' ? { cron: '0 0 1 1 *' } : { collections: [] },
	});
	const flows = await api.call<{ id: string }[]>('POST', '/flows?fields=id', {
		data: [
			flow('Báo cáo bán hàng ngày', 'schedule', 'bar_chart', 'active', 'Gửi email lúc 7 giờ sáng'),
			flow('Báo cáo tồn kho tuần', 'schedule', 'inventory_2', 'active', 'Gửi cho kho vào thứ Hai'),
			flow('Báo cáo công nợ tháng', 'schedule', 'payments', 'inactive'),
			flow('Duyệt đơn hàng', 'manual', 'task_alt'),
			flow('Đồng bộ khách hàng', 'webhook', 'sync'),
		],
	});

	try {
		await ready(page, '/settings/flows');
		const main = page.getByRole('main');
		await main.locator('.icon-search').click();
		await main.getByRole('searchbox').fill(L('bao cao'));
		await main.locator('.icon-filter').click();
		await page.locator('.add-filter').click();
		await page.getByRole('treeitem', { name: 'Status', exact: true }).click();
		await page.locator('.rule-header button').nth(2).click();
		await page.getByRole('menuitem').first().click();
		await expect(main.locator('tbody tr')).toHaveCount(2);
		await shot(page, 'flows-2');
	} finally {
		await api.call('DELETE', '/flows', { data: flows.map(({ id }) => id) });
	}
});
