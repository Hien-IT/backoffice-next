// DR 12 PR 28595: an edit taken back keeps the validation rule and message. DR has no test for this component.
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test } from 'vitest';
import BoForm from '../../../../../../components/form/BoForm.vue';
import { i18n } from '../../../../../../lang/index.ts';
import { useFieldDetailStore } from '../store/index.ts';
import AdvancedValidation from './AdvancedValidation.vue';

enableAutoUnmount(afterEach);
beforeEach(() => setActivePinia(createPinia()));

test('a key the form dropped (equal to the initial value again) is the initial value; null clears', async () => {
	const validation = { _and: [{ title: { _contains: 'a' } }] };
	const store = useFieldDetailStore();
	store.$patch({
		collection: 'articles',
		field: { field: 'title', meta: { validation, validation_message: 'Needs an a' } } as never,
	});
	const form = mount(AdvancedValidation, { global: { plugins: [i18n], stubs: { BoForm: true } } }).getComponent(BoForm);

	form.vm.$emit('update:modelValue', { validation, validationMessage: 'Needs an ab' });
	expect(store.field.meta).toMatchObject({ validation, validation_message: 'Needs an ab' });

	// The message typed back (or Undo Changes), then the rule edited and typed back.
	form.vm.$emit('update:modelValue', { validation: { _and: [] } });
	expect(store.field.meta).toMatchObject({ validation: { _and: [] }, validation_message: 'Needs an a' });

	form.vm.$emit('update:modelValue', {});
	expect(store.field.meta).toMatchObject({ validation, validation_message: 'Needs an a' });

	form.vm.$emit('update:modelValue', { validationMessage: null });
	expect(store.field.meta).toMatchObject({ validation, validation_message: null });
});
