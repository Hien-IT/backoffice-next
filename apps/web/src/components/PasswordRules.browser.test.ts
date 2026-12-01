// Backoffice (spec 035, T064, recipe Q-52): axe (wcag2a/aa, wcag21a/aa; serious and critical) on the password rules
// checklist with the app CSS, light and `html.dark`, empty and partly met; an input describes itself with the list.
import { enableAutoUnmount, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, expect, test } from 'vitest';
import { h } from 'vue';
import { i18n } from '../lang/index.ts';
import type { PasswordRules as Rules } from '../utils/password-rules.ts';
import '../styles/index.css';
import PasswordRules from './PasswordRules.vue';

enableAutoUnmount(afterEach);
afterEach(() => document.documentElement.classList.remove('dark'));

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const RULES: Rules = {
	min_length: 12,
	require_uppercase: true,
	require_lowercase: true,
	require_number: true,
	require_special: true,
	expiry_days: 90,
	min_age_days: 1,
	history_count: 5,
	patterns: ['^[A-Za-z]', '(?<'],
};

async function violations(): Promise<string[]> {
	const results = await axe.run(document.body, { runOnly: { type: 'tag', values: TAGS } });

	return results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.html.slice(0, 200)}`));
}

function mountField(password: string) {
	// The browser project has no template compiler.
	return mount(
		{
			props: ['password'],
			setup: (props: { password: string }) => () =>
				h('div', { class: 'bg-white p-4 dark:bg-gray-900' }, [
					h('label', { for: 'pw' }, 'Password'),
					h('input', { id: 'pw', type: 'password', value: props.password, 'aria-describedby': 'pw-rules' }),
					h(PasswordRules, { rules: RULES, password: props.password, id: 'pw-rules' }),
				]),
		},
		{ props: { password }, attachTo: document.body, global: { plugins: [i18n] } },
	);
}

test.each(['light', 'dark'])('no serious or critical axe violation, empty and partly met (%s)', async (theme) => {
	if (theme === 'dark') document.documentElement.classList.add('dark');
	const wrapper = mountField('');

	expect(await violations()).toEqual([]);

	await wrapper.setProps({ password: 'Abcdef-1' });
	expect(document.querySelectorAll('li[data-state="met"]').length).toBeGreaterThan(0);
	expect(await violations()).toEqual([]);
});

test('the input description reads each rule with its state; icons are 16 px and hidden', async () => {
	mountField('Abcdef-1');

	const list = document.getElementById(document.getElementById('pw')!.getAttribute('aria-describedby')!)!;
	expect(list.tagName).toBe('UL');
	expect(list.textContent).toContain('At least 12 characters');
	expect(list.textContent).toContain('(Not met yet)');
	expect(list.textContent).toContain('(Met)');
	expect(list.textContent).toContain('(Checked when you save)');

	const icon = list.querySelector<HTMLElement>('[data-icon]')!;
	expect(icon.getAttribute('aria-hidden')).toBe('true');
	expect(getComputedStyle(icon).fontSize).toBe('16px');
});
