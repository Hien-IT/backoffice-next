// The user story 1 part of directus/app/src/modules/content/routes/collection.vue (no DR test): page header,
// layout and its slots from the registry, archive filter, create permission, not found, bookmark title.
import type { Preset } from '@directus/types';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { computed, defineComponent, h, ref } from 'vue';
import { mockApi } from '../../../test-utils/fetch.ts';
import { forbidden, expectLayoutErrorReset } from '../../../test-utils/layout-error.ts';
import { mountLayout } from '../../../test-utils/layout.ts';
import { useSidebarStore } from '../../../layout/stores/sidebar.ts';
import { useCollectionsStore, type Collection } from '../../../stores/collections.ts';
import { usePermissionsStore, type CollectionAccess } from '../../../stores/permissions.ts';
import { usePresetsStore } from '../../../stores/presets.ts';
import { useUserStore } from '../../../stores/user.ts';
import type { AppUser } from '../../../types/user.ts';
import CollectionRoute from './CollectionRoute.vue';
import PageHeader from '../../../layout/PageHeader.vue';
import SearchInput from '../../../components/SearchInput.vue';
import ExportSidebarDetail from '../../../components/sidebar/ExportSidebarDetail.vue';

vi.mock('../../../layouts/index.ts', () => {
	const slot = (name: string) =>
		defineComponent({ inheritAttrs: false, setup: () => () => h('div', { [`data-${name}`]: '' }, name) });

	const component = defineComponent({
		inheritAttrs: false,
		setup:
			(_, { attrs, slots }) =>
			() =>
				h('div', { 'data-layout': '', 'data-filter-system': JSON.stringify(attrs['filterSystem'] ?? null) }, [
					slots['no-items']?.(),
					// D-227: a failed list request (`window.__layoutError`) renders the error slot with its reset.
					(window as any).__layoutError
						? slots['error']?.({ error: (window as any).__layoutError, reset: attrs['resetPreset'] })
						: null,
				]),
	});

	const tabular = {
		id: 'tabular',
		name: 'Table',
		icon: 'table_rows',
		component,
		slots: { options: slot('options'), sidebar: slot('sidebar'), actions: slot('actions') },
		setup: () => ({}),
	};

	// Spec 043: a stand-in for each Backoffice layout.
	const layouts = [
		tabular,
		{ ...tabular, id: 'bo-tree', name: 'Tree' },
		{ ...tabular, id: 'bo-timeline', name: 'Timeline' },
		// With changes that are not saved: `window.__edits` sets them and holds the answer of the dialog.
		{ ...tabular, id: 'bo-spreadsheet', name: 'Spreadsheet', setup: () => (window as any).__edits ?? {} },
	];

	const getLayouts = (collection?: string) => (((window as any).__layoutsOf = collection), layouts);

	return { getLayouts, getLayout: (id: string) => layouts.find((layout) => layout.id === id) };
});

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

const articles = {
	collection: 'articles',
	name: 'Articles',
	icon: 'article',
	color: '#2ECDA7',
	schema: { name: 'articles' },
	meta: { archive_field: 'status', archive_value: 'archived', archive_app_filter: true, hidden: false, group: null },
} as unknown as Collection;

function setup(props: Record<string, unknown>, permissions: CollectionAccess | null = null) {
	return mountLayout(CollectionRoute, {
		props: { collection: 'articles', ...props },
		beforeMount() {
			useCollectionsStore().collections = [articles];
			const admin = permissions === null;
			useUserStore().currentUser = { id: 'u1', admin_access: admin, app_access: true, role: null } as AppUser;
			// /permissions/me answers full access to every collection for an admin.
			usePermissionsStore().permissions = permissions ?? { articles: { read: { access: 'full', fields: ['*'] } } };
		},
	});
}

beforeEach(() => {
	mockApi({});
	localStorage.clear();
	(window as any).__layoutError = undefined;
	(window as any).__edits = undefined;
});

describe('CollectionRoute', () => {
	test('header, breadcrumb, layout component and slots, create link (admin)', async () => {
		const { wrapper } = await setup({});

		expect(wrapper.get('h1').text()).toBe('Articles');
		// D-101: the breadcrumb is passed to PageHeader but not shown.
		expect((wrapper.findComponent(PageHeader).props('breadcrumb') as { name: string }[])[0]!.name).toBe('Content');
		expect(wrapper.find('[data-layout]').exists()).toBe(true);
		expect(wrapper.find('[data-actions]').exists()).toBe(true);
		// Spec 043 (D-239.2): the layouts of this collection.
		expect((window as any).__layoutsOf).toBe('articles');
		// The detail panel is a closed drawer below `xl` (happy-dom width): its sections are checked through the store.
		useSidebarStore().activeAccordionItem = 'layout';
		await flushPromises();
		expect(document.body.querySelector('[data-sidebar]')).not.toBeNull();
		expect(document.body.querySelector('[data-options]')).not.toBeNull();
		expect(wrapper.get('a[aria-label="Create Item"]').attributes('href')).toBe('/content/articles/+');
		// The no-items slot of the page: the empty state with its create button.
		expect(wrapper.text()).toContain('No Items');
	});

	test('archive filter: not archived by default, archived, all (FR-044)', async () => {
		const filterOf = async (archive: string | null) =>
			JSON.parse((await setup({ archive })).wrapper.get('[data-layout]').attributes('data-filter-system')!);

		expect(await filterOf(null)).toEqual({ status: { _neq: 'archived' } });
		expect(await filterOf('archived')).toEqual({ status: { _eq: 'archived' } });
		expect(await filterOf('all')).toBeNull();
	});

	test('no archive filter without read access to the archive field', async () => {
		const { wrapper } = await setup({}, { articles: { read: { access: 'full', fields: ['title'] } } });

		expect(wrapper.get('[data-layout]').attributes('data-filter-system')).toBe('null');
	});

	test('create is disabled without create permission (FR-098)', async () => {
		const { wrapper } = await setup({}, { articles: { read: { access: 'full', fields: ['*'] } } });
		const button = wrapper.get('button[aria-label="Not Allowed"]');

		expect(button.attributes('disabled')).toBeDefined();
		expect(wrapper.find('a[aria-label="Create Item"]').exists()).toBe(false);
	});

	test('unknown and system collections show not found', async () => {
		expect((await setup({ collection: 'nope' })).wrapper.get('h1').text()).toBe('Page Not Found');
		expect((await setup({ collection: 'directus_users' })).wrapper.get('h1').text()).toBe('Page Not Found');
	});

	test('a bookmark shows its title and the collection breadcrumb', async () => {
		const { wrapper } = await mountLayout(CollectionRoute, {
			props: { collection: 'articles', bookmark: '4' },
			beforeMount() {
				useCollectionsStore().collections = [articles];
				useUserStore().currentUser = { id: 'u1', admin_access: true, app_access: true, role: null } as AppUser;
				usePresetsStore().collectionPresets = [
					{ id: 4, collection: 'articles', user: 'u1', role: null, bookmark: 'Drafts', layout: 'tabular' } as Preset,
				];
			},
		});

		expect(wrapper.get('h1').text()).toBe('Drafts');
		expect((wrapper.findComponent(PageHeader).props('breadcrumb') as { name: string }[]).at(-1)!.name).toBe('Articles');
	});

	test('the system collection backoffice_migrations shows not found (spec 022 D-181)', async () => {
		expect((await setup({ collection: 'backoffice_migrations' })).wrapper.get('h1').text()).toBe('Page Not Found');
	});
});

// Spec 022 D-179: the toggles of directus_collections (bo_show_*); null or missing means shown (FR-007).
describe('a failed list request (D-227)', () => {
	test('shows the error code and Reset Page Preferences, which saves the tabular defaults', async () => {
		const fetch = mockApi({ 'POST /presets': { id: 1 } });
		(window as any).__layoutError = forbidden;
		await setup({});
		await expectLayoutErrorReset(fetch, 'articles');
	});
});

describe('CollectionRoute toggles', () => {
	async function mountWith(meta: Record<string, unknown>) {
		return mountLayout(CollectionRoute, {
			props: { collection: 'articles', bookmark: '4' },
			beforeMount() {
				useCollectionsStore().collections = [{ ...articles, meta: { ...articles.meta, ...meta } } as Collection];
				useUserStore().currentUser = { id: 'u1', admin_access: true, app_access: true, role: null } as AppUser;
				usePermissionsStore().permissions = { articles: { read: { access: 'full', fields: ['*'] } } };
				usePresetsStore().collectionPresets = [
					{
						id: 4,
						collection: 'articles',
						user: 'u1',
						role: null,
						bookmark: 'Drafts',
						layout: 'tabular',
						search: 'abc',
					},
				] as Preset[];
			},
		});
	}

	const layoutSearch = (wrapper: Awaited<ReturnType<typeof mountWith>>['wrapper']) =>
		wrapper.findComponent({ name: 'tabular-wrapper' }).props('search');

	test('bo_show_search false: no keyword box, the bookmark search is not sent and stays in the bookmark (FR-003, FR-004)', async () => {
		const { wrapper } = await mountWith({ bo_show_search: false });

		expect(wrapper.findComponent(SearchInput).props('showSearch')).toBe(false);
		expect(layoutSearch(wrapper)).toBeNull();
		expect(usePresetsStore().collectionPresets[0]!.search).toBe('abc');
	});

	test.each([{ bo_show_search: null }, { bo_show_search: true }, {}])(
		'%o: the keyword box and the search as before',
		async (meta) => {
			const { wrapper } = await mountWith(meta);

			expect(wrapper.findComponent(SearchInput).props('showSearch')).toBe(true);
			expect(layoutSearch(wrapper)).toBe('abc');
			// Spec 028 (D-206): the Content page turns on the field picker of the filter value.
			expect(wrapper.findComponent(SearchInput).props('includeFieldCompare')).toBe(true);
		},
	);

	// FR-005: the Import / Export section of the detail panel.
	const exportPanel = async (meta: Record<string, unknown>) => {
		const { wrapper } = await mountWith(meta);
		useSidebarStore().activeAccordionItem = 'export';
		await flushPromises();
		return wrapper.findComponent(ExportSidebarDetail);
	};

	test('bo_show_import and bo_show_export false: no Import / Export section', async () => {
		expect((await exportPanel({ bo_show_import: false, bo_show_export: false })).exists()).toBe(false);
	});

	test('one of them false: the section with that part hidden; the search sent is the one the layout gets', async () => {
		const importHidden = await exportPanel({ bo_show_import: false });
		expect(importHidden.props()).toMatchObject({ showImport: false, showExport: true, search: 'abc' });

		const exportHidden = await exportPanel({ bo_show_export: null, bo_show_import: true, bo_show_search: false });
		expect(exportHidden.props()).toMatchObject({ showImport: true, showExport: true, search: undefined });

		const both = await exportPanel({ bo_show_export: false });
		expect(both.props()).toMatchObject({ showImport: true, showExport: false });
	});
});

// Spec 043 (US5): a Backoffice layout uses the page like the tabular layout.
describe.each(['bo-tree', 'bo-timeline', 'bo-spreadsheet'])('CollectionRoute with the layout %s', (layout) => {
	const layoutOptions = { parentField: 'parent' };

	const mountBookmark = (meta: Record<string, unknown> = {}) =>
		mountLayout(CollectionRoute, {
			props: { collection: 'articles', bookmark: '4' },
			beforeMount() {
				useCollectionsStore().collections = [{ ...articles, meta: { ...articles.meta, ...meta } } as Collection];
				useUserStore().currentUser = { id: 'u1', admin_access: true, app_access: true, role: null } as AppUser;
				usePermissionsStore().permissions = { articles: { read: { access: 'full', fields: ['*'] } } };
				usePresetsStore().collectionPresets = [
					{
						id: 4,
						collection: 'articles',
						user: 'u1',
						role: null,
						bookmark: 'Drafts',
						layout,
						layout_options: { [layout]: layoutOptions },
						search: 'abc',
					},
				] as unknown as Preset[];
			},
		});

	test('a bookmark opens it with its options; a selection shows the batch buttons', async () => {
		const { wrapper } = await mountBookmark();
		const stand = wrapper.findComponent({ name: `${layout}-wrapper` });
		expect(stand.props('layoutOptions')).toEqual(layoutOptions);
		expect(wrapper.find('button[aria-label="Delete"]').exists()).toBe(false);

		stand.vm.$emit('update:selection', [1, 2]);
		await flushPromises();
		for (const label of ['Delete', 'Archive', 'Edit'])
			expect(wrapper.find(`button[aria-label^="${label}"]`).exists()).toBe(true);
	});

	test('the search and export toggles of the collection apply (022)', async () => {
		const { wrapper } = await mountBookmark({ bo_show_search: false, bo_show_import: false, bo_show_export: false });
		expect(wrapper.findComponent({ name: `${layout}-wrapper` }).props('search')).toBeNull();
		useSidebarStore().activeAccordionItem = 'export';
		await flushPromises();
		expect(wrapper.findComponent(ExportSidebarDetail).exists()).toBe(false);
	});
});

// Spec 043 (FR-042, FR-042a): the page while the Spreadsheet layout has changes that are not saved.
describe('CollectionRoute with changes not saved in the layout', () => {
	const BLOCKED = 'Save or discard your changes first';
	const hasEdits = ref(true);
	const confirmDiscard = vi.fn<() => Promise<boolean>>();

	beforeEach(() => {
		hasEdits.value = true;
		confirmDiscard.mockReset().mockResolvedValue(false);
		(window as any).__edits = { hasEdits: computed(() => hasEdits.value), confirmDiscard };
	});

	async function open() {
		const mounted = await mountLayout(CollectionRoute, {
			props: { collection: 'articles', bookmark: '4' },
			beforeMount() {
				useCollectionsStore().collections = [articles];
				useUserStore().currentUser = { id: 'u1', admin_access: true, app_access: true, role: null } as AppUser;
				usePermissionsStore().permissions = { articles: { read: { access: 'full', fields: ['*'] } } };
				usePresetsStore().collectionPresets = [
					{ id: 4, collection: 'articles', user: 'u1', bookmark: 'Drafts', layout: 'bo-spreadsheet', search: 'abc' },
				] as unknown as Preset[];
			},
		});

		const stand = mounted.wrapper.findComponent({ name: 'bo-spreadsheet-wrapper' });
		return { ...mounted, stand, search: mounted.wrapper.findComponent(SearchInput) };
	}

	test('the batch buttons and the import are off and say why; without changes they are on', async () => {
		const { wrapper, stand } = await open();
		stand.vm.$emit('update:selection', [1]);
		await flushPromises();
		const blocked = () => wrapper.findAll(`button[aria-label="${BLOCKED}"]`);
		expect(blocked()).toHaveLength(3);
		for (const button of blocked()) expect(button.attributes('disabled')).toBeDefined();

		useSidebarStore().activeAccordionItem = 'export';
		await flushPromises();
		expect(wrapper.findComponent(ExportSidebarDetail).props('importBlocked')).toBe(BLOCKED);

		hasEdits.value = false;
		await flushPromises();
		expect(blocked()).toHaveLength(0);
		expect(wrapper.get('button[aria-label="Delete"]').attributes('disabled')).toBeUndefined();
		expect(wrapper.findComponent(ExportSidebarDetail).props('importBlocked')).toBeUndefined();
	});

	test('closing the tab asks only while there are changes', async () => {
		await open();
		const leave = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
		expect(leave()).toBe(true);
		hasEdits.value = false;
		expect(leave()).toBe(false);
	});

	test('search and filter ask first: kept, the box shows the search in use again; discarded, they apply', async () => {
		const { stand, search } = await open();
		const input = search.get('input').element as HTMLInputElement;
		input.value = 'abcd';
		search.vm.$emit('update:modelValue', 'abcd');
		await flushPromises();
		expect(confirmDiscard).toHaveBeenCalledTimes(1);
		expect(stand.props('search')).toBe('abc');
		expect(input.value).toBe('abc');

		const filter = { status: { _eq: 'draft' } };
		search.vm.$emit('update:filter', filter);
		await flushPromises();
		expect(confirmDiscard).toHaveBeenCalledTimes(2);
		expect(stand.props('filterUser')).toBeNull();

		confirmDiscard.mockResolvedValue(true);
		search.vm.$emit('update:filter', filter);
		await flushPromises();
		expect(stand.props('filterUser')).toEqual(filter);
	});

	test('another layout and Reset Page Preferences ask first', async () => {
		const { wrapper, stand } = await open();
		await stand.props('resetPreset')();
		expect(confirmDiscard).toHaveBeenCalledTimes(1);

		useSidebarStore().activeAccordionItem = 'layout';
		await flushPromises();
		const detail = wrapper.findComponent({ name: 'LayoutSidebarDetail' });
		detail.vm.$emit('update:modelValue', 'tabular');
		await flushPromises();
		expect(confirmDiscard).toHaveBeenCalledTimes(2);
		expect(wrapper.findComponent({ name: 'bo-spreadsheet-wrapper' }).exists()).toBe(true);

		confirmDiscard.mockResolvedValue(true);
		detail.vm.$emit('update:modelValue', 'tabular');
		await flushPromises();
		expect(wrapper.findComponent({ name: 'tabular-wrapper' }).exists()).toBe(true);
	});

	test('nothing asks without changes', async () => {
		hasEdits.value = false;
		const { stand, search } = await open();
		search.vm.$emit('update:modelValue', 'abcd');
		await flushPromises();
		expect(stand.props('search')).toBe('abcd');
		expect(confirmDiscard).not.toHaveBeenCalled();
	});
});
