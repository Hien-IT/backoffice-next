// Spec 041 (T032, T049; FR-027, FR-029, FR-031, SC-008, recipe Q-59 question 4): a failed type change in chromium over
// a mock API: the error at the top of the drawer (alert, the database text in a labelled region scrolled by the arrow
// keys, focus left where it was, no overflow at 375 px), "unknown" when there is no answer, the persistent toast of an
// index that could not be created again; axe light and dark after the animations.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView } from 'vue-router';
import { replaceQueue } from '../../../../../api/sdk.ts';
import NoticeStack from '../../../../../components/NoticeStack.vue';
import { _resetCollectionIndexes } from '../../../../../composables/use-collection-indexes.ts';
import { _resetEnvironmentSync } from '../../../../../composables/use-environment-sync.ts';
import { NOTICE_TIMEOUT, resetNotices } from '../../../../../composables/use-notices.ts';
import { i18n } from '../../../../../lang/index.ts';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import '../../../../../styles/index.css';
import { json, mockApi } from '../../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../../test-utils/layout.ts';
import { animationsDone } from '../../../../../test-utils/ui-invariants.ts';
import FieldDetail from './FieldDetail.vue';
import { useFieldDetailStore } from './store/index.ts';

enableAutoUnmount(afterEach);
beforeEach(async () => {
	resetNotices();
	replaceQueue();
	_resetEnvironmentSync();
	_resetCollectionIndexes();
	await page.viewport(1280, 900);
});
afterEach(() => {
	vi.unstubAllGlobals();
	document.documentElement.classList.remove('dark');
});

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

const COLLECTION = 'bo_t041_col';
const PATCH = `PATCH /fields/${COLLECTION}/code`;
const INDEXES = `/backoffice/collections/${COLLECTION}/indexes`;
const MESSAGE = Array.from(
	{ length: 20 },
	(_, i) => `line ${i}: invalid input syntax for type json: "abc_${'x'.repeat(60)}"`,
).join('\n');

const routes = [
	{ path: '/settings/data-model/:collection', name: 'settings-fields', component: { render: () => null } },
	{
		path: '/settings/data-model/:collection/:field',
		name: 'settings-fields-field',
		component: FieldDetail,
		props: (route: any) => ({ collection: route.params.collection, field: route.params.field, type: null }),
	},
];

async function open(answers: Parameters<typeof mockApi>[0], type = 'json') {
	mockApi({
		'GET /backoffice/sync': { backoffice: '1', directus: '11.17.4', vendor: 'postgres', migrations: [] },
		'GET /fields': [],
		// The raw meta of the field (startEditing); a 404 here is an unhandled rejection.
		[`GET /fields/${COLLECTION}/code`]: {},
		...answers,
	});
	const mounted = await mountLayout(
		{ render: () => [h(RouterView), h(NoticeStack)] },
		{
			routes,
			path: `/settings/data-model/${COLLECTION}/code`,
			beforeMount() {
				const collections = useCollectionsStore();
				collections.collections = [
					collections.prepareCollectionForApp({ collection: COLLECTION, schema: {}, meta: {} } as never),
				];
				useFieldsStore().fields = [
					{
						collection: COLLECTION,
						field: 'code',
						name: 'Code',
						type: 'string',
						schema: { is_primary_key: false, max_length: 255 },
						meta: { id: 2, interface: 'input', special: null },
					},
				] as never;
			},
		},
	);
	await flushPromises();
	useFieldDetailStore().update({ field: { type: type as never } });
	await flushPromises();
	await animationsDone();
	return mounted;
}

const saveButton = () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t('save')}"]`)!;
const confirmButton = () =>
	[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
		(b) => b.textContent?.trim() === t('type_change_confirm'),
	)!;
const errorBlock = () => document.querySelector<HTMLElement>('[data-testid="type-change-error"]');
const region = () =>
	errorBlock()!.querySelector<HTMLElement>(`[role="region"][aria-label="${t('type_change_database_message')}"]`)!;

async function saveAndConfirm() {
	await userEvent.click(saveButton());
	await flushPromises();
	await animationsDone();
	await userEvent.click(confirmButton());
	await flushPromises();
	await animationsDone();
}

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

test('a refused change: alert at the top of the drawer, the database text in a labelled region, focus not moved', async () => {
	await open({ [PATCH]: () => json({ errors: [{ message: MESSAGE, extensions: { code: 'INTERNAL' } }] }, 500) });
	await saveAndConfirm();

	const alert = errorBlock()!.querySelector('[role="alert"]')!;
	expect(alert.textContent).toContain(t('type_change_refused'));
	expect(region().textContent).toBe(MESSAGE);
	expect(region().getAttribute('tabindex')).toBe('0');
	// The focus went back to the save button with the dialog, not to the error.
	expect(document.activeElement).toBe(saveButton());
	// The drawer stays open, above the tabs.
	expect(document.querySelector('[role="tablist"]')).toBeTruthy();

	region().focus();
	expect(region().scrollTop).toBe(0);
	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
	await new Promise((resolve) => setTimeout(resolve, 200));
	expect(region().scrollTop).toBeGreaterThan(0);
});

test('a long database text does not leave the drawer at 375 px', async () => {
	await page.viewport(375, 800);
	await open({ [PATCH]: () => json({ errors: [{ message: `x${'_'.repeat(400)}y` }] }, 400) });
	await saveAndConfirm();

	const box = region().getBoundingClientRect();
	expect(region().scrollWidth).toBeLessThanOrEqual(region().clientWidth);
	expect(box.right).toBeLessThanOrEqual(375);
});

test('no answer: "unknown", never refused', async () => {
	await open({ [PATCH]: () => Promise.reject(new TypeError('Failed to fetch')) });
	await saveAndConfirm();

	expect(errorBlock()!.querySelector('[role="alert"]')!.textContent).toContain(t('type_change_unknown'));
	expect(errorBlock()!.textContent).not.toContain(t('type_change_refused'));
});

test('an index that cannot be created again: a persistent toast in the status region, closed with the keyboard (T049)', async () => {
	const row = {
		id: 'i1',
		name: 'bo_t041_col_code_title_index',
		fields: ['code', 'title'],
		type: 'btree',
		unique: false,
	};
	const { router } = await open({
		[`GET ${INDEXES}`]: () => json({ data: [row], meta: { trigram: true, concurrent: true } }),
		[`DELETE ${INDEXES}/${row.name}`]: () => new Response(null, { status: 204 }),
		[`POST ${INDEXES}`]: () => json({ errors: [{ message: 'out of disk' }] }, 400),
		[PATCH]: () => json({ errors: [{ message: 'cannot cast' }] }, 400),
	});
	await saveAndConfirm();

	const status = document.querySelector('[role="status"]')!;
	const toast = () =>
		[...status.querySelectorAll<HTMLElement>('[data-notice]')].find((n) => n.textContent?.includes(row.name));
	expect(toast()!.textContent).toContain(t('type_change_index_failed', { name: row.name, error: 'out of disk' }));

	await new Promise((resolve) => setTimeout(resolve, NOTICE_TIMEOUT + 300));
	expect(toast()).toBeTruthy();
	// Announced while the drawer is open: the status region is not hidden from screen readers by the modal.
	expect(status.closest('[aria-hidden="true"]')).toBeNull();

	// The focus trap of the drawer keeps the keyboard inside it; once the drawer is closed, the toast is still there
	// and its button closes it.
	await router.push(`/settings/data-model/${COLLECTION}`);
	await flushPromises();
	await animationsDone();
	expect(toast()).toBeTruthy();

	toast()!
		.querySelector<HTMLButtonElement>(`button[aria-label="${t('dismiss')}"]`)!
		.focus();
	await userEvent.keyboard('{Enter}');
	await flushPromises();
	await animationsDone();
	expect(toast()).toBeUndefined();
}, 15_000);

// `integer`, not json: the JSON default value editor of the Schema tab has no label (axe `label`) for any json field, also
// before 041; reported to the owner, not part of this change.
test.each(['light', 'dark'])('axe (%s): the drawer with the error and the toast of an index', async (theme) => {
	if (theme === 'dark') document.documentElement.classList.add('dark');
	const row = { id: 'i2', name: 'bo_t041_col_code_trgm', fields: ['code'], type: 'trigram', unique: false };
	await open(
		{
			[`GET ${INDEXES}`]: () => json({ data: [row], meta: { trigram: true, concurrent: true } }),
			[`DELETE ${INDEXES}/${row.name}`]: () => new Response(null, { status: 204 }),
			[`POST ${INDEXES}`]: () => json({ errors: [{ message: 'out of disk' }] }, 400),
			[PATCH]: () => json({ errors: [{ message: MESSAGE }] }, 400),
		},
		'integer',
	);
	await saveAndConfirm();

	const status = document.querySelector('[role="status"]')!;
	expect(status.textContent).toContain(row.name);
	expect(await seriousViolations(status)).toEqual([]);
	expect(await seriousViolations(errorBlock()!)).toEqual([]);
	expect(await seriousViolations(document.querySelector('[role="dialog"]')!)).toEqual([]);
});

test.each(['light', 'dark'])('axe (%s): the drawer with the "unknown" error', async (theme) => {
	if (theme === 'dark') document.documentElement.classList.add('dark');
	await open({ [PATCH]: () => Promise.reject(new TypeError('Failed to fetch')) }, 'integer');
	await saveAndConfirm();

	expect(errorBlock()!.textContent).toContain(t('type_change_unknown'));
	expect(await seriousViolations(document.querySelector('[role="dialog"]')!)).toEqual([]);
});
