// Backoffice (spec 032 "Bổ sung 2026-12-25", recipe Q-65, FR-035): the collection list of the export page in chromium:
// no serious axe violation light and dark, the keyboard reaches and ticks a collection, a long key does not widen it.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { i18n } from '../../../../../lang/index.ts';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { useRelationsStore } from '../../../../../stores/relations.ts';
import '../../../../../styles/index.css';
import { animationsDone } from '../../../../../test-utils/ui-invariants.ts';
import SyncCollectionPicker from './SyncCollectionPicker.vue';

enableAutoUnmount(afterEach);
afterEach(() => document.documentElement.classList.remove('dark'));

const LONG = `collection_${'x'.repeat(60)}`;

beforeEach(() => {
	setActivePinia(createPinia());
	const store = useCollectionsStore();
	store.collections = [
		['shop', null, null],
		['orders', 'shop', {}],
		['customers', null, {}],
		[LONG, null, {}],
		['directus_users', null, {}],
	].map(([collection, group, schema]) =>
		store.prepareCollectionForApp({ collection, meta: { collection, group, icon: 'box' }, schema } as never),
	);
	useFieldsStore().fields = [
		{ collection: 'directus_users', field: 'nickname', type: 'string', meta: {}, schema: null } as never,
	];
	useRelationsStore().relations = [
		{ collection: 'orders', field: 'customer', related_collection: 'customers', meta: null, schema: null } as never,
	];
});

async function violations(root: Element) {
	const result = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test('no serious axe violation light and dark; Tab reaches a collection and Space ticks it; a long key wraps', async () => {
	const chosen = ref<string[] | null>(['orders']);

	const wrapper = mount(
		defineComponent({
			setup: () => () =>
				h('main', { style: 'width: 20rem' }, [
					h(SyncCollectionPicker, {
						modelValue: chosen.value,
						'onUpdate:modelValue': (value: string[] | null) => (chosen.value = value),
					}),
				]),
		}),
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);
	await flushPromises();

	// The ticked collection uses one that is not ticked: the notice and its button are part of the check.
	expect(wrapper.get('[data-testid="sync-related"]').text()).toContain('customers');
	expect(await violations(wrapper.element)).toEqual([]);
	document.documentElement.classList.add('dark');
	// BoButton colors have a transition: axe must read the final ones.
	await animationsDone();
	expect(await violations(wrapper.element)).toEqual([]);

	// 20rem wide (a phone): the 60-character key wraps inside the list.
	const list = wrapper.get('ul').element;
	expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);

	(wrapper.get('input[type="search"]').element as HTMLElement).focus();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement?.textContent?.trim()).toBe('Deselect All');
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement?.getAttribute('role')).toBe('checkbox');
	await userEvent.keyboard(' ');
	await flushPromises();
	// The first collection of the list (the Data Model orders by name without a saved sort).
	expect(chosen.value).toEqual([LONG, 'orders']);
	expect(wrapper.get('[data-testid="sync-picked"]').text()).toBe('2 of 5 chosen');
});
