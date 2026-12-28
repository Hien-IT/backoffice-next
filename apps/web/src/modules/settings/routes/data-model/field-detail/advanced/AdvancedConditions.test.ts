// DR 12 PR 28593: a condition saved without changes keeps the conditions. DR has no test for this component.
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test } from 'vitest';
import BoForm from '../../../../../../components/form/BoForm.vue';
import { i18n } from '../../../../../../lang/index.ts';
import { useFieldDetailStore } from '../store/index.ts';
import AdvancedConditions from './AdvancedConditions.vue';

enableAutoUnmount(afterEach);
beforeEach(() => setActivePinia(createPinia()));

test('a key the form dropped (equal to the initial value again) is the initial value; null clears', async () => {
	const conditions = [{ name: 'draft', rule: { status: { _eq: 'draft' } }, readonly: true }];
	const store = useFieldDetailStore();
	store.$patch({ collection: 'articles', field: { field: 'title', meta: { conditions } } as never });
	const form = mount(AdvancedConditions, { global: { plugins: [i18n], stubs: { BoForm: true } } }).getComponent(BoForm);

	form.vm.$emit('update:modelValue', { conditions: [] });
	expect(store.field.meta?.conditions).toEqual([]);

	form.vm.$emit('update:modelValue', {});
	expect(store.field.meta?.conditions).toEqual(conditions);

	form.vm.$emit('update:modelValue', { conditions: null });
	expect(store.field.meta?.conditions).toBeNull();
});
