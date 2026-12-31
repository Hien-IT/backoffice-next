// DR has no test for field-detail.vue: the simple mode (interface cards as a radiogroup, the configuration
// panel, save), the request sequence of an m2m field compared with what the DR app sent (baseline of T003),
// the advanced mode tabs by local type, and D-97 (a missing field or an unknown ?type= goes back with the error dialog).
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView } from 'vue-router';
import { replaceQueue } from '../../../../../api/sdk.ts';
import { _resetCollectionIndexes } from '../../../../../composables/use-collection-indexes.ts';
import { _resetEnvironmentSync } from '../../../../../composables/use-environment-sync.ts';
import { resetNotices, useNotices } from '../../../../../composables/use-notices.ts';
import { i18n } from '../../../../../lang/index.ts';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { calls, json, mockApi } from '../../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../../test-utils/layout.ts';
import { loadInterfacePreview } from '../../../../../interfaces/previews.ts';
import FieldDetail from './FieldDetail.vue';
import { useFieldDetailStore } from './store/index.ts';

vi.mock('../../../../../interfaces/previews.ts', () => ({ loadInterfacePreview: vi.fn(async () => undefined) }));

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
	vi.mocked(loadInterfacePreview).mockClear();
	resetNotices();
	replaceQueue();
	_resetEnvironmentSync();
	_resetCollectionIndexes();
});

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);
const here = dirname(fileURLToPath(import.meta.url));
const baseline = JSON.parse(
	readFileSync(join(here, '../../../../../../../web-e2e/src/payload/baselines/settings-field-m2m.json'), 'utf8'),
) as { method: string; path: string; body: unknown }[];

const COLLECTION = 'bo_t003_col';

const routes = [
	{ path: '/settings/data-model/:collection', name: 'settings-fields', component: { render: () => null } },
	{
		path: '/settings/data-model/:collection/:field',
		name: 'settings-fields-field',
		component: FieldDetail,
		props: (route: any) => ({
			collection: route.params.collection,
			field: route.params.field,
			type: route.query.type ?? null,
		}),
	},
];

const echo = ({ init }: { init: RequestInit }) => json({ data: JSON.parse(String(init.body)) });

async function open(path: string, answers: Parameters<typeof mockApi>[0] = {}) {
	const fetch = mockApi({
		...answers,
		'POST /fields/bo_t003_col': echo,
		'POST /fields/bo_t003_col_bo_t003_tag': echo,
		'POST /collections': echo,
		'POST /relations': echo,
		'GET /fields': [],
		[`GET /fields/${COLLECTION}/title`]: {},
	});
	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path,
			beforeMount() {
				const collections = useCollectionsStore();
				collections.collections = [
					collections.prepareCollectionForApp({ collection: COLLECTION, schema: {}, meta: {} } as never),
				];
				useFieldsStore().fields = [
					{
						collection: COLLECTION,
						field: 'id',
						name: 'ID',
						type: 'integer',
						schema: { is_primary_key: true, has_auto_increment: true },
						meta: { id: 1, interface: 'input', special: null, hidden: true },
					},
					{
						collection: COLLECTION,
						field: 'title',
						name: 'Title',
						type: 'string',
						schema: { is_primary_key: false, max_length: 255, default_value: 'none' },
						meta: { id: 2, interface: 'input', special: null },
					},
				] as never;
			},
		},
	);
	await flushPromises();
	return { fetch, ...mounted };
}

const writes = (fetch: ReturnType<typeof mockApi>) =>
	fetch.mock.calls
		.filter(([, init]) => init?.method && init.method !== 'GET')
		.map(([input, init]) => ({
			method: init!.method,
			path: new URL(String(input)).pathname,
			body: JSON.parse(String(init!.body)),
		}));

/** Recursively sorts object keys, so bodies compare whatever order the app built them in. */
const sorted = (value: unknown): unknown =>
	Array.isArray(value)
		? value.map(sorted)
		: value && typeof value === 'object'
			? Object.fromEntries(
					Object.entries(value)
						.sort(([a], [b]) => a.localeCompare(b))
						.map(([k, v]) => [k, sorted(v)]),
				)
			: value;

test('simple mode: an m2m field sends the requests of the Directus app, in its order', async () => {
	const { fetch, router } = await open(`/settings/data-model/${COLLECTION}/+`);

	expect(document.querySelector('[role="dialog"]')!.textContent).toContain(
		t('creating_new_field', { collection: COLLECTION }),
	);
	const card = [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((radio) =>
		radio.textContent?.includes(t('interfaces.list-m2m.many-to-many')),
	)!;
	card.click();
	await flushPromises();

	const key = document.querySelector<HTMLInputElement>(`[role="dialog"] input[aria-label="${t('key')}"]`)!;
	key.value = 'tags';
	key.dispatchEvent(new Event('input'));
	await flushPromises();

	const related = document.querySelector<HTMLInputElement>(`[role="dialog"] input[aria-label="${t('collection')}"]`)!;
	related.value = 'bo_t003_tag';
	related.dispatchEvent(new Event('input'));
	await flushPromises();

	[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
		.find((b) => b.textContent?.trim() === t('save'))!
		.click();
	await flushPromises();

	expect(sorted(writes(fetch))).toEqual(sorted(baseline));
	expect(router.currentRoute.value.name).toBe('settings-fields');
});

test('advanced mode: the tabs of an m2m field; an existing field opens advanced', async () => {
	await open(`/settings/data-model/${COLLECTION}/+?type=m2m`);

	const tabs = [...document.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent?.trim());
	expect(tabs).toEqual([
		t('schema'),
		t('relationship'),
		t('field', 1),
		t('interface_label'),
		t('display'),
		t('validation'),
		t('conditions'),
	]);
	expect(document.querySelector(`button[aria-label="${t('save')}"]`)!.hasAttribute('disabled')).toBe(true);
});

test('advanced mode from 1024px (D-167): the tab content on the page tint, the tab list white, the drawer 5xl wide', async () => {
	const matchMedia = window.matchMedia;
	window.matchMedia = ((query: string) => ({
		matches: query.includes('min-width: 1024px'),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as never;

	try {
		await open(`/settings/data-model/${COLLECTION}/+?type=m2m`);

		const panel = document.querySelector('[role="tabpanel"]')!;
		expect(panel.className).toContain('bg-(--project-tint)');
		expect(panel.className).toContain('overflow-y-auto');
		expect(document.querySelector('[role="tablist"]')!.className).not.toContain('project-tint');
		expect(document.querySelector('[role="tablist"]')!.getAttribute('aria-orientation')).toBe('vertical');
		expect(document.querySelector('.bo-drawer')!.className).toContain('max-w-5xl');
	} finally {
		window.matchMedia = matchMedia;
	}
});

test.each([
	['a field that does not exist', `/settings/data-model/${COLLECTION}/nope`],
	['an unknown ?type=', `/settings/data-model/${COLLECTION}/+?type=weird`],
])('D-97: %s shows the error dialog and goes back to the collection page', async (_name, path) => {
	const { router } = await open(path);

	expect(useNotices().dialogs.value).toHaveLength(1);
	expect(router.currentRoute.value.fullPath).toBe(`/settings/data-model/${COLLECTION}`);
});

test.each(['standard', 'file', 'files', 'm2o', 'o2m', 'm2m', 'm2a', 'presentation', 'translations', 'group'])(
	'advanced mode, %s: every tab renders',
	async (type) => {
		const errors: unknown[] = [];
		const { wrapper } = await open(`/settings/data-model/${COLLECTION}/+?type=${type}`);
		wrapper.vm.$.appContext.config.errorHandler = (error: unknown) => void errors.push(error);

		for (const tab of [...document.querySelectorAll<HTMLElement>('[role="tab"]')]) {
			tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
			tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
			await flushPromises();
			expect(tab.getAttribute('aria-selected'), tab.textContent!).toBe('true');
			expect(
				document.querySelector('[role="tabpanel"]:not([hidden])')!.children.length,
				tab.textContent!,
			).toBeGreaterThan(0);
		}

		expect(errors).toEqual([]);
	},
	15_000,
);

/* ----------------------------------------------------------------------------- spec 041: type change (T029, T047) */

const PATCH = `PATCH /fields/${COLLECTION}/title`;
/** The API answer of PATCH /fields: the stored field with the body on top. */
const patched = ({ init }: { init: RequestInit }) => {
	const body = JSON.parse(String(init.body));
	return json({
		data: { collection: COLLECTION, field: 'title', ...body, schema: { max_length: null, ...body.schema }, meta: body.meta ?? {} },
	});
};
const INDEXES = `/backoffice/collections/${COLLECTION}/indexes`;
const SYNC = { 'GET /backoffice/sync': { backoffice: '1', directus: '11.17.4', vendor: 'postgres', migrations: [] } };
const dbError = (message: string, status: number) => () =>
	json({ errors: [{ message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }] }, status);

const saveButton = () => document.querySelector<HTMLButtonElement>(`[role="dialog"] button[aria-label="${t('save')}"]`)!;
const confirmDialog = () =>
	[...document.querySelectorAll<HTMLElement>('[role="alertdialog"], [role="dialog"]')].find((d) =>
		d.textContent?.includes(t('type_change_structure')),
	);
const confirmButton = () =>
	[...confirmDialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === t('type_change_confirm'),
	)!;
const writesOf = (fetch: ReturnType<typeof mockApi>) => calls(fetch).filter((c) => !c.startsWith('GET'));

async function openTitle(answers: Parameters<typeof mockApi>[0] = {}) {
	const opened = await open(`/settings/data-model/${COLLECTION}/title`, { ...SYNC, ...answers });
	useFieldDetailStore().update({ field: { type: 'text' } });
	await flushPromises();
	return opened;
}

test('041 FR-019: save with a type change opens the dialog first, nothing sent; Cancel sends nothing', async () => {
	const { fetch } = await openTitle({ [PATCH]: patched });

	saveButton().click();
	await flushPromises();
	expect(confirmDialog()).toBeTruthy();
	expect(writesOf(fetch)).toEqual([]);

	[...confirmDialog()!.querySelectorAll<HTMLButtonElement>('button')]
		.find((b) => b.textContent?.trim() === t('cancel'))!
		.click();
	await flushPromises();
	expect(confirmDialog()).toBeUndefined();
	expect(writesOf(fetch)).toEqual([]);
});

test('041: confirm sends one PATCH /fields with type and schema, then the drawer closes', async () => {
	const { fetch, router } = await openTitle({ [PATCH]: patched });

	saveButton().click();
	await flushPromises();
	confirmButton().click();
	await flushPromises();

	expect(writesOf(fetch)).toEqual([PATCH]);
	const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
	expect(JSON.parse(String(init!.body))).toMatchObject({ type: 'text', schema: { default_value: null } });
	expect(router.currentRoute.value.name).toBe('settings-fields');
	// The store is reset after the route change: before it the drawer turned into the simple mode and loaded every preview.
	expect(loadInterfacePreview).not.toHaveBeenCalled();
});

test.each([400, 500])('041 FR-029: a %i keeps the drawer, the title, the database text as is and the choice', async (status) => {
	const message = 'column "title" cannot be cast automatically to type text';
	const { fetch, router } = await openTitle({ [PATCH]: dbError(message, status) });

	saveButton().click();
	await flushPromises();
	confirmButton().click();
	await flushPromises();

	expect(writesOf(fetch)).toEqual([PATCH]);
	expect(router.currentRoute.value.name).toBe('settings-fields-field');
	const notice = document.querySelector('[data-testid="type-change-error"]')!;
	expect(notice.querySelector('[role="alert"]')).toBeTruthy();
	expect(notice.textContent).toContain(t('type_change_refused'));
	const region = notice.querySelector(`[role="region"][aria-label="${t('type_change_database_message')}"]`)!;
	expect(region.textContent).toBe(message);
	expect(region.getAttribute('tabindex')).toBe('0');
	expect(useFieldDetailStore().field.type).toBe('text');
	expect(useNotices().dialogs.value).toEqual([]);
});

test('041 FR-023: a save without a type change has no dialog', async () => {
	const { fetch, router } = await open(`/settings/data-model/${COLLECTION}/title`, { ...SYNC, [PATCH]: patched });
	useFieldDetailStore().update({ field: { meta: { note: 'n' } } });
	await flushPromises();

	saveButton().click();
	await flushPromises();
	expect(confirmDialog()).toBeUndefined();
	expect(writesOf(fetch)).toEqual([PATCH]);
	expect(router.currentRoute.value.name).toBe('settings-fields');
	expect(loadInterfacePreview).not.toHaveBeenCalled();
});

test('041 FR-031: while saving the save and confirm buttons are busy and a second click sends nothing', async () => {
	let answer!: (response: Response) => void;
	const { fetch } = await openTitle({ [PATCH]: () => new Promise<Response>((resolve) => (answer = resolve)) });

	saveButton().click();
	await flushPromises();
	confirmButton().click();
	await flushPromises();
	expect(confirmButton().getAttribute('aria-busy')).toBe('true');
	expect(saveButton().getAttribute('aria-busy')).toBe('true');
	confirmButton().click();
	saveButton().click();
	await flushPromises();
	expect(writesOf(fetch)).toEqual([PATCH]);

	answer(json({ data: { collection: COLLECTION, field: 'title', type: 'text', schema: {}, meta: {} } }));
	await flushPromises();
});

test('041 FR-031: no answer is "unknown", not refused, and the field is read again', async () => {
	const { fetch } = await openTitle({ [PATCH]: () => Promise.reject(new TypeError('Failed to fetch')) });

	saveButton().click();
	await flushPromises();
	confirmButton().click();
	await flushPromises();

	expect(document.querySelector('[data-testid="type-change-error"]')!.textContent).toContain(t('type_change_unknown'));
	const before = calls(fetch).indexOf(`PATCH /fields/${COLLECTION}/title`);
	expect(calls(fetch).slice(before)).toContain('GET /fields');
});

test('041 FR-025, FR-026: the dialog names the trigram index; it goes before the PATCH', async () => {
	const trigram = { id: 'i1', name: 'bo_t003_col_title_trgm', fields: ['title'], type: 'trigram', unique: false };
	const { fetch } = await openTitle({
		[`GET ${INDEXES}`]: () => json({ data: [trigram], meta: { vendor: 'postgres' } }),
		[`DELETE ${INDEXES}/bo_t003_col_title_trgm`]: () => new Response(null, { status: 204 }),
		[PATCH]: patched,
	});
	useFieldDetailStore().update({ field: { type: 'integer' } });
	await flushPromises();

	saveButton().click();
	await flushPromises();
	expect(confirmDialog()!.textContent).toContain('bo_t003_col_title_trgm');
	confirmButton().click();
	await flushPromises();

	expect(writesOf(fetch)).toEqual([`DELETE ${INDEXES}/bo_t003_col_title_trgm`, PATCH]);
	expect(calls(fetch).filter((c) => c === `GET ${INDEXES}`)).toHaveLength(2);
});
