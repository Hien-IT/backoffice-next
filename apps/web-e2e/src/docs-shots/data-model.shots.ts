// Spec 033 (T076): the screenshots of the guide page `guides/data-model`.
import { L } from './lang.js';
import { expect, ready, shot, test } from './shot.js';

test('data model', async ({ signedIn: page }) => {
	await ready(page, '/settings/data-model');
	await expect(page.getByRole('main').getByText('products').first()).toBeVisible();
	await shot(page, 'data-model-1');

	await ready(page, '/settings/data-model/products');
	await expect(page.getByRole('main').getByText('min_stock').first()).toBeVisible();
	await shot(page, 'data-model-2');
});

// Spec 041 (T059): the confirm dialog of a type change that can change data (Postgres or MySQL). Nothing is saved.
test('data model: type change', async ({ signedIn: page }) => {
	await ready(page, '/settings/data-model/products/price');
	const drawer = page.getByRole('dialog', { name: /\(products\)/ });
	await drawer.getByRole('combobox', { name: new RegExp(`^${L('Kiểu')}`) }).click();
	await page.getByRole('option', { name: L('Số thực'), exact: true }).click();
	await drawer.getByRole('button', { name: L('Lưu'), exact: true }).click();
	await expect(page.getByTestId('type-change-loss')).toBeVisible();
	await shot(page, 'data-model-3');
});
