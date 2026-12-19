// Spec 042 (T103, FR-071): the screenshots of the guide page `guides/custom-apis`: the form of a sample GET endpoint on
// the sample products, then its Test Run card after Run.
import { L } from './lang.js';
import { COLLECTION } from './seed.js';
import { expect, ready, shot, test } from './shot.js';

const PATH = '/products/low-stock';

test('custom apis', async ({ signedIn: page, api }) => {
	// The sample endpoint is created again at each run, so the pictures do not depend on an earlier run.
	const old = await api.call<{ id: string; path: string }[]>('GET', '/backoffice/custom-apis?fields=id,path&limit=-1');
	for (const row of old.filter((r) => r.path === PATH)) await api.call('DELETE', `/backoffice/custom-apis/${row.id}`);
	const { id } = await api.call<{ id: string }>('POST', '/backoffice/custom-apis', {
		data: {
			name: L('Sản phẩm sắp hết hàng'),
			method: 'GET',
			path: PATH,
			status: 'active',
			params: [{ name: 'below', in: 'query', type: 'integer', array: false, required: false, default: 20, min: 0 }],
			sql: `select name, sku, stock from ${COLLECTION} where stock < :below order by stock`,
			steps: null,
			policies: [],
			row_limit: 100,
			timeout: 5,
		},
	});

	await ready(page, `/settings/custom-apis/${id}`);
	await expect(page.locator('main .CodeMirror')).toBeVisible();
	await shot(page, 'custom-apis-1');

	const testRun = page.locator('main section').last();
	await testRun.getByRole('textbox', { name: 'below' }).fill('20');
	await testRun.getByRole('button', { name: L('Chạy') }).click();
	await expect(testRun.locator('table')).toBeVisible();
	// The duration changes at every run.
	await shot(page, 'custom-apis-2', { of: testRun, mask: [testRun.getByRole('status')] });
});
