// D-243: long collection keys on phones (owner 2026-12-24, UAT at 440px): a key that does not fit goes on in the next
// line of its row, and the children of a row use the width under its drag handle and menu, so three levels still fit.
import { page } from '@vitest/browser/context';
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useCollectionsStore } from '../../../../stores/collections.ts';
import '../../../../styles/index.css';
import { mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import CollectionsRoute from './CollectionsRoute.vue';

enableAutoUnmount(afterEach);
beforeEach(() => localStorage.clear());
afterEach(async () => {
	vi.unstubAllGlobals();
	await page.viewport(1280, 800);
});

const LONG = 'passenger_ticket_packages_passenger_ticket_package_categories';

const row = (collection: string, group: string | null, extra: Record<string, unknown> = {}, table = true) => ({
	collection,
	schema: table ? { name: collection } : null,
	meta: { sort: 1, group, hidden: false, collapse: 'open', note: null, translations: null, ...extra },
});

const RAW = [
	row('ticket_management', null, { note: 'Quản lý vé và các gói vé của hành khách theo tháng' }, false),
	row(LONG, 'ticket_management', { hidden: true }),
	row(`${LONG}_2`, LONG),
	{ ...row(`${LONG}_unmanaged`, null), meta: null },
];

async function mountRoute(width: number) {
	await page.viewport(width, 900);
	mockApi({ 'GET /collections': RAW, 'GET /relations': [], 'GET /fields': [] });

	await mountLayout(CollectionsRoute, {
		routes: [
			{ path: '/settings/data-model', component: CollectionsRoute },
			{ path: '/settings/data-model/+', name: 'settings-add-new', component: { render: () => null } },
			{ path: '/settings/data-model/:collection', name: 'settings-fields', component: { render: () => null } },
			{ path: '/:p(.*)*', component: { render: () => null } },
		],
		path: '/settings/data-model',
		beforeMount() {
			const store = useCollectionsStore();
			store.collections = RAW.map((c) => store.prepareCollectionForApp(c as never));
		},
	});
}

const rows = () =>
	[...document.querySelectorAll<HTMLElement>('main li')].filter((li) => li.querySelector('.font-mono'));

test.each([360, 440])('%i px: long keys stay inside their rows on three levels', async (width) => {
	await mountRoute(width);

	await expect.poll(() => document.documentElement.scrollWidth).toBe(width);
	expect(rows()).toHaveLength(4);

	for (const li of rows()) {
		const name = li.querySelector('.font-mono')!.getBoundingClientRect();
		const menu = li.querySelector(':scope > .row-menu, :scope > button')!.getBoundingClientRect();
		expect(name.right, li.textContent!).toBeLessThanOrEqual(menu.left);
		// Wide enough to read: at least 15 characters in a line.
		expect(name.width, li.textContent!).toBeGreaterThan(110);
	}
});
