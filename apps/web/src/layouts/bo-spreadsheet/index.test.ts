// Spec 043 (T059): the Spreadsheet layout state over the fixture API: requests, preset keys, changes, save, errors.
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { useNotices } from '../../composables/use-notices.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import { assertOnlyKnownRequests, calls, mockFixtureApi } from '../../test-utils/fetch.ts';
import type { Row } from '../../test-utils/fixtures.ts';
import tabular from '../tabular/index.ts';
import type { LayoutConfig } from '../types.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { FIELDS, row, ROWS, spreadsheetSnapshot } from './fixtures.ts';
import spreadsheet from './index.ts';
import { ROW } from './types.ts';

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;
let hydrated = 0;
/** Bodies of the write requests, in order. */
let writes: { method: string; body: any }[];
/** What the next write of a method answers; the API of the fixtures otherwise only says yes. */
let answers: Record<'POST' | 'PATCH', () => Response | Promise<Response>>;

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const refuse = (extensions: Record<string, unknown>, status = 400) =>
	json({ errors: [{ message: 'Refused', extensions }] }, status);

const WRITE = 'items/bo_content';

async function hydrate(rows?: Row[], meta?: Parameters<typeof spreadsheetSnapshot>[1]) {
	vi.unstubAllGlobals();
	await replaceQueue();
	setActivePinia(createPinia());
	writes = [];
	answers = { POST: () => json({ data: [] }), PATCH: () => json({ data: [] }) };

	const answer =
		(method: 'POST' | 'PATCH') =>
		({ init }: { init: RequestInit }) => {
			writes.push({ method, body: JSON.parse(String(init.body)) });
			return answers[method]();
		};

	fetch = mockFixtureApi(spreadsheetSnapshot(rows, meta), {
		answers: { [`POST /${WRITE}`]: answer('POST'), [`PATCH /${WRITE}`]: answer('PATCH') } as any,
	});

	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
	hydrated = fetch.mock.calls.length;
}

beforeEach(async () => {
	await hydrate();
	useNotices().queue.value = [];
});

afterEach(() => assertOnlyKnownRequests(calls(fetch)));

/** useItems throttles its requests by 500 ms. */
async function settle() {
	await flushPromises();
	await new Promise((resolve) => setTimeout(resolve, 520));
	await flushPromises();
}

async function mountState(props: Record<string, any> = {}, layout: LayoutConfig = spreadsheet) {
	const options = ref<Record<string, any> | null>(null);
	const query = ref<Record<string, any> | null>({ fields: FIELDS, sort: ['id'], page: 1, limit: 25 });
	const selection = ref<(string | number)[]>([]);
	const extra = ref(props);
	let state: Record<string, any> = {};
	const Wrapper = createLayoutWrapper(layout);

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection: 'bo_content',
					layoutOptions: options.value,
					layoutQuery: query.value,
					selection: selection.value,
					...extra.value,
					'onUpdate:layoutOptions': (value: any) => (options.value = value),
					'onUpdate:layoutQuery': (value: any) => (query.value = value),
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{ default: (scope: { layoutState: Record<string, any> }) => ((state = scope.layoutState), h('div')) },
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	mount(Harness, { global: { plugins: [router, i18n] } });
	await settle();
	return { options, query, selection, props: extra, state: () => state };
}

const reads = () =>
	calls(fetch)
		.slice(hydrated)
		.filter((call) => call.startsWith('GET ') || call.startsWith('SEARCH '));
const keys = (state: Record<string, any>) => state['rows'].map((item: Row) => item['id']);
const emptyKey = (state: Record<string, any>) => keys(state).at(-1);

test('the requests are the ones of the tabular layout; options and query are written in its shape', async () => {
	const { state, options, query } = await mountState();
	const own = reads();
	expect(own.length).toBeGreaterThan(0);

	state()['onSortChange']({ by: 'title', desc: true });
	state()['onAlignChange']('title', 'right');
	await flushPromises();
	state()['onUpdate:tableSpacing']('comfortable');
	await flushPromises();
	expect(query.value).toMatchObject({ fields: FIELDS, sort: ['-title'], limit: 25 });
	expect(options.value).toMatchObject({ align: { title: 'right' }, spacing: 'comfortable' });
	expect(state()['tableRowHeight']).toBe(58);

	await hydrate();
	await mountState({}, tabular);
	expect(own).toEqual(reads());
});

test('the smallest row is cozy, also with a preset that says compact', async () => {
	const { state, options } = await mountState();
	options.value = { spacing: 'compact' };
	await flushPromises();
	expect(state()['tableRowHeight']).toBe(43);
});

describe('changes', () => {
	test('count, marks, a value back to the original, "" and null are two values', async () => {
		const { state } = await mountState();
		expect(state()['hasEdits']).toBe(false);

		state()['setCell'](1, 'title', 'Changed');
		state()['setCell'](1, 'amount', 11);
		state()['setCell'](2, 'title', '');
		expect(state()['changeCount']).toBe(3);
		expect(state()['hasEdits']).toBe(true);
		expect(state()['isChanged'](1, 'title')).toBe(true);
		expect(state()['isChanged'](1, 'status')).toBe(false);
		expect(state()['rows'][0]).toMatchObject({ title: 'Changed', amount: 11, status: 'draft' });

		state()['setCell'](1, 'amount', '10');
		state()['setCell'](1, 'title', 'Item 1');
		state()['setCell'](2, 'title', null);
		expect(state()['edits']).toEqual({ 2: { title: null } });
		expect(writes).toEqual([]);
	});

	test('an open editor counts once its value changed; cancel leaves nothing', async () => {
		const { state } = await mountState();
		expect(state()['startEdit'](1, 'author')).toBe(false);
		expect(state()['startEdit'](1, 'title')).toBe(true);
		expect(state()['hasEdits']).toBe(false);
		state()['onUpdate:editing']({ ...state()['editing'], value: 'Typed', touched: true });
		expect(state()['hasEdits']).toBe(true);
		expect(state()['changeCount']).toBe(0);
		state()['onUpdate:editing'](null);
		expect(state()['hasEdits']).toBe(false);
	});

	test('new rows: another empty row, removed one by one, an emptied one is no change', async () => {
		const { state } = await mountState();
		expect(keys(state())).toHaveLength(4);
		const first = emptyKey(state());
		expect(state()['isEmptyRow'](first)).toBe(true);

		state()['setCell'](first, 'title', null);
		expect(state()['changeCount']).toBe(0);
		state()['setCell'](first, 'title', 'New');
		expect(keys(state())).toHaveLength(5);
		expect(state()['isEmptyRow'](first)).toBe(false);
		expect(state()['isNewRow'](first)).toBe(true);
		expect(state()['changeCount']).toBe(1);

		const second = emptyKey(state());
		state()['setCell'](second, 'title', 'Newer');
		expect(state()['changeCount']).toBe(2);
		state()['removeNewRow'](first);
		expect(state()['changeCount']).toBe(1);
		state()['setCell'](second, 'title', null);
		expect(state()['hasEdits']).toBe(false);
	});

	test('refresh keeps the changes; a changed row that is gone from the page stays shown (FR-045)', async () => {
		const { state, query } = await mountState();
		state()['setCell'](1, 'title', 'Changed');
		state()['setCell'](emptyKey(state()), 'title', 'New');
		state()['refresh']();
		await settle();
		expect(state()['changeCount']).toBe(2);
		expect(state()['rows'][0]['title']).toBe('Changed');
		expect(state()['isOffPage'](1)).toBe(false);

		query.value = { ...query.value!, limit: 1, sort: ['-id'] };
		await settle();
		expect(keys(state()).slice(0, 2)).toEqual([3, 1]);
		expect(state()['isOffPage'](1)).toBe(true);
		expect(state()['rows'][1]).toMatchObject({ title: 'Changed', amount: 10 });
	});

	test('a column width is saved to the preset and keeps the changes', async () => {
		const { state, options } = await mountState();
		state()['setCell'](1, 'title', 'Changed');
		state()['onUpdate:tableHeaders'](
			state()['tableHeaders'].map((header: any) => ({ ...header, width: header.value === 'title' ? 300 : 144 })),
		);
		await settle();
		expect(options.value).toMatchObject({ widths: { title: 300 } });
		expect(state()['edits']).toEqual({ 1: { title: 'Changed' } });
	});

	test('confirmDiscard: true without changes, else the answer of the dialog', async () => {
		const { state } = await mountState();
		await expect(state()['confirmDiscard']()).resolves.toBe(true);
		expect(state()['confirmOpen']).toBe(false);

		state()['setCell'](1, 'title', 'Changed');
		const kept = state()['confirmDiscard']();
		expect(state()['confirmOpen']).toBe(true);
		state()['answerDiscard'](false);
		await expect(kept).resolves.toBe(false);
		expect(state()['changeCount']).toBe(1);

		const discarded = state()['confirmDiscard']();
		state()['answerDiscard'](true);
		await expect(discarded).resolves.toBe(true);
		expect(state()['hasEdits']).toBe(false);
		expect(writes).toEqual([]);
	});

	test('closing the tab asks only while there are changes', async () => {
		const { state } = await mountState();
		const leave = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
		expect(leave()).toBe(false);
		state()['setCell'](1, 'title', 'Changed');
		expect(leave()).toBe(true);
	});
});

describe('permissions and modes', () => {
	const restrict = (permission: Record<string, unknown>) => {
		useUserStore().currentUser!.admin_access = false;
		usePermissionsStore().permissions = {
			bo_content: { read: { access: 'full', fields: ['*'] }, ...permission },
		} as any;
	};

	test('create without update: the empty row, and no cell of an existing item is edited', async () => {
		restrict({ create: { access: 'full', fields: ['title'] } });
		const { state } = await mountState();
		expect(keys(state())).toHaveLength(4);
		expect(state()['canEdit'](1, 'title')).toBe(false);
		expect(state()['canEdit'](emptyKey(state()), 'title')).toBe(true);
		expect(state()['canEdit'](emptyKey(state()), 'amount')).toBe(false);
	});

	test('update of some fields without create: no empty row, only those fields', async () => {
		restrict({ update: { access: 'partial', fields: ['amount'] } });
		const { state } = await mountState();
		expect(keys(state())).toEqual([1, 2, 3]);
		expect(state()['canEdit'](1, 'amount')).toBe(true);
		expect(state()['canEdit'](1, 'title')).toBe(false);
	});

	test.each([{ selectMode: true }, { readonly: true }])('%o: the tabular layout, nothing to edit', async (props) => {
		const { state } = await mountState(props);
		expect(state()['gridMode']).toBe(false);
		expect(keys(state())).toEqual([1, 2, 3]);
		expect(state()['startEdit'](1, 'title')).toBe(false);
	});

	test('no items: an empty row without a filter, "no results" with one', async () => {
		await hydrate([]);
		const { state, props } = await mountState();
		expect(keys(state())).toHaveLength(1);
		props.value = { search: 'nothing' };
		await settle();
		expect(keys(state())).toHaveLength(0);
	});
});

describe('save (contracts/web.md §4)', () => {
	test('new rows in one POST, then the changed fields in one PATCH; the grid is read and counted again', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		state()['setCell'](1, 'amount', 11);
		state()['setCell'](3, 'active', true);
		state()['setCell'](emptyKey(state()), 'title', 'New');
		const emptied = emptyKey(state());
		state()['setCell'](emptied, 'title', 'Gone');
		state()['setCell'](emptied, 'title', null);
		const before = reads().length;

		await expect(state()['save']()).resolves.toBe(true);
		expect(writes).toEqual([
			{ method: 'POST', body: [{ title: 'New' }] },
			{
				method: 'PATCH',
				body: [
					{ id: 1, title: 'One', amount: 11 },
					{ id: 3, active: true },
				],
			},
		]);
		expect(state()['hasEdits']).toBe(false);
		expect(state()['rows'][0]['title']).toBe('One');
		expect(useNotices().queue.value.map(({ title }) => title)).toEqual(['Created 1 item']);

		await settle();
		// The count (the total and the filtered one are the same query here) and the list.
		expect(reads().slice(before)).toEqual([
			expect.stringContaining('aggregate='),
			expect.stringContaining('&limit=25&page=1'),
		]);
	});

	test('only changes: no POST and no toast; an open editor is accepted first', async () => {
		const { state } = await mountState();
		state()['startEdit'](2, 'title');
		state()['onUpdate:editing']({ ...state()['editing'], value: 'Two', touched: true });
		await state()['save']();
		expect(writes).toEqual([{ method: 'PATCH', body: [{ id: 2, title: 'Two' }] }]);
		expect(useNotices().queue.value).toEqual([]);
	});

	test('nothing to save sends nothing', async () => {
		const { state } = await mountState();
		await expect(state()['save']()).resolves.toBe(false);
		expect(writes).toEqual([]);
	});

	test('while saving: a second save sends nothing and no cell can be edited (FR-039a)', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		let release!: (response: Response) => void;
		answers.PATCH = () => new Promise((resolve) => (release = resolve));

		const saving = state()['save']();
		await vi.waitFor(() => expect(release).toBeTypeOf('function'));
		expect(state()['saving']).toBe(true);
		expect(state()['canEdit'](1, 'title')).toBe(false);
		await expect(state()['save']()).resolves.toBe(false);
		await expect(state()['confirmDiscard']()).resolves.toBe(false);
		release(json({ data: [] }));
		await expect(saving).resolves.toBe(true);
		expect(writes).toHaveLength(1);
		expect(state()['saving']).toBe(false);
	});

	test('the checks of the page: required and validation rules at the cell, nothing sent', async () => {
		await hydrate(ROWS, {
			amount: { validation: { _and: [{ amount: { _lt: 100 } }] }, validation_message: 'Below 100' },
		});
		const { state } = await mountState();
		state()['setCell'](1, 'amount', 500);
		state()['setCell'](2, 'title', null);
		const added = emptyKey(state());
		state()['setCell'](added, 'amount', 5);

		await expect(state()['save']()).resolves.toBe(false);
		expect(writes).toEqual([]);
		expect(state()['errors']).toEqual({
			1: { amount: 'Below 100' },
			2: { title: 'Value is required' },
			[added]: { title: 'Value is required' },
		});
		expect(state()['notice'].messages[0]).toBe('Nothing was saved. Fix the marked cells and save again.');

		// The error goes when its cell is edited again.
		state()['setCell'](1, 'amount', 50);
		expect(state()['errors'][1]).toEqual({});
	});

	test('a required field the grid cannot take: the error is on the row and names the field (FR-044b)', async () => {
		await hydrate(ROWS, { author: { required: true }, code: { required: true } });
		const { state } = await mountState();
		const added = emptyKey(state());
		state()['setCell'](added, 'title', 'New');
		await state()['save']();
		expect(writes).toEqual([]);
		expect(state()['errors'][added][ROW]).toContain('Author is required and cannot be entered in this grid.');
		expect(state()['errors'][added][ROW]).toContain('Code is required');
		expect(state()['notice'].messages.join(' ')).toContain('Author is required');
	});

	test('a required field with a preset of the create permission is not missing', async () => {
		await hydrate(ROWS, { code: { required: true } });
		usePermissionsStore().permissions['bo_content']!.create = { access: 'full', fields: ['*'], presets: { code: 'x' } };
		const { state } = await mountState();
		state()['setCell'](emptyKey(state()), 'title', 'New');
		await expect(state()['save']()).resolves.toBe(true);
		expect(writes).toEqual([{ method: 'POST', body: [{ title: 'New' }] }]);
	});

	test('the POST is refused: no PATCH, everything is kept', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		const added = emptyKey(state());
		state()['setCell'](added, 'title', 'New');
		answers.POST = () => refuse({ code: 'FAILED_VALIDATION', field: 'title', type: 'regex' });

		await expect(state()['save']()).resolves.toBe(false);
		expect(writes.map(({ method }) => method)).toEqual(['POST']);
		expect(state()['changeCount']).toBe(2);
		expect(state()['errors']).toEqual({ [added]: { title: "Value doesn't have the correct format" } });
	});

	test('created, then the PATCH is refused: the next save does not create again (FR-039)', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		state()['setCell'](emptyKey(state()), 'title', 'New');
		answers.PATCH = () => refuse({ code: 'FORBIDDEN' }, 403);

		await state()['save']();
		expect(state()['created']).toEqual([]);
		expect(state()['edits']).toEqual({ 1: { title: 'One' } });
		expect(state()['notice'].messages[0]).toContain('1 new item was created.');
		expect(state()['errors']).toEqual({});

		answers.PATCH = () => json({ data: [] });
		await expect(state()['save']()).resolves.toBe(true);
		expect(writes.map(({ method }) => method)).toEqual(['POST', 'PATCH', 'PATCH']);
	});

	test('RECORD_NOT_UNIQUE marks the cell with the value; a field without its row marks every candidate', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'Same');
		state()['setCell'](2, 'title', 'Other');
		answers.PATCH = () => refuse({ code: 'RECORD_NOT_UNIQUE', field: 'title', value: 'Same' });
		await state()['save']();
		expect(state()['errors']).toEqual({ 1: { title: 'Value has to be unique' } });
		expect(state()['notice'].messages).toHaveLength(1);

		answers.PATCH = () => refuse({ code: 'FAILED_VALIDATION', field: 'title', type: 'nempty' });
		await state()['save']();
		expect(Object.keys(state()['errors'])).toEqual(['1', '2']);
		expect(state()['notice'].messages[1]).toContain('The server names the field but not the row.');
		expect(state()['changeCount']).toBe(2);
	});

	test('FORBIDDEN: only the notice, and it does not speak of marked cells', async () => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		answers.PATCH = () => refuse({ code: 'FORBIDDEN' }, 403);
		await state()['save']();
		expect(state()['errors']).toEqual({});
		expect(state()['notice'].messages[0]).toBe('Nothing was saved.');
		expect(state()['notice'].messages).toHaveLength(2);
	});

	test.each([
		['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
		['a proxy answers', () => new Response('<h1>Bad Gateway</h1>', { status: 502 })],
	])('%s: everything is kept and Save opens again after a read (FR-039b)', async (_name, answer) => {
		const { state } = await mountState();
		state()['setCell'](1, 'title', 'One');
		state()['setCell'](emptyKey(state()), 'title', 'New');
		answers.POST = answer;

		await state()['save']();
		expect(state()['notice'].kind).toBe('unknown');
		expect(state()['changeCount']).toBe(2);
		await expect(state()['save']()).resolves.toBe(false);
		expect(writes).toHaveLength(1);

		answers.POST = () => json({ data: [] });
		state()['refresh']();
		await settle();
		expect(state()['needsReload']).toBe(false);
		expect(state()['notice']).toBeNull();
		await expect(state()['save']()).resolves.toBe(true);
	});
});

test('an item of another page keeps its type of key in the PATCH', async () => {
	await hydrate([row(7)]);
	const { state } = await mountState();
	state()['setCell'](7, 'title', 'Seven');
	await state()['save']();
	expect(writes[0]!.body).toEqual([{ id: 7, title: 'Seven' }]);
});
