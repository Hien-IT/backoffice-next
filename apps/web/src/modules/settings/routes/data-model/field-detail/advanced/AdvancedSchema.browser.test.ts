// Spec 041 (T054; FR-002, SC-008, recipe Q-59 questions 1 and 2): the Schema tab of an existing field in chromium on
// the field detail tab background: a locked Type with its reason (text in the reading order, not a tooltip), the open
// Type list (original type first), axe light and dark after the animations.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { i18n } from '../../../../../../lang/index.ts';
import '../../../../../../styles/index.css';
import { animationsDone } from '../../../../../../test-utils/ui-invariants.ts';
import { useFieldDetailStore } from '../store/index.ts';
import AdvancedSchema from './AdvancedSchema.vue';

const env = vi.hoisted(() => ({ vendor: { value: 'postgres' as string | null } }));
vi.mock('../../../../../../composables/use-environment-sync.ts', () => ({
	useEnvironmentSync: () => ({ vendor: env.vendor }),
}));

enableAutoUnmount(afterEach);
beforeEach(() => {
	setActivePinia(createPinia());
	env.vendor.value = 'postgres';
});
afterEach(() => document.documentElement.classList.remove('dark'));

const t = (key: string) => i18n.global.t(key);

async function mountSchema(type: string, schema: Record<string, unknown> = {}) {
	const original = { collection: 'articles', field: 'f', type, schema, meta: { special: null } };
	useFieldDetailStore().$patch({
		collection: 'articles',
		editing: 'f',
		localType: 'standard',
		field: structuredClone(original) as never,
		originalField: structuredClone(original) as never,
	});
	// The tab content of the field detail drawer: on the page tint in light (D-167), on the drawer gray-900 in dark.
	const wrapper = mount(() => h('div', { class: 'bg-(--project-tint) p-6 dark:bg-gray-900' }, h(AdvancedSchema)), {
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
	await flushPromises();
	await animationsDone();
	return wrapper;
}

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

describe.each(['light', 'dark'])('AdvancedSchema (%s)', (theme) => {
	beforeEach(() => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
	});

	test('a locked Type: the reason is text right after it in the reading order, linked to it; axe', async () => {
		const wrapper = await mountSchema('csv');
		const trigger = wrapper.get('button[role="combobox"]').element as HTMLButtonElement;
		const reason = wrapper.get('small[id]').element as HTMLElement;

		expect(trigger.disabled).toBe(true);
		expect(reason.textContent!.trim()).toBe(t('type_change_locked_no_target'));
		expect(trigger.getAttribute('aria-describedby')).toBe(reason.id);
		// Shown without focus or hover, after the control in the document order.
		expect(reason.getBoundingClientRect().height).toBeGreaterThan(0);
		expect(getComputedStyle(reason).visibility).toBe('visible');
		expect(trigger.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(await seriousViolations(wrapper.element)).toEqual([]);
	});

	test('an open Type list: the original type first, then its targets; axe on the list', async () => {
		const wrapper = await mountSchema('integer');
		await userEvent.click(wrapper.get('button[role="combobox"]').element);
		await flushPromises();
		await animationsDone();

		const listbox = document.querySelector<HTMLElement>('[role="listbox"]')!;
		// The text of an option without the ligature of the check icon of the chosen one.
		const options = [...listbox.querySelectorAll('[role="option"]')].map((o) =>
			o.textContent!.replace('check', '').trim(),
		);
		expect(options).toEqual(['integer', 'string', 'text', 'bigInteger', 'float', 'decimal'].map((k) => t(k)));
		expect(await seriousViolations(listbox)).toEqual([]);
		expect(await seriousViolations(wrapper.element)).toEqual([]);
	});
});
