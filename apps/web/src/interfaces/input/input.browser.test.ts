import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { i18n } from '../../lang/index.ts';
import '../../styles/index.css';
import InterfaceInput from './InterfaceInput.vue';

// With the app CSS: the icon font rule must not beat `group-focus-within/input:hidden` (DR input.vue swaps the
// right icon for the character counter while the field has focus and 20% or less is left).
enableAutoUnmount(afterEach);

test('the right icon gives way to the character counter on focus', async () => {
	const wrapper = mount(InterfaceInput, {
		props: { value: '123456789', length: 10, iconRight: 'edit' },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
	const icon = wrapper.get('[data-icon-right]').element;

	expect(getComputedStyle(icon).display).not.toBe('none');
	wrapper.get('input').element.focus();
	await vi.waitFor(() => expect(getComputedStyle(icon).display).toBe('none'));
});

// Owner 2026-12-10: the focused field shows one line. The frame outline sits on its border (2px, offset -1px, same
// color); with the 2px offset it was a second line around the brand border.
test('the focus outline of the frame is on its border', () => {
	const wrapper = mount(InterfaceInput, {
		props: { value: 'abc' },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
	const input = wrapper.get('input').element;
	input.focus();

	const frame = getComputedStyle(input.parentElement!);
	expect(input.matches(':focus-visible')).toBe(true);
	expect(frame.outlineStyle).toBe('solid');
	expect(frame.outlineWidth).toBe('2px');
	expect(frame.outlineOffset).toBe('-1px');
	expect(frame.outlineColor).toBe(frame.borderTopColor);
});
