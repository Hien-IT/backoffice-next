// Dark popover surface (component-specs Dropdown menu, owner 2026-12-11): an open select over a dark form card can be
// told from the card, and its items keep AA contrast (axe, serious and critical). Light disabled field (component-specs
// Field, owner 2026-12-11): it shows on a white card or popup.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { i18n } from '../lang/index.ts';
import '../styles/index.css';
import BoSelect from './BoSelect.vue';

enableAutoUnmount(afterEach);
afterEach(() => document.documentElement.classList.remove('dark'));

// Paints the colors on top of each other (alpha included) and returns the resulting opaque RGB.
function paint(...colors: string[]): [number, number, number] {
	const context = document.createElement('canvas').getContext('2d')!;
	for (const color of colors) {
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);
	}
	const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
	return [r!, g!, b!];
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
	const luminance = (rgb: [number, number, number]) => {
		const [r, g, b] = rgb.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
	};
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high! + 0.05) / (low! + 0.05);
}

test('dark: the open select stands out from the form card and its items pass axe', async () => {
	document.documentElement.classList.add('dark');
	mount(
		{
			render: () =>
				h('div', { class: 'card rounded-2xl p-6 dark:bg-white/[0.03]' }, [
					h(BoSelect, {
						modelValue: 'published',
						items: [
							{ text: 'Published', value: 'published' },
							{ text: 'Draft', value: 'draft' },
							{ text: 'Archived', value: 'archived' },
						],
						label: 'Status',
					}),
				]),
		},
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	await userEvent.click(document.querySelector<HTMLElement>('[role="combobox"]')!);
	const listbox = await vi.waitFor(() => document.querySelector<HTMLElement>('[role="listbox"]')!);
	const surface = listbox;
	// The checked item fades in; read it once the transition is over.
	await new Promise((resolve) => setTimeout(resolve, 300));

	const page = getComputedStyle(document.body).backgroundColor;
	const card = paint(page, getComputedStyle(document.querySelector('.card')!).backgroundColor);
	const style = getComputedStyle(surface);

	// The TailAdmin gray-dark surface with a gray-800 border was 1.1:1 against the card, so the menu vanished into it.
	expect(contrast(paint(style.borderTopColor), card)).toBeGreaterThanOrEqual(1.5);
	expect(contrast(paint(style.backgroundColor), card)).toBeGreaterThan(1.05);

	const results = await axe.run(surface, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
	const serious = results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)}`));
	expect(serious).toEqual([]);
});

test('light: a disabled select shows on a white card', async () => {
	mount(
		{
			render: () =>
				h('div', { class: 'bg-white p-6' }, [
					h(BoSelect, { modelValue: null, items: [{ text: 'Draft', value: 'draft' }], label: 'Status', disabled: true }),
				]),
		},
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	const trigger = getComputedStyle(document.querySelector<HTMLElement>('[role="combobox"]')!);
	const white = paint('#ffffff');
	// TailAdmin gray-50 / gray-100 were 1.04 and 1.10 against white: the field vanished.
	expect(contrast(paint('#ffffff', trigger.backgroundColor), white)).toBeGreaterThan(1.05);
	expect(contrast(paint('#ffffff', trigger.borderTopColor), white)).toBeGreaterThan(1.2);
});
