import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import { i18n } from '../lang/index.ts';
import BoInput from './BoInput.vue';

describe('BoInput', () => {
	test('label is linked to the input by for/id; attrs go to the input', () => {
		const wrapper = mount(BoInput, {
			props: { label: 'Email', type: 'email', autocomplete: 'username' },
			attrs: { name: 'email' },
		});
		const input = wrapper.get('input');

		expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
		expect(input.attributes('id')).toBeTruthy();
		expect(input.attributes('name')).toBe('email');
		expect(input.attributes('type')).toBe('email');
		expect(input.attributes('autocomplete')).toBe('username');
		expect(input.attributes('aria-invalid')).toBeUndefined();
		expect(input.attributes('aria-describedby')).toBeUndefined();
	});

	test('v-model: shows modelValue and emits update:modelValue', async () => {
		const wrapper = mount(BoInput, { props: { modelValue: 'a' } });

		expect(wrapper.get('input').element.value).toBe('a');
		await wrapper.get('input').setValue('ab');
		expect(wrapper.emitted('update:modelValue')).toEqual([['ab']]);
	});

	test('error sets aria-invalid and is linked with aria-describedby as an alert', () => {
		const wrapper = mount(BoInput, { props: { label: 'Password', error: 'Wrong password', id: 'pw' } });
		const input = wrapper.get('input');
		const error = wrapper.get('[role="alert"]');

		expect(input.attributes('id')).toBe('pw');
		expect(input.attributes('aria-invalid')).toBe('true');
		expect(input.attributes('aria-describedby')).toBe('pw-error');
		expect(error.attributes('id')).toBe('pw-error');
		expect(error.text()).toContain('Wrong password');
	});

	test('invalid without error, disabled, readonly, maxlength, inputmode', () => {
		const input = mount(BoInput, {
			props: { invalid: true, disabled: true, readonly: true, maxlength: 6, inputmode: 'numeric' },
		}).get('input');

		expect(input.attributes('aria-invalid')).toBe('true');
		expect(input.attributes('aria-describedby')).toBeUndefined();
		expect(input.attributes('disabled')).toBeDefined();
		expect(input.attributes('readonly')).toBeDefined();
		expect(input.attributes('maxlength')).toBe('6');
		expect(input.attributes('inputmode')).toBe('numeric');
	});

	test('autofocus focuses the input on mount', () => {
		const wrapper = mount(BoInput, { props: { autofocus: true }, attachTo: document.body });

		expect(document.activeElement).toBe(wrapper.get('input').element);
		wrapper.unmount();
	});

	test('dbSafe: typing keeps a-z, 0-9 and _, a pasted value is cleaned, no leading digit (spec 016 FR-007)', async () => {
		const wrapper = mount(BoInput, { props: { dbSafe: true } });
		const input = wrapper.get('input');
		const key = async (k: string, init: KeyboardEventInit = {}) => {
			const event = new KeyboardEvent('keydown', { key: k, cancelable: true, ...init });
			input.element.dispatchEvent(event);
			return event.defaultPrevented;
		};

		expect(await key('a')).toBe(false);
		expect(await key('_')).toBe(false);
		expect(await key('Backspace')).toBe(false);
		expect(await key('ArrowLeft')).toBe(false);
		expect(await key('-')).toBe(true);
		expect(await key('é')).toBe(true);
		expect(await key('v', { ctrlKey: true })).toBe(false);
		expect(await key('1')).toBe(true);

		await input.setValue('Bài viết-2 x');
		expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['Bai_viet2_x']);
		expect(input.element.value).toBe('Bai_viet2_x');
		expect(await key('1')).toBe(false);
	});

	test('type search with text: an X button clears it and focuses the input (D-169)', async () => {
		const wrapper = mount(BoInput, {
			props: { type: 'search', modelValue: 'abc' },
			global: { plugins: [i18n] },
			attachTo: document.body,
		});
		const clear = wrapper.get(`button[aria-label="${i18n.global.t('clear_value')}"]`);

		await clear.trigger('click');
		expect(wrapper.emitted('update:modelValue')).toEqual([['']]);
		expect(document.activeElement).toBe(wrapper.get('input').element);

		await wrapper.setProps({ modelValue: '' });
		expect(wrapper.find('button').exists()).toBe(false);
		await wrapper.setProps({ modelValue: 'x', disabled: true });
		expect(wrapper.find('button').exists()).toBe(false);
		await wrapper.setProps({ type: 'text', disabled: false });
		expect(wrapper.find('button').exists()).toBe(false);
		wrapper.unmount();
	});
});

// Backoffice (spec 035): an aria-describedby given by the page (the password rules checklist of /change-password)
// is kept next to the error id instead of being replaced by it.
test('BoInput keeps an aria-describedby attr and adds the error id to it', () => {
	const plain = mount(BoInput, { attrs: { 'aria-describedby': 'pw-rules' } }).get('input');
	expect(plain.attributes('aria-describedby')).toBe('pw-rules');

	const withError = mount(BoInput, { props: { error: 'Wrong', id: 'pw' }, attrs: { 'aria-describedby': 'pw-rules' } });
	expect(withError.get('input').attributes('aria-describedby')).toBe('pw-rules pw-error');
});
