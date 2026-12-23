// Spec 043 (T022, T029, T037): the Tree layout state over the fixture API: requests, options, moves and their rollback.
import { flushPromises, mount, enableAutoUnmount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockFixtureApi } from '../../test-utils/fetch.ts';
import type { FixtureUser } from '../../test-utils/fixtures.ts';
import { saveAsCSV } from '../../utils/save-as-csv.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { treeSnapshot } from './fixtures.ts';
import tree from './index.ts';

vi.mock('../../utils/save-as-csv.ts', () => ({ saveAsCSV: vi.fn() }));

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;
let hydrated = 0;

async function hydrate(
	options: Parameters<typeof treeSnapshot>[0] = {},
	{ user = 'admin' as FixtureUser, answers = {} }: { user?: FixtureUser; answers?: Record<string, unknown> } = {},
) {
	vi.unstubAllGlobals();
	await replaceQueue();
	setActivePinia(createPinia());
	fetch = mockFixtureApi(treeSnapshot(options), { user, answers } as any);
	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
	hydrated = fetch.mock.calls.length;
}

beforeEach(() => hydrate());
afterEach(() => assertOnlyKnownRequests(calls(fetch)));

async function mountTree(initial: Record<string, any> = {}) {
	const { collection = 'bo_tree', layoutOptions = null, layoutQuery = null, ...rest } = initial;
	const options = ref(layoutOptions);
	const query = ref(layoutQuery);
	const selection = ref<(string | number)[]>([]);
	const props = ref<Record<string, any>>(rest);
	let state: Record<string, any> = {};
	const Wrapper = createLayoutWrapper(tree);

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection,
					layoutOptions: options.value,
					layoutQuery: query.value,
					selection: selection.value,
					...props.value,
					'onUpdate:layoutOptions': (value: any) => (options.value = value),
					'onUpdate:layoutQuery': (value: any) => (query.value = value),
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{ default: (scope: { layoutState: Record<string, any> }) => ((state = scope.layoutState), h('div')) },
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	mount(Harness, { global: { plugins: [router, i18n] } });
	await vi.waitFor(() => expect(state['loading']).toBe(false));
	await flushPromises();

	return { options, query, selection, props, router, state: () => state };
}

const requests = () => calls(fetch).slice(hydrated);

const params = (call: string) => {
	const search = new URL(call.replace(/^\w+ /, ''), 'http://api.test').searchParams;
	return Object.fromEntries(
		[...search].map(([key, value]) => [key, /^[{[]/.test(value) ? JSON.parse(value) : value]),
	) as Record<string, any>;
};

const lists = () =>
	requests()
		.filter((call) => call.startsWith('GET /items/bo_tree?') && !call.includes('aggregate'))
		.map(params);
const bodies = () =>
	fetch.mock.calls
		.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
		.map(([, init]) => JSON.parse((init as RequestInit).body as string));

const names = (state: Record<string, any>, parent: number | null) =>
	state['levelItems'](parent).map((item: any) => item.name);

/** Answers PATCH /items/bo_tree with 403. */
const refusePatch = {
	'PATCH /items/bo_tree': () => json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403),
};

describe('loading', () => {
	test('the root level, the child counts of the page, and the total', async () => {
		const { state } = await mountTree();

		expect(lists()).toEqual([
			{ filter: { parent: { _null: true } }, fields: 'id,name,parent,sort', sort: 'sort', limit: '100', page: '1' },
		]);
		const counts = requests()
			.filter((call) => call.includes('aggregate'))
			.map(params);
		expect(counts).toHaveLength(2);
		expect(counts).toContainEqual({ aggregate: { countDistinct: 'id' } });
		expect(counts).toContainEqual({
			aggregate: { count: 'id' },
			groupBy: 'parent',
			filter: { parent: { _in: [1, 5, 6] } },
			limit: '3',
		});

		expect(names(state(), null)).toEqual(['Root', 'Leaf', 'Many']);
		expect(state()['counts']).toMatchObject({ '1': 2, '5': 0, '6': 150 });
		expect(state()['showingCount']).toBe('156 Items');
	});

	test('a level loads when it opens, 100 items at a time, and is kept when closed', async () => {
		const { state } = await mountTree();

		expect(await state()['toggle'](6)).toBe(100);
		expect(lists().at(-1)).toMatchObject({ filter: { parent: { _eq: 6 } }, page: '1' });
		expect(state()['remaining'](6)).toBe(50);
		expect(state()['canReorder'](6)).toBe(false);

		expect(await state()['loadMore'](6)).toBe(50);
		expect(lists().at(-1)).toMatchObject({ page: '2' });
		expect(state()['remaining'](6)).toBe(0);
		expect(state()['canReorder'](6)).toBe(true);
		expect(new Set(names(state(), 6)).size).toBe(150);

		const before = requests().length;
		await state()['toggle'](6);
		expect(state()['open']['6']).toBe(false);
		await state()['toggle'](6);
		expect(requests()).toHaveLength(before);
	});

	test('refresh loads the open levels again and keeps them open', async () => {
		const { state } = await mountTree();
		await state()['toggle'](1);
		await state()['toggle'](6);
		await state()['loadMore'](6);
		await state()['refresh']();

		expect(names(state(), 1)).toEqual(['Child A', 'Child B']);
		expect(state()['levelItems'](6)).toHaveLength(150);
		expect(state()['open']).toMatchObject({ '1': true, '6': true });
	});

	test('a failed level closes again and throws; it can be opened later', async () => {
		const { state } = await mountTree();
		fetch.mockImplementationOnce(async () => json({ errors: [{ message: 'x' }] }, 400));

		await expect(state()['toggle'](1)).rejects.toBeTruthy();
		expect(state()['open']['1']).toBe(false);
		expect(state()['levels']['1']).toBeUndefined();

		expect(await state()['toggle'](1)).toBe(2);
	});

	test('a failed root request is the error of the layout', async () => {
		await hydrate(
			{},
			{
				answers: {
					'GET /items/bo_tree': () => json({ errors: [{ message: 'x', extensions: { code: 'FORBIDDEN' } }] }, 403),
				},
			},
		);
		const { state } = await mountTree();
		expect(state()['error']).toBeTruthy();
		expect(state()['levelItems'](null)).toEqual([]);
	});

	test('the archive filter of the page goes with every request, and does not turn the tree off', async () => {
		const filterSystem = { name: { _neq: 'Leaf' } };
		const { state } = await mountTree({ filter: filterSystem, filterSystem });

		expect(state()['flat']).toBe(false);
		expect(names(state(), null)).toEqual(['Root', 'Many']);
		for (const call of requests()) expect(JSON.stringify(params(call)['filter'])).toContain('"_neq":"Leaf"');
	});
});

describe('flat list', () => {
	test.each([
		['a search', { search: 'Child' }],
		['a user filter', { filter: { name: { _contains: 'hild' } }, filterUser: { name: { _contains: 'hild' } } }],
	])('%s lists the matches with pages and no moves', async (_, props) => {
		const { state } = await mountTree(props);
		await vi.waitFor(() => expect(state()['items']).toHaveLength(3), { timeout: 2000 });

		expect(state()['flat']).toBe(true);
		expect(state()['canMove']).toBe(false);
		expect(state()['canReorder'](null)).toBe(false);
		expect(lists().at(-1)).toMatchObject({ limit: '25', page: '1', sort: 'sort' });
		expect(lists().every((call) => !JSON.stringify(call).includes('_null'))).toBe(true);
	});

	test('clearing the search brings the tree back', async () => {
		const { state, props } = await mountTree({ search: 'Child' });
		props.value = {};
		await vi.waitFor(() => expect(names(state(), null)).toEqual(['Root', 'Leaf', 'Many']), { timeout: 2000 });
	});
});

describe('options', () => {
	test('without a manual sort field: the chosen field and direction; reordering is off, moves stay', async () => {
		await hydrate({ sortField: null });
		const { state, options } = await mountTree();
		expect(lists()[0]!['sort']).toBe('id');
		expect(state()['canReorder'](null)).toBe(false);
		expect(state()['canMove']).toBe(true);

		state()['sortField'] = 'name';
		await flushPromises();
		state()['sortDirection'] = 'desc';
		await flushPromises();
		expect(options.value).toEqual({ sortField: 'name', sortDirection: 'desc' });
		await vi.waitFor(() => expect(lists().at(-1)!['sort']).toBe('-name'), { timeout: 2000 });
	});

	test('saved values of the wrong type or of a missing field are ignored', async () => {
		const { state } = await mountTree({
			layoutOptions: { parentField: 'gone', template: 5, subtitle: {}, sortField: 'gone', sortDirection: 'up' },
		});

		expect(state()['parentField']).toBe('parent');
		expect(state()['template']).toBe('{{ name }}');
		expect(state()['subtitle']).toBeUndefined();
		expect(state()['sortField']).toBe('id');
		expect(state()['sortDirection']).toBe('asc');
	});

	test('two parent fields: none is chosen and nothing is requested', async () => {
		const relations = useRelationsStore();
		const parent = relations.relations.find((r) => r.collection === 'bo_tree' && r.field === 'parent')!;
		relations.relations = [...relations.relations, { ...parent, field: 'sort' }];
		const { state } = await mountTree();

		expect(state()['parentFields']).toHaveLength(2);
		expect(state()['parentField']).toBeUndefined();
		expect(requests()).toEqual([]);
	});

	test('a collection without a parent field', async () => {
		const { state } = await mountTree({ collection: 'bo_content' });
		expect(state()['parentFields']).toEqual([]);
		expect(requests()).toEqual([]);
	});
});

describe('moves', () => {
	test('another parent: one PATCH with the parent and the changed sort numbers; both parents counted again', async () => {
		const { state } = await mountTree();
		await state()['toggle'](1);
		const before = lists().length;

		expect(await state()['move'](5, 1, 0)).toBe(true);

		expect(bodies()).toEqual([
			[
				{ id: 5, parent: 1, sort: 1 },
				{ id: 2, sort: 2 },
				{ id: 4, sort: 3 },
			],
		]);
		expect(requests().some((call) => call.includes('/utils/sort'))).toBe(false);
		expect(names(state(), 1)).toEqual(['Leaf', 'Child A', 'Child B']);
		expect(names(state(), null)).toEqual(['Root', 'Many']);
		expect(state()['counts']['1']).toBe(3);
		expect(lists()).toHaveLength(before);
		expect(params(requests().at(-1)!)['filter']).toEqual({ parent: { _in: ['1'] } });
	});

	test('a new order writes only the rows whose number changed', async () => {
		const { state } = await mountTree();
		const [root, leaf, many] = state()['levelItems'](null);
		expect(await state()['reorder'](null, [root, many, leaf])).toBe(true);
		expect(bodies()).toEqual([
			[
				{ id: 6, sort: 2 },
				{ id: 5, sort: 3 },
			],
		]);
		expect(await state()['reorder'](null, state()['levelItems'](null))).toBe(false);
		expect(bodies()).toHaveLength(1);
	});

	test('a target that is closed or not fully loaded gets the parent only', async () => {
		const { state } = await mountTree();
		await state()['move'](5, 1);
		expect(bodies().at(-1)).toEqual([{ id: 5, parent: 1 }]);
		expect(state()['levels']['1']).toBeUndefined();

		await state()['toggle'](6);
		await state()['move'](1, 6, 0);
		expect(bodies().at(-1)).toEqual([{ id: 1, parent: 6 }]);
	});

	test('no request for the item itself, a loaded descendant or the same parent', async () => {
		const { state } = await mountTree();
		await state()['toggle'](1);
		await state()['toggle'](2);

		expect(await state()['move'](1, 1)).toBe(false);
		expect(await state()['move'](1, 3)).toBe(false);
		expect(await state()['move'](2, 1)).toBe(false);
		expect(bodies()).toEqual([]);
	});

	test('a refused save puts the items, counts and open state back', async () => {
		await hydrate({}, { answers: refusePatch });
		const { state } = await mountTree();
		await state()['toggle'](1);
		const before = JSON.stringify([state()['levels'], state()['counts'], state()['open']]);

		const move = state()['move'](4, 5, 0);
		expect(state()['saving']).toBe(true);
		expect(names(state(), 5)).toEqual(['Child B']);
		expect(await state()['move'](2, 5)).toBe(false);

		await expect(move).rejects.toBeTruthy();
		expect(JSON.stringify([state()['levels'], state()['counts'], state()['open']])).toBe(before);
		expect(state()['saving']).toBe(false);
	});

	test('move into: reads the parents of the target up to the root', async () => {
		const { state } = await mountTree();
		// 3 is not loaded; its parents are 2 and 1.
		expect(await state()['moveInto'](5, 3)).toBe('moved');
		expect(requests().filter((call) => /items\/bo_tree\/\d/.test(call))).toEqual([
			'GET /items/bo_tree/3?fields=id,parent',
			'GET /items/bo_tree/2?fields=id,parent',
			'GET /items/bo_tree/1?fields=id,parent',
		]);
		expect(bodies()).toEqual([[{ id: 5, parent: 3 }]]);
		expect(names(state(), null)).toEqual(['Root', 'Many']);
	});

	test('move into: refused for a descendant, an existing loop and an unreadable parent', async () => {
		const { state } = await mountTree();
		expect(await state()['moveInto'](1, 3)).toBe('refused');
		expect(await state()['moveInto'](5, 999)).toBe('refused');

		await hydrate({
			rows: [
				{ id: 1, name: 'A', parent: null, sort: 1 },
				{ id: 2, name: 'B', parent: 3, sort: 1 },
				{ id: 3, name: 'C', parent: 2, sort: 1 },
			],
		});
		const looped = await mountTree();
		expect(await looped.state()['moveInto'](1, 2)).toBe('refused');
		expect(bodies()).toEqual([]);
	});

	test.each([
		['select mode', 'admin', { selectMode: true }],
		['a read-only layout', 'admin', { readonly: true }],
		['no update permission', 'bo-viewer', {}],
	] as [string, FixtureUser, object][])('off in %s', async (_, user, props) => {
		await hydrate({}, { user });
		const { state } = await mountTree(props);
		expect(state()['canMove']).toBe(false);
		expect(state()['canReorder'](null)).toBe(false);
		expect(await state()['move'](5, 1)).toBe(false);
		expect(bodies()).toEqual([]);
	});
});

test('a click opens the item, and selects it in select mode', async () => {
	const { state, router } = await mountTree();
	const push = vi.spyOn(router, 'push');
	state()['onClick']({ item: { id: 5 }, event: new MouseEvent('click') });
	expect(push).toHaveBeenCalledWith('/content/bo_tree/5');

	const select = await mountTree({ selectMode: true });
	select.state()['onClick']({ item: { id: 5 }, event: new MouseEvent('click') });
	await flushPromises();
	expect(select.selection.value).toEqual([5]);
});

test('download writes the items on screen in tree order', async () => {
	const { state } = await mountTree();
	await state()['toggle'](1);
	state()['download']();
	const [collection, fields, items] = vi.mocked(saveAsCSV).mock.lastCall!;
	expect([collection, fields]).toEqual(['bo_tree', ['name']]);
	expect(items.map((item: any) => item.name)).toEqual(['Root', 'Child A', 'Child B', 'Leaf', 'Many']);
});
