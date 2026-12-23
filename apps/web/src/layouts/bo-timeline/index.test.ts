// Spec 043 (T045, T053): the Timeline layout state over the fixture API: requests, options and rows.
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { formatISO } from 'date-fns';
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
import { assertOnlyKnownRequests, calls, mockFixtureApi } from '../../test-utils/fetch.ts';
import type { Row } from '../../test-utils/fixtures.ts';
import { saveAsCSV } from '../../utils/save-as-csv.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { GREEN, NOW, OPTIONS, plan, ROWS, timelineSnapshot } from './fixtures.ts';
import timeline from './index.ts';
import { getPeriod, getTicks, shiftPeriod } from './period.ts';
import type { TimelineRow } from './types.ts';

vi.mock('../../utils/save-as-csv.ts', () => ({ saveAsCSV: vi.fn() }));

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;
let hydrated = 0;

async function hydrate(rows?: Row[]) {
	vi.unstubAllGlobals();
	await replaceQueue();
	setActivePinia(createPinia());
	fetch = mockFixtureApi(timelineSnapshot(rows));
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
	vi.useFakeTimers({ toFake: ['Date'], now: NOW });
	await hydrate();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	// Read only (SC-014).
	expect(calls(fetch).filter((call) => !/^(GET|SEARCH) /.test(call))).toEqual([]);
	vi.useRealTimers();
});

async function mountTimeline(initial: Record<string, any> = {}) {
	const { collection = 'bo_content', layoutOptions = OPTIONS, ...rest } = initial;
	const options = ref<Record<string, any> | null>(layoutOptions);
	const selection = ref<(string | number)[]>([]);
	const props = ref<Record<string, any>>(rest);
	let state: Record<string, any> = {};
	const Wrapper = createLayoutWrapper(timeline);

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection,
					layoutOptions: options.value,
					selection: selection.value,
					...props.value,
					'onUpdate:layoutOptions': (value: any) => (options.value = value),
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{ default: (scope: { layoutState: Record<string, any> }) => ((state = scope.layoutState), h('div')) },
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	mount(Harness, { global: { plugins: [router, i18n] } });
	await settle();
	return { options, selection, props, router, state: () => state };
}

/** useItems throttles its requests by 500 ms. */
async function settle() {
	await flushPromises();
	await new Promise((resolve) => setTimeout(resolve, 600));
	await flushPromises();
}

const requests = () =>
	calls(fetch)
		.slice(hydrated)
		.filter((call) => call.startsWith('GET /items/bo_content?'))
		.map((call) => {
			const search = new URL(call.replace(/^\w+ /, '').replaceAll('+', '%2B'), 'http://api.test').searchParams;
			return Object.fromEntries(
				[...search].map(([key, value]) => [key, /^[{[]/.test(value) ? JSON.parse(value) : value]),
			) as Record<string, any>;
		});

const isCount = (params: Record<string, any>) => Object.keys(params).some((key) => key.startsWith('aggregate'));
const lists = () => requests().filter((params) => !isCount(params));
const counts = () => requests().filter(isCount);
const titles = (state: Record<string, any>) => (state['rows'] as TimelineRow[]).map(({ title }) => title);

const FROM = formatISO(new Date(2026, 11, 1));
const TO = `${formatISO(new Date(2027, 10, 30, 23, 59, 59)).slice(0, 19)}.999${FROM.slice(19)}`;

describe('requests', () => {
	test('the items that touch the period, by start date, 500 at most', async () => {
		const { state } = await mountTimeline();

		expect(lists()).toHaveLength(1);
		expect(lists()[0]).toMatchObject({
			sort: 'date_start,id',
			limit: '500',
			page: '1',
			filter: {
				_or: [
					{ date_start: { _between: [FROM, TO] } },
					{ _and: [{ date_start: { _lt: FROM } }, { date_end: { _gte: FROM } }] },
				],
			},
		});
		expect(lists()[0]!['fields'].split(',').sort()).toEqual(['date_end', 'date_start', 'id', 'title']);
		expect(titles(state())).toEqual(['Long', 'Plan', 'One day', 'Signing', 'Reversed']);
	});

	test('only a start date field: the items that start in the period', async () => {
		await mountTimeline({ layoutOptions: { startDateField: 'date_start' } });
		expect(lists()[0]!['filter']).toEqual({ date_start: { _between: [FROM, TO] } });
	});

	test('an end with a time must be after the start of the period', async () => {
		await mountTimeline({ layoutOptions: { startDateField: 'date_start', endDateField: 'at' } });
		expect(lists()[0]!['filter']._or[1]._and[1]).toEqual({ at: { _gt: FROM } });
	});

	test('the filter and the search of the page go with every request, also the count without a start date', async () => {
		const filter = { title: { _contains: 'o' } };
		await mountTimeline({ filter, filterUser: filter, search: 'x' });

		expect(lists()[0]).toMatchObject({ search: 'x', filter: { _and: [filter, { _or: expect.any(Array) }] } });
		const empty = counts().find((params) => JSON.stringify(params['filter'] ?? '').includes('_null'));
		expect(empty).toMatchObject({ search: 'x', filter: { _and: [filter, { date_start: { _null: true } }] } });
	});

	test('nothing is requested before a start date field is chosen, or when the saved one is gone', async () => {
		const { state } = await mountTimeline({ layoutOptions: null });
		await mountTimeline({ layoutOptions: { startDateField: 'gone' } });
		expect(requests()).toEqual([]);
		expect(state()['startDateField']).toBeUndefined();
		expect(state()['dateFields'].map(({ field }: any) => field)).toEqual(
			expect.arrayContaining(['date_start', 'date_end', 'at']),
		);
	});

	test('refresh asks again', async () => {
		const { state } = await mountTimeline();
		const before = requests().length;
		state()['refresh']();
		await settle();
		expect(requests().length - before).toBe(4);
	});
});

describe('rows', () => {
	const rowOf = (state: Record<string, any>, title: string) =>
		(state['rows'] as TimelineRow[]).find((row) => row.title === title)!;

	test('a date end includes its day; no end or an end before the start is a milestone', async () => {
		const { state } = await mountTimeline();
		expect(rowOf(state(), 'Plan')).toMatchObject({ start: new Date(2026, 11, 10), end: new Date(2027, 1, 11) });
		expect(rowOf(state(), 'One day').end).toEqual(new Date(2026, 11, 29));
		expect(rowOf(state(), 'Signing').end).toBeNull();
		expect(rowOf(state(), 'Reversed').end).toBeNull();
	});

	test('a date start with a date and time end (FR-033)', async () => {
		const { state } = await mountTimeline({ layoutOptions: { ...OPTIONS, endDateField: 'at' } });
		expect(rowOf(state(), 'Plan').end).toEqual(new Date(2026, 11, 10, 8));
	});

	test('the color of a select-color field only; the title falls back to the key', async () => {
		const { state } = await mountTimeline({ layoutOptions: { startDateField: 'date_start', colorField: 'tint' } });
		expect(rowOf(state(), '1').color).toBe(GREEN);
		expect(rowOf(state(), '3').color).toBeUndefined();
		const other = await mountTimeline({ layoutOptions: { ...OPTIONS, colorField: 'title' } });
		expect(other.state()['colorField']).toBeUndefined();
		expect(rowOf(other.state(), 'Plan').color).toBeUndefined();
	});

	test('counts: the items of the period of all, and the items without a start date', async () => {
		const { state } = await mountTimeline();
		expect(state()['showingCount']).toBe('5 of 8 Items');
		expect(state()['withoutStart']).toBe(2);
	});

	test('more items than the limit are counted', async () => {
		await hydrate(Array.from({ length: 501 }, (_, index) => plan(index + 1, `P${index}`, { start: '2027-01-01' })));
		const { state } = await mountTimeline();
		expect(state()['rows']).toHaveLength(500);
		expect([state()['itemCount'], state()['limit']]).toEqual([501, 500]);
	});
});

describe('options', () => {
	test('previous, next and today move by one period', async () => {
		const { state, options } = await mountTimeline();
		state()['shift'](1);
		await settle();
		expect(options.value).toEqual({ ...OPTIONS, viewStart: formatISO(new Date(2027, 11, 1)) });
		expect(titles(state())).toEqual(['Long']);
		state()['shift'](-1);
		await settle();
		state()['shift'](-1);
		await settle();
		expect(options.value!['viewStart']).toBe(formatISO(new Date(2025, 11, 1)));
		state()['showToday']();
		await settle();
		expect(options.value!['viewStart']).toBeUndefined();
		expect(state()['period'].start).toEqual(new Date(2026, 11, 1));
	});

	test('another scale stays at today while it is shown, else at the start of the period', async () => {
		const { state, options } = await mountTimeline();
		state()['scale'] = 'day';
		await settle();
		expect(options.value).toMatchObject({ scale: 'day' });
		expect(state()['period'].start).toEqual(new Date(2026, 11, 24));
		state()['shift'](1);
		await settle();
		state()['scale'] = 'quarter';
		await settle();
		expect(options.value).toMatchObject({ scale: 'quarter', viewStart: formatISO(new Date(2027, 0, 1)) });
	});

	test('view and fields are saved; saved values that make no sense are the defaults', async () => {
		const { state, options } = await mountTimeline({
			layoutOptions: { ...OPTIONS, scale: 'year', view: 'x', viewStart: 'nope', template: 3 },
		});
		expect([state()['scale'], state()['view'], state()['template']]).toEqual(['month', 'chart', undefined]);
		expect(state()['period'].start).toEqual(new Date(2026, 11, 1));
		state()['view'] = 'table';
		await flushPromises();
		state()['endDateField'] = undefined;
		await flushPromises();
		expect(options.value).toMatchObject({ view: 'table', endDateField: undefined });
	});

	test('periods: 14 days, 12 weeks, 12 months, 8 quarters', () => {
		const range = (scale: Parameters<typeof getPeriod>[0]) => {
			const { start, end } = getPeriod(scale, undefined, NOW);
			return [start, end];
		};

		expect(range('day')).toEqual([new Date(2026, 11, 24), new Date(2027, 0, 7)]);
		expect(range('week')[1]!.getTime() - range('week')[0]!.getTime()).toBeGreaterThan(83 * 864e5);
		expect(range('month')).toEqual([new Date(2026, 11, 1), new Date(2027, 11, 1)]);
		expect(range('quarter')).toEqual([new Date(2026, 9, 1), new Date(2028, 9, 1)]);
		expect(shiftPeriod('day', getPeriod('day', undefined, NOW), -1)).toEqual(new Date(2026, 11, 10));
		expect(getTicks('quarter', getPeriod('quarter', undefined, NOW)).map(({ label }) => label)[1]).toBe('Q1 2027');
	});
});

describe('page actions', () => {
	test('a click opens the item, and selects it in select mode or while something is selected', async () => {
		const { state, selection, props, router } = await mountTimeline();
		const item = state()['rows'][0].item;
		state()['onClick']({ item, event: new MouseEvent('mousedown') });
		await flushPromises();
		expect(router.currentRoute.value.path).toBe('/content/bo_content/2');

		props.value = { selectMode: true };
		await flushPromises();
		state()['onClick']({ item, event: new MouseEvent('mousedown') });
		expect(selection.value).toEqual([2]);
		await flushPromises();
		state()['onClick']({ item, event: new MouseEvent('mousedown') });
		expect(selection.value).toEqual([]);
	});

	test('download saves the items of the period', async () => {
		const { state } = await mountTimeline();
		state()['download']();
		expect(saveAsCSV).toHaveBeenCalledWith('bo_content', expect.arrayContaining(['title']), expect.any(Array));
		expect(vi.mocked(saveAsCSV).mock.lastCall![2]).toHaveLength(5);
	});

	test('reset asks the page first, then loads', async () => {
		const resetPreset = vi.fn();
		const { state } = await mountTimeline({ resetPreset });
		await state()['resetPresetAndRefresh']();
		expect(resetPreset).toHaveBeenCalled();
	});

	test('the fixture rows cover an item outside the period', () =>
		expect(ROWS.map((row) => row['title'])).toContain('Past'));
});
