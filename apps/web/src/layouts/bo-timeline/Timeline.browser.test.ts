// Spec 043 (T046, T053): the Timeline layout in chromium with ApexCharts: bars line up with their rows, clicks, the
// table for the keyboard, live regions, select mode, notices, 768 px, axe.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import '../../styles/index.css';
import { assertOnlyKnownRequests, calls, mockFixtureApi } from '../../test-utils/fetch.ts';
import type { Row } from '../../test-utils/fixtures.ts';
import { animationsDone } from '../../test-utils/ui-invariants.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { NOW, OPTIONS, plan, timelineSnapshot } from './fixtures.ts';
import timeline from './index.ts';

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;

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
}

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'], now: NOW });
	await page.viewport(1280, 800);
	await hydrate();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	vi.useRealTimers();
	document.documentElement.classList.remove('dark');
});

async function mountTimeline(props: Record<string, unknown> = {}, ready = '.timeline-title, tbody tr[tabindex]') {
	const options = ref<Record<string, any> | null>({ ...OPTIONS, colorField: 'tint' });
	const selection = ref<(string | number)[]>([]);
	const Wrapper = createLayoutWrapper(timeline);
	if ('layoutOptions' in props) options.value = props['layoutOptions'] as any;

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection: 'bo_content',
					...props,
					layoutOptions: options.value,
					selection: selection.value,
					'onUpdate:layoutOptions': (value: any) => (options.value = value),
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{
					default: ({ layoutState }: { layoutState: Record<string, any> }) =>
						h('main', { class: 'flex h-150 flex-col p-6 bg-white dark:bg-gray-900' }, [
							h('header', [h(timeline.slots.actions as any, layoutState)]),
							h('div', { class: 'min-h-0 flex-1' }, [
								h(timeline.component as any, layoutState, {
									'no-items': () => h('p', 'NO ITEMS'),
									'no-results': () => h('p', 'NO RESULTS'),
								}),
							]),
						]),
				},
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	const wrapper = mount(Harness, { global: { plugins: [router, i18n] }, attachTo: document.body });
	await vi.waitFor(() => expect(document.querySelector(ready)).not.toBeNull(), { timeout: 5000 });
	return { wrapper, router, options, selection };
}

const layout = () => document.querySelector<HTMLElement>('[data-layout="bo-timeline"]')!;
const titles = () => [...document.querySelectorAll<HTMLElement>('.timeline-title')];
const bars = () => [...document.querySelectorAll<SVGElement>('.apexcharts-rangebar-area')];
const marks = () => [...document.querySelectorAll<SVGElement>('.apexcharts-point-annotation-marker')];
const middle = (element: Element) => {
	const { top, height } = element.getBoundingClientRect();
	return top + height / 2;
};
const button = (name: string) =>
	[...layout().querySelectorAll<HTMLElement>('button')].find(
		(element) => (element.getAttribute('aria-label') ?? element.textContent!.trim()) === name,
	)!;

const chartDrawn = (count = 5) => vi.waitFor(() => expect(bars()).toHaveLength(count), { timeout: 5000 });

async function expectNoViolations() {
	await animationsDone();
	const { violations } = await axe.run(document.querySelector('main')!);
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' ')}`)).toEqual([]);
}

test('bars and milestones line up with their rows and with the axis; the chart is hidden from screen readers', async () => {
	await mountTimeline();
	await chartDrawn();
	expect(titles().map((title) => title.textContent!.trim())).toEqual([
		'Long',
		'Plan',
		'One day',
		'Signing',
		'Reversed',
	]);

	for (const index of [0, 1, 2]) expect(Math.abs(middle(bars()[index]!) - middle(titles()[index]!))).toBeLessThan(2);
	expect(marks()).toHaveLength(2);
	marks().forEach((mark, index) => expect(Math.abs(middle(mark) - middle(titles()[index + 3]!))).toBeLessThan(2));

	// The bar of Long covers the period; both ends are marked as going on. One day is still wide enough to see.
	const plot = document.querySelector('.timeline-bars')!.getBoundingClientRect();
	const long = bars()[0]!.getBoundingClientRect();
	expect(Math.abs(long.left - plot.left)).toBeLessThan(3);
	expect(Math.abs(long.right - plot.right)).toBeLessThan(3);
	expect(document.querySelectorAll('.timeline-before')).toHaveLength(1);
	expect(document.querySelectorAll('.timeline-after')).toHaveLength(1);
	expect(bars()[2]!.getBoundingClientRect().width).toBeGreaterThan(1);

	// Plan starts on December 10, 9 days into a period of 365.
	expect(bars()[1]!.getBoundingClientRect().left - plot.left).toBeCloseTo((plot.width * 9) / 365, -1);

	expect(document.querySelector('.timeline-bars')!.closest('[aria-hidden="true"]')).not.toBeNull();
	expect(
		document.querySelector('.timeline-chart [aria-hidden="true"]')!.querySelector('a, button, [tabindex]'),
	).toBeNull();
	expect(document.querySelector('.timeline-today')!.textContent!.trim()).toBe('Today');
});

test('a click on a bar, a milestone or a title opens the item', async () => {
	const { router } = await mountTimeline();
	await chartDrawn();
	await userEvent.click(bars()[1]!);
	await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/1'));
	await userEvent.click(marks()[0]!);
	await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/3'));
	await userEvent.click(titles()[2]!);
	await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/8'));
});

test('Tab goes through the toolbar, then the chart; the table opens with the keyboard, Enter and Space open an item', async () => {
	const { router, options } = await mountTimeline();
	await chartDrawn();
	button('Previous').focus();
	const order: string[] = [];

	for (let i = 0; i < 6; i++) {
		const element = document.activeElement!;
		order.push(element.getAttribute('aria-label') ?? element.textContent!.trim());
		await userEvent.keyboard('{Tab}');
	}

	expect(order).toEqual(['Previous', 'Next', 'Today', 'Month', 'Chart', 'Chart']);
	button('Table').focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(document.querySelectorAll('tbody tr[tabindex]')).toHaveLength(5));
	expect(options.value!['view']).toBe('table');
	expect([...document.querySelectorAll('thead th')].map((th) => th.textContent!.trim()).filter(Boolean)).toEqual([
		'Title',
		'Date Start',
		'Date End',
		'Tint',
	]);

	const rows = document.querySelectorAll<HTMLElement>('tbody tr[tabindex]');
	rows[1]!.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/1'));
	rows[3]!.focus();
	await userEvent.keyboard(' ');
	await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/3'));
});

test('another period: announced, busy while it loads; an empty one says so and keeps the axis', async () => {
	await hydrate([plan(1, 'Only', { start: '2026-12-10', end: '2026-12-20' })]);
	await mountTimeline();
	await chartDrawn(1);
	const period = layout().querySelector('[aria-live="polite"]')!;
	expect(period.textContent!.trim()).toBe('Dec 1, 2026 – Nov 30, 2027');

	// `loading` of useItems is only set for a slow answer.
	const answer = globalThis.fetch;
	vi.stubGlobal('fetch', async (...args: Parameters<typeof answer>) => {
		await new Promise((resolve) => setTimeout(resolve, 900));
		return answer(...args);
	});
	await userEvent.click(button('Next'));
	await vi.waitFor(() => expect(layout().getAttribute('aria-busy')).toBe('true'), { timeout: 3000 });
	expect(period.textContent!.trim()).toBe('Dec 1, 2027 – Nov 30, 2028');
	await vi.waitFor(() => expect(layout().textContent).toContain('No items in this period.'), { timeout: 4000 });
	expect(layout().getAttribute('aria-busy')).toBeNull();
	expect(document.querySelectorAll('.timeline-axis span')).toHaveLength(12);
	expect(bars()).toHaveLength(0);

	vi.stubGlobal('fetch', answer);
	await userEvent.click(button('Today'));
	await chartDrawn(1);
});

test('no items at all, and no match of a filter, use the texts of the page', async () => {
	const filter = { title: { _eq: 'none' } };
	const { wrapper } = await mountTimeline({ filter, filterUser: filter }, '.timeline-axis');
	await vi.waitFor(() => expect(layout().textContent).toContain('NO RESULTS'));
	wrapper.unmount();
	await hydrate([]);
	await mountTimeline({}, '.timeline-axis');
	await vi.waitFor(() => expect(layout().textContent).toContain('NO ITEMS'));
});

test('the items without a start date are told next to the count', async () => {
	await mountTimeline();
	await vi.waitFor(() =>
		expect(document.querySelector('header [role="status"]')!.textContent!.trim()).toBe(
			'5 of 8 Items · 2 items have no start date and are not shown',
		),
	);
});

test('over 500 items: the notice says how to see the rest; the rows scroll under the axis', async () => {
	await hydrate(
		Array.from({ length: 501 }, (_, i) => plan(i + 1, `P${i}`, { start: '2027-01-01', end: '2027-02-01' })),
	);
	await mountTimeline();
	await vi.waitFor(() => expect(layout().textContent).toContain('Choose a shorter time scale'));
	await chartDrawn(500);

	const area = document.querySelector<HTMLElement>('.timeline-chart')!;
	expect(area.scrollHeight).toBeGreaterThan(area.clientHeight);
	area.scrollTop = 4000;
	await vi.waitFor(() => {
		const axis = document.querySelector('.timeline-axis')!.getBoundingClientRect();
		expect(Math.abs(axis.top - area.getBoundingClientRect().top)).toBeLessThan(3);
	});
	expect(Math.abs(middle(bars()[499]!) - middle(titles()[499]!))).toBeLessThan(2);
});

test('select mode: a click selects, with a border and a checkbox; one at a time shows radios; the table has checkboxes', async () => {
	const { selection, router } = await mountTimeline({ selectMode: true, showSelect: 'multiple' });
	await chartDrawn();
	const icons = () =>
		titles().map((title) => title.querySelector('[data-icon], .bo-icon, i, span')!.textContent!.trim());
	expect(new Set(icons())).toEqual(new Set(['check_box_outline_blank']));

	await userEvent.click(bars()[1]!);
	await vi.waitFor(() => expect(selection.value).toEqual([1]));
	expect(icons()[1]).toBe('check_box');
	await vi.waitFor(() => expect(bars()[1]!.getAttribute('stroke')).toContain('brand-300'));
	await userEvent.click(marks()[0]!);
	await vi.waitFor(() => expect(selection.value).toEqual([1, 3]));
	expect(router.currentRoute.value.path).toBe('/');

	await userEvent.click(button('Table'));
	await vi.waitFor(() => expect(document.querySelectorAll('tbody [role="checkbox"]')).toHaveLength(5));
	expect(document.querySelectorAll('tbody [aria-checked="true"]')).toHaveLength(2);
});

test('missing fields: which field is needed', async () => {
	await mountTimeline({ layoutOptions: null }, '[data-layout="bo-timeline"] h2');
	expect(layout().textContent).toContain('Choose the start date field');
	document.body.replaceChildren();
	await mountTimeline({ collection: 'bo_tree', layoutOptions: null }, '[data-layout="bo-timeline"] h2');
	expect(layout().textContent).toContain('needs a date, datetime or timestamp field');
});

test('768 px: nothing scrolls sideways', async () => {
	await page.viewport(768, 800);
	await mountTimeline();
	await chartDrawn();
	expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(768);
	expect(layout().scrollWidth).toBeLessThanOrEqual(layout().clientWidth);
});

test.each(['light', 'dark'])('axe: chart, table and select mode, %s', async (theme) => {
	document.documentElement.classList.toggle('dark', theme === 'dark');
	const { wrapper } = await mountTimeline();
	await chartDrawn();
	await expectNoViolations();
	await userEvent.click(button('Table'));
	await vi.waitFor(() => expect(document.querySelector('tbody tr[tabindex]')).not.toBeNull());
	await expectNoViolations();
	wrapper.unmount();

	await mountTimeline({ selectMode: true, showSelect: 'one' });
	await userEvent.click(titles()[1]!);
	await expectNoViolations();
});
