// D-243: the page header on phones. With a search field or more than two controls it has two lines: the title with the
// detail toggle, then the actions over the width of the content; a title with few actions stays on one line. From 768px
// up the header is one line. Also what base.css does by width: text fields are 16px on phones only.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import BoButton from '../components/BoButton.vue';
import SearchInput from '../components/SearchInput.vue';
import '../styles/index.css';
import { mountLayout } from '../test-utils/layout.ts';
import AppHeader from './AppHeader.vue';
import PageHeader from './PageHeader.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('backoffice-sidebar-collapsed', 'true');
});
afterEach(async () => {
	document.documentElement.classList.remove('dark');
	await page.viewport(1280, 800);
});

const Search = defineComponent(() => {
	const value = ref<string | null>(null);
	return () =>
		h(SearchInput, { modelValue: value.value, 'onUpdate:modelValue': (v: string | null) => (value.value = v) });
});

/** The sticky header row of the shell (☰) with the header of a page, as PrivateView puts them. */
const mountHeader = (props: Record<string, unknown>, actions: string[], search = false) =>
	mountLayout(
		defineComponent(
			() => () =>
				h(AppHeader, null, {
					default: () =>
						h(PageHeader, props, {
							actions: () => [
								search ? h(Search) : null,
								...actions.map((label) => h(BoButton, { icon: 'add', variant: 'secondary', 'aria-label': label })),
							],
							sidebar: () => h('p', 'Details'),
						}),
				}),
		),
	);

const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
const button = (label: string) => box(`button[aria-label="${label}"]`);
const pageWidth = () => document.documentElement.scrollWidth;

const LONG = 'Khảo sát nhu cầu khách hàng khu vực miền Trung quý bốn';

const middle = (rect: DOMRect) => rect.top + rect.height / 2;
const sameLine = (a: DOMRect, b: DOMRect) => Math.abs(middle(a) - middle(b)) < 3;
const DETAILS = 'Open sidebar';

test.each([360, 390])(
	'%i px: more than two controls: title and details, then the actions over the width',
	async (width) => {
		await page.viewport(width, 800);
		await mountHeader({ title: LONG, back: '/' }, ['Delete', 'Archive', 'Save']);

		expect(sameLine(button(DETAILS), box('h1'))).toBe(true);
		expect(button(DETAILS).right).toBeGreaterThan(width - 16);
		expect(button('Delete').top).toBeGreaterThanOrEqual(box('h1').bottom);
		// The content starts and ends 16px from the edges; the last button takes the free width and shows its name.
		expect(button('Delete')).toMatchObject({ left: 16, width: 40 });
		expect(button('Save').right).toBe(width - 16);
		expect(button('Save').width).toBeGreaterThan(200);
		expect(getComputedStyle(document.querySelector('button[aria-label="Save"]')!, '::after').content).toBe('"Save"');
		expect(pageWidth()).toBe(width);
	},
);

test('360 px: up to two controls stay on the line of the title, which truncates', async () => {
	await page.viewport(360, 800);
	await mountHeader({ title: LONG, icon: 'bolt' }, ['Create']);

	expect(sameLine(button('Create'), box('h1'))).toBe(true);
	expect(button('Create').width).toBe(40);
	expect(sameLine(button(DETAILS), box('h1'))).toBe(true);
	expect(box('header').height).toBeLessThan(70);
	expect(pageWidth()).toBe(360);
});

test('360 px: the search field is open and takes what is left of its line, the buttons stay on the screen', async () => {
	await page.viewport(360, 800);
	await mountHeader({ title: 'Articles', icon: 'box' }, ['Delete', 'Create'], true);

	await vi.waitFor(() => expect(box('.search-input').width).toBeGreaterThan(200));
	expect(box('.search-input').left).toBe(16);

	await userEvent.click(document.querySelector<HTMLElement>('.search-input input')!);
	await userEvent.keyboard('khách hàng');

	expect(box('.search-input input').width).toBeGreaterThan(80);
	expect(button('Create')).toMatchObject({ right: 344, width: 40 });
	expect(sameLine(button('Create'), box('.search-input'))).toBe(true);
	expect(pageWidth()).toBe(360);
});

test.each([768, 1280])('%i px: one line', async (width) => {
	await page.viewport(width, 800);
	await mountHeader({ title: 'Articles', back: '/' }, ['Delete', 'Archive', 'Save']);

	expect(button('Delete').top).toBeLessThan(box('h1').bottom);
	expect(pageWidth()).toBe(width);
});

test('D-276: a header with a search field is as high as one without it', async () => {
	const { wrapper } = await mountHeader({ title: LONG }, ['Create'], true);
	const search = { header: box('header').height, field: box('.search-input') };
	expect(search.field).toMatchObject({ height: button('Create').height, width: 80 });
	wrapper.unmount();

	await mountHeader({ title: LONG }, ['Create']);
	expect(box('header').height).toBe(search.header);
});

test('text fields are 16px on phones only (Safari on iOS zooms in on a smaller one)', async () => {
	await mountHeader({ title: 'Articles' }, [], true);
	const size = () => getComputedStyle(document.querySelector('.search-input input')!).fontSize;

	await page.viewport(390, 800);
	expect(size()).toBe('16px');
	await page.viewport(1280, 800);
	expect(size()).toBe('14px');
});

test.each(['light', 'dark'])('axe at 360 px (%s)', async (theme) => {
	document.documentElement.classList.toggle('dark', theme === 'dark');
	await page.viewport(360, 800);
	await mountHeader({ title: LONG, back: '/' }, ['Delete', 'Archive', 'Save'], true);

	const { violations } = await axe.run(document.body, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});
