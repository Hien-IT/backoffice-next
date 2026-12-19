// Backoffice (spec 042, T085, contracts/web.md "Danh sách", recipe Q-60): the list page: one row per endpoint with the
// method chip, /api + path and the status word; a row opens the form; empty and 503 states; the Settings not-found page
// when the probe says no.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import { _resetCustomApis } from '../../../../composables/use-custom-apis.ts';
import { i18n } from '../../../../lang/index.ts';
import { useUserStore } from '../../../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import CustomApisRoute from './CustomApisRoute.vue';

enableAutoUnmount(afterEach);

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);

let fetch: ReturnType<typeof mockApi>;

beforeEach(async () => {
	_resetCustomApis();
	await replaceQueue();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	vi.unstubAllGlobals();
});

const ROWS = [
	{ id: 'e1', name: 'Orders', method: 'GET', path: '/orders/:id', status: 'active' },
	{ id: 'e2', name: 'Add order', method: 'POST', path: '/orders', status: 'inactive' },
];

const routes: RouteRecordRaw[] = [
	{ path: '/settings/custom-apis', component: CustomApisRoute },
	{ path: '/settings/custom-apis/:primaryKey', name: 'item', component: { render: () => h('p', 'item') } },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

async function open(list: (url: URL) => Response) {
	fetch = mockApi({ 'GET /backoffice/custom-apis': ({ url }: { url: URL }) => list(url) });

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path: '/settings/custom-apis',
			beforeMount() {
				useUserStore().currentUser = { id: 'u-admin', app_access: true, admin_access: true } as never;
			},
		},
	);
	await flushPromises();
	return mounted;
}

test('rows: name, method, /api + path, status in words; sorted by path; a row opens the form', async () => {
	const { router } = await open(() => json({ data: ROWS }));

	expect(calls(fetch)).toEqual([
		'GET /backoffice/custom-apis?fields=id&limit=1',
		'GET /backoffice/custom-apis?fields=id,name,method,path,status&sort=path&limit=-1',
	]);
	const rows = [...document.querySelectorAll('main tbody tr')];
	const cells = (row: Element) => [...row.querySelectorAll('td')].map((td) => td.textContent!.trim()).filter(Boolean);
	expect(rows.map(cells)).toEqual([
		['Orders', 'GET', '/api/orders/:id', t('custom_api_status_active')],
		['Add order', 'POST', '/api/orders', t('custom_api_status_inactive')],
	]);

	(rows[1] as HTMLElement).click();
	await flushPromises();
	expect(router.currentRoute.value.fullPath).toBe('/settings/custom-apis/e2');
});

test('empty: the blank state with a create button', async () => {
	const { router } = await open(() => json({ data: [] }));
	expect(document.body.textContent).toContain(t('custom_api_none'));

	const create = [...document.querySelectorAll<HTMLElement>('main button, main a')].find((el) =>
		el.textContent?.includes(t('custom_api_create')),
	)!;
	create.click();
	await flushPromises();
	expect(router.currentRoute.value.fullPath).toBe('/settings/custom-apis/+');
});

test('503: the reason and no create button; 404: the Settings not-found page', async () => {
	await open(() => json({ errors: [{ message: 'x', extensions: { code: 'SERVICE_UNAVAILABLE' } }] }, 503));
	expect(document.body.textContent).toContain(t('custom_api_unsupported'));
	expect(document.body.textContent).not.toContain(t('custom_api_create'));

	_resetCustomApis();
	await open(() => json({ errors: [{ message: 'x', extensions: { code: 'ROUTE_NOT_FOUND' } }] }, 404));
	expect(document.querySelector('main table')).toBeNull();
	expect(document.body.textContent).not.toContain(t('custom_api_unsupported'));
});
