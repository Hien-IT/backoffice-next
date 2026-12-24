// D-243: the page header on phones. Actions that do not fit after the title are on a second line at the end side, a
// title with few actions stays on one line, an open search field leaves the buttons on the screen, and from 768px up
// the header is one line. Also what base.css does by width: text fields are 16px on phones only.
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
beforeEach(() => localStorage.clear());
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

test.each([360, 390])('%i px: many actions go to a second line at the end side', async (width) => {
	await page.viewport(width, 800);
	await mountHeader({ title: LONG, back: '/' }, ['Delete', 'Archive', 'Save']);

	expect(button('Delete').top).toBeGreaterThanOrEqual(box('h1').bottom);
	expect(button('Save').right).toBeGreaterThan(width - 80);
	expect(box('h1').width).toBeGreaterThan(width / 2);
	expect(pageWidth()).toBe(width);
});

test('360 px: a short title with one action stays on one line', async () => {
	await page.viewport(360, 800);
	await mountHeader({ title: 'Flows', icon: 'bolt' }, ['Create']);

	const middle = (rect: DOMRect) => rect.top + rect.height / 2;
	expect(Math.abs(middle(button('Create')) - middle(box('h1')))).toBeLessThan(2);
	expect(box('header').height).toBeLessThan(70);
});

test('360 px: the open search field takes what is left of its line, the buttons stay on the screen', async () => {
	await page.viewport(360, 800);
	await mountHeader({ title: 'Articles', icon: 'box' }, ['Delete', 'Create'], true);

	await userEvent.click(document.querySelector<HTMLElement>('.search-input button')!);
	await userEvent.keyboard('khách hàng');

	await vi.waitFor(() => expect(box('.search-input').width).toBeGreaterThanOrEqual(160));
	expect(box('.search-input input').width).toBeGreaterThan(80);
	expect(button('Create').right).toBeLessThanOrEqual(360);
	expect(button('Create').top).toBeLessThan(box('.search-input').bottom);
	expect(pageWidth()).toBe(360);
});

test.each([768, 1280])('%i px: one line', async (width) => {
	await page.viewport(width, 800);
	await mountHeader({ title: 'Articles', back: '/' }, ['Delete', 'Archive', 'Save']);

	expect(button('Delete').top).toBeLessThan(box('h1').bottom);
	expect(pageWidth()).toBe(width);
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
