// Spec 033 (T071), spec 043 (T076): the screenshots of the guide page `guides/content`.
import type { AdminApi } from '../helpers/api.js';
import { L, LOCALE } from './lang.js';
import { expect, ready, shot, test } from './shot.js';

test('content', async ({ signedIn: page, data }) => {
	await ready(page, '/content/products');
	await expect(page.getByRole('main').getByRole('table').locator('tbody tr')).toHaveCount(6);
	await shot(page, 'content-1');

	await ready(page, `/content/products/${data.productIds[1]}`);
	await expect(page.getByRole('main').locator('[data-field="specs"]').first()).toBeVisible();
	await shot(page, 'content-2');
});

const ID = { field: 'id', type: 'integer', meta: { hidden: true }, schema: { is_primary_key: true } };
const translated = (text: string) => [{ language: LOCALE, translation: L(text) }];

async function createCollection(api: AdminApi, collection: string, name: string, meta: object, fields: object[]) {
	await api.call('POST', '/collections', {
		data: {
			collection,
			schema: {},
			meta: { display_template: '{{name}}', translations: translated(name), ...meta },
			fields: [
				ID,
				{ field: 'name', type: 'string', meta: { interface: 'input', translations: translated('Tên') }, schema: {} },
				...fields,
			],
		},
	});
}

/** Opens a collection in a layout through a preset of the admin, which is removed after `run`. */
async function withPreset(api: AdminApi, user: string, preset: object, run: () => Promise<void>) {
	const { id } = await api.call<{ id: number }>('POST', '/presets?fields=id', { data: { user, ...preset } });
	await run();
	await api.call('DELETE', `/presets/${id}`);
}

// The two collections exist only for these pictures: the other ones show the sidebar without them.
test('content layouts', async ({ signedIn: page, api, data }) => {
	const main = page.getByRole('main');

	try {
		await createCollection(api, 'categories', 'Danh mục', { icon: 'account_tree', sort_field: 'sort' }, [
			{ field: 'parent', type: 'integer', meta: { interface: 'select-dropdown-m2o', special: ['m2o'] }, schema: {} },
			{ field: 'sort', type: 'integer', meta: { interface: 'input', hidden: true }, schema: {} },
		]);

		await api.call('POST', '/relations', {
			data: { collection: 'categories', field: 'parent', related_collection: 'categories' },
		});

		await api.call('POST', '/items/categories', {
			data: (
				[
					[1, 'Thời trang nữ', null],
					[2, 'Áo', 1],
					[3, 'Váy', 1],
					[4, 'Thời trang nam', null],
					[5, 'Áo sơ mi', 4],
					[6, 'Quần', 4],
					[7, 'Phụ kiện thời trang', null],
				] as const
			).map(([id, name, parent]) => ({ id, name: L(name), parent, sort: id })),
		});

		await withPreset(api, data.adminId, { collection: 'categories', layout: 'bo-tree' }, async () => {
			await ready(page, '/content/categories');
			await main.locator('[data-layout="bo-tree"] li button[aria-expanded="false"]').first().click();
			await expect(main.locator('.tree-title')).toHaveCount(5);
			await shot(page, 'content-3');
		});

		await withPreset(api, data.adminId, { collection: 'products', layout: 'bo-spreadsheet' }, async () => {
			await ready(page, '/content/products');
			const cell = (row: number) => main.locator('tbody tr').nth(row).locator('td[data-grid-col="price"]');

			for (const [row, price] of [
				[0, '199000'],
				[2, '549000'],
			] as const) {
				await cell(row).press('Enter');
				await expect(cell(row).locator('input')).toBeFocused();
				await cell(row).locator('input').fill(price);
				await page.keyboard.press('Enter');
				await expect(cell(row).locator('[data-changed]')).toBeAttached();
			}

			await cell(4).press('Enter');
			await expect(cell(4).locator('input')).toBeFocused();
			await shot(page, 'content-5');
			await page.keyboard.press('Escape');
			await main.getByRole('button', { name: L('Hủy thay đổi'), exact: true }).click();
			await page
				.getByRole('dialog')
				.getByRole('button', { name: L('Hủy thay đổi') })
				.click();
		});

		await createCollection(api, 'campaigns', 'Chiến dịch', { icon: 'campaign' }, [
			{ field: 'start', type: 'date', meta: { interface: 'datetime' }, schema: {} },
			{ field: 'end', type: 'date', meta: { interface: 'datetime' }, schema: {} },
			{ field: 'color', type: 'string', meta: { interface: 'select-color' }, schema: {} },
		]);

		await api.call('POST', '/items/campaigns', {
			data: [
				{ id: 1, name: L('Bộ sưu tập hè'), start: '2026-02-01', end: '2026-05-20', color: null },
				{ id: 2, name: L('Mua sắm trực tuyến'), start: '2026-04-10', end: '2026-08-31', color: '#12B76A' },
				{ id: 3, name: L('Khai trương cửa hàng'), start: '2026-06-15', end: null, color: '#F79009' },
				{ id: 4, name: L('Bộ sưu tập đông'), start: '2026-09-01', end: '2027-01-31', color: null },
			],
		});

		const timeline = {
			startDateField: 'start',
			endDateField: 'end',
			colorField: 'color',
			template: '{{name}}',
			scale: 'month',
			viewStart: '2026-01-01',
		};

		const preset = { collection: 'campaigns', layout: 'bo-timeline', layout_options: { 'bo-timeline': timeline } };

		await withPreset(api, data.adminId, preset, async () => {
			// The line of today stands at the same place in every run. Last: Vue drops key events while the clock stands still.
			await page.clock.setFixedTime(new Date('2026-07-10T09:00:00'));
			await ready(page, '/content/campaigns');
			await expect(main.locator('.apexcharts-rangebar-area')).toHaveCount(4);
			await shot(page, 'content-4');
		});
	} finally {
		// The field of a relation to itself goes before its collection.
		await api.call('DELETE', '/fields/categories/parent').catch(() => undefined);
		for (const name of ['categories', 'campaigns']) {
			await api.call('DELETE', `/collections/${name}`).catch(() => undefined);
		}
	}
});
