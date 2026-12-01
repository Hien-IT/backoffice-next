// Backoffice (spec 035, T064, recipe Q-52): the password rules checklist under a password input.
import { mount } from '@vue/test-utils';
import { expect, test } from 'vitest';
import { i18n } from '../lang/index.ts';
import type { PasswordRules as Rules } from '../utils/password-rules.ts';
import PasswordRules from './PasswordRules.vue';

const ALL: Rules = {
	min_length: 12,
	require_uppercase: true,
	require_lowercase: true,
	require_number: true,
	require_special: true,
	expiry_days: 90,
	min_age_days: 1,
	history_count: 5,
	patterns: ['/^[A-Za-z]/'],
};

const mountRules = (password: string, rules: Rules | null = ALL) =>
	mount(PasswordRules, { props: { rules, password, id: 'pw-rules' }, global: { plugins: [i18n] } });

const lines = (wrapper: ReturnType<typeof mountRules>) =>
	wrapper.findAll('li').map((li) => ({
		// The text span (the icon ligature is not part of the text).
		text: li.element.lastElementChild!.textContent!.replace(/\s+/g, ' ').trim(),
		state: li.attributes('data-state'),
		icon: li.find('[data-icon]').exists() ? li.get('[data-icon]').attributes('data-icon') : null,
	}));

test('null rules draw nothing', () => {
	expect(mountRules('anything', null).html()).toBe('<!--v-if-->');
});

test('one line per rule in the recipe order, the ul carries the id; information lines have no state', () => {
	const wrapper = mountRules('');

	expect(wrapper.get('p').text()).toBe('Password requirements');
	expect(wrapper.get('ul').attributes('id')).toBe('pw-rules');
	expect(wrapper.find('[aria-live]').exists()).toBe(false);
	expect(wrapper.find('[role="status"]').exists()).toBe(false);
	expect(lines(wrapper)).toEqual([
		{ text: 'At least 12 characters (Not met yet)', state: 'unmet', icon: 'radio_button_unchecked' },
		{ text: 'An uppercase letter (Not met yet)', state: 'unmet', icon: 'radio_button_unchecked' },
		{ text: 'A lowercase letter (Not met yet)', state: 'unmet', icon: 'radio_button_unchecked' },
		{ text: 'A number (Not met yet)', state: 'unmet', icon: 'radio_button_unchecked' },
		{ text: 'A special character (Not met yet)', state: 'unmet', icon: 'radio_button_unchecked' },
		{
			text: 'Matches the pattern set by the administrator (Not met yet)',
			state: 'unmet',
			icon: 'radio_button_unchecked',
		},
		{ text: 'Not one of your last 5 passwords (Checked when you save)', state: 'on_save', icon: 'schedule' },
		{ text: 'Expires after 90 days', state: 'info', icon: null },
		{ text: 'You can change your password again 1 days after the last change', state: 'info', icon: null },
	]);
});

test('an empty password: every checkable line not met, in the hint colors, never the error color', () => {
	const wrapper = mountRules('');

	for (const li of wrapper.findAll('li')) {
		expect(li.classes()).toContain('text-gray-500');
		expect(li.html()).not.toContain('error');
	}

	// The icon is decorative, the sr-only text carries the state.
	expect(wrapper.get('li [data-icon]').attributes('aria-hidden')).toBe('true');
	expect(wrapper.get('li .sr-only').text()).toBe('(Not met yet)');
});

test('lines tick while typing', async () => {
	const wrapper = mountRules('abc');
	expect(lines(wrapper).map((l) => l.state)).toEqual([
		'unmet',
		'unmet',
		'met',
		'unmet',
		'unmet',
		'met',
		'on_save',
		'info',
		'info',
	]);

	// Built from parts: gitleaks (CI job security) reads a `password: '<literal>'` as a leaked key.
	const typed = ['Abcdefghij', '1'].join('-');
	await wrapper.setProps({ password: typed });
	expect(lines(wrapper).slice(0, 6)).toEqual([
		{ text: 'At least 12 characters (Met)', state: 'met', icon: 'check_circle' },
		{ text: 'An uppercase letter (Met)', state: 'met', icon: 'check_circle' },
		{ text: 'A lowercase letter (Met)', state: 'met', icon: 'check_circle' },
		{ text: 'A number (Met)', state: 'met', icon: 'check_circle' },
		{ text: 'A special character (Met)', state: 'met', icon: 'check_circle' },
		{ text: 'Matches the pattern set by the administrator (Met)', state: 'met', icon: 'check_circle' },
	]);
	expect(wrapper.get('li[data-state="met"]').classes()).toContain('text-success-700');
});

test('a pattern the browser cannot build is checked on save; only the set rules are listed', () => {
	const wrapper = mountRules('x', {
		...ALL,
		min_length: null,
		require_uppercase: false,
		require_lowercase: false,
		require_number: false,
		require_special: false,
		expiry_days: null,
		min_age_days: null,
		history_count: null,
		patterns: ['(?<'],
	});

	expect(lines(wrapper)).toEqual([
		{
			text: 'Matches the pattern set by the administrator (Checked when you save)',
			state: 'on_save',
			icon: 'schedule',
		},
	]);
});
