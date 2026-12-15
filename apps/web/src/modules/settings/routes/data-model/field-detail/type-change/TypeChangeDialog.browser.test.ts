// Spec 041 (T031, T041, T048; FR-019..FR-022, FR-026, recipe Q-59 question 3): the confirm dialog in chromium: its
// parts per pair, the loss sentences, the dropped indexes, the keyboard (Cancel focused, Tab kept inside, Esc back to
// the save button, Enter on the danger button), no count of rows, axe light and dark after the animations.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, describe, expect, test } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { i18n } from '../../../../../../lang/index.ts';
import '../../../../../../styles/index.css';
import { animationsDone } from '../../../../../../test-utils/ui-invariants.ts';
import type { PendingTypeChange } from './payload.ts';
import type { TypeChangeLoss } from './pairs.ts';
import TypeChangeDialog from './TypeChangeDialog.vue';

enableAutoUnmount(afterEach);
afterEach(() => document.documentElement.classList.remove('dark'));

const t = (key: string, values?: Record<string, unknown>) => i18n.global.t(key, values ?? {});

const GROUP_1: PendingTypeChange = {
	from: 'integer',
	to: 'bigInteger',
	lengthFrom: null,
	lengthTo: null,
	group: 1,
	loss: null,
	defaultDropped: undefined,
	metaDropped: [],
	indexesDropped: [],
};

const GROUP_2: PendingTypeChange = {
	...GROUP_1,
	from: 'string',
	to: 'integer',
	lengthFrom: 255,
	group: 2,
	defaultDropped: 'none',
	metaDropped: ['interface', 'display'],
};

/** A save button that opens the dialog, as in the drawer. */
function mountDialog(pending: PendingTypeChange) {
	const confirmed = ref(0);
	const Host = defineComponent(() => {
		const open = ref(false);
		return () => [
			h('button', { type: 'button', id: 'save', onClick: () => (open.value = true) }, 'Save'),
			h(TypeChangeDialog, {
				open: open.value,
				'onUpdate:open': (value: boolean) => (open.value = value),
				field: 'code',
				pending,
				onConfirm: () => confirmed.value++,
			}),
		];
	});
	const wrapper = mount(Host, { global: { plugins: [i18n] }, attachTo: document.body });
	return { wrapper, confirmed };
}

async function open(pending: PendingTypeChange) {
	const mounted = mountDialog(pending);
	await userEvent.click(document.getElementById('save')!);
	await flushPromises();
	await animationsDone();
	return mounted;
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const button = (text: string) => [...dialog()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

describe('TypeChangeDialog', () => {
	test('group 1: title with the field, "old to new" read with "to", the structure sentence, nothing dropped', async () => {
		await open(GROUP_1);

		expect(dialog()!.querySelector('h2')!.textContent).toBe(t('type_change_title', { field: 'code' }));
		const description = document.getElementById(dialog()!.getAttribute('aria-describedby')!)!;
		expect(description.textContent).toContain(t('integer'));
		expect(description.textContent).toContain(t('bigInteger'));
		expect(description.querySelector('.sr-only')!.textContent).toBe(t('type_change_to'));
		expect(description.querySelector('[data-icon="arrow_forward"]')!.getAttribute('aria-hidden')).toBe('true');
		expect(description.textContent).toContain(t('type_change_structure'));
		expect(dialog()!.textContent).not.toContain(t('type_change_group2'));
		expect(dialog()!.querySelector('[data-testid="type-change-loss"]')).toBeNull();
		expect(dialog()!.querySelector('[data-testid="type-change-dropped"]')).toBeNull();
		// FR-022: no count of rows.
		expect(dialog()!.textContent).not.toMatch(/\d+ (rows?|items?|dòng)/i);
	});

	test('group 2: the refusal sentence, the dropped default, interface and display; no loss block', async () => {
		await open(GROUP_2);

		expect(dialog()!.textContent).toContain(t('type_change_group2'));
		const dropped = dialog()!.querySelector('[data-testid="type-change-dropped"]')!;
		expect(dropped.textContent).toContain(t('type_change_default_dropped', { value: 'none' }));
		expect(dropped.textContent).toContain(t('type_change_interface_dropped'));
		expect(dropped.textContent).toContain(t('type_change_display_dropped'));
		expect(dialog()!.querySelector('[data-testid="type-change-loss"]')).toBeNull();
	});

	test('a group 3 pair from text can be refused too (wave 2 decision): the refusal sentence shows', async () => {
		await open({ ...GROUP_1, from: 'text', to: 'string', lengthTo: 255, group: 3, loss: 'truncate' });
		expect(dialog()!.textContent).toContain(t('type_change_group2'));
	});

	test.each<TypeChangeLoss>([
		'round',
		'round_scale',
		'precision',
		'truncate',
		'time_part',
		'time_part_timezone',
		'date_part',
		'date_part_timezone',
		'timezone',
	])('loss %s: its one sentence in a warning block (T041)', async (loss) => {
		await open({ ...GROUP_1, from: 'decimal', to: 'integer', group: 3, loss });
		const block = dialog()!.querySelector('[data-testid="type-change-loss"]')!;
		// The icon ligature ("warning") comes first in the text.
		expect(block.textContent!.endsWith(t(`type_change_loss_${loss}`))).toBe(true);
	});

	test('length only: its own title, both lengths and button; a shorter length warns (T041)', async () => {
		await open({
			...GROUP_1,
			from: 'string',
			to: 'string',
			lengthFrom: 255,
			lengthTo: 100,
			group: null,
			loss: 'truncate',
		});

		expect(dialog()!.querySelector('h2')!.textContent).toBe(t('type_change_length_title', { field: 'code' }));
		const line = dialog()!.querySelector('[data-testid="type-change-line"]')!;
		expect(line.textContent).toContain(t('type_change_length_value', { length: 255 }));
		expect(line.textContent).toContain(t('type_change_length_value', { length: 100 }));
		expect(button(t('type_change_length_confirm'))).toBeTruthy();
		expect(dialog()!.querySelector('[data-testid="type-change-loss"]')!.textContent).toContain(
			t('type_change_loss_truncate'),
		);
	});

	test('the indexes deleted for good, each name whole and wrapped, at 375 px too (T048)', async () => {
		await page.viewport(375, 800);
		const long = `articles_${'very_long_field_name_'.repeat(3)}title_index`;
		await open({ ...GROUP_2, to: 'json', indexesDropped: [long, 'articles_code_trgm'] });

		const dropped = dialog()!.querySelector('[data-testid="type-change-dropped"]')!;
		expect(dropped.textContent).toContain(t('type_change_indexes_dropped'));
		const names = [...dropped.querySelectorAll('li code')];
		expect(names.map((n) => n.textContent)).toEqual([long, 'articles_code_trgm']);
		expect(names[0]!.getBoundingClientRect().right).toBeLessThanOrEqual(dialog()!.getBoundingClientRect().right);
		expect(dialog()!.getBoundingClientRect().right).toBeLessThanOrEqual(375);
		expect(dialog()!.scrollWidth).toBeLessThanOrEqual(dialog()!.clientWidth);
	});

	test('keyboard: Cancel focused on open, Tab stays inside, Esc closes the dialog only and focuses the save button', async () => {
		await open(GROUP_2);
		expect(document.activeElement).toBe(button(t('cancel')));

		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(button(t('type_change_confirm')));
		await userEvent.keyboard('{Tab}');
		expect(dialog()!.contains(document.activeElement)).toBe(true);

		await userEvent.keyboard('{Escape}');
		await flushPromises();
		await animationsDone();
		expect(dialog()).toBeNull();
		expect(document.activeElement).toBe(document.getElementById('save'));
	});

	test('Enter on the danger button confirms; Cancel does not', async () => {
		const { confirmed } = await open(GROUP_1);
		button(t('type_change_confirm')).focus();
		await userEvent.keyboard('{Enter}');
		await flushPromises();
		expect(confirmed.value).toBe(1);

		await userEvent.click(button(t('cancel')));
		await flushPromises();
		expect(confirmed.value).toBe(1);
	});

	test.each(['light', 'dark'])('axe (%s), every block shown', async (theme) => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
		await open({ ...GROUP_2, group: 3, loss: 'round_scale', indexesDropped: ['articles_code_trgm'] });
		expect(await seriousViolations(dialog()!)).toEqual([]);
	});
});
