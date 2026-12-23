// Backoffice (spec 035, T060, recipe Q-53): the password policy page in chromium: no serious axe violation in light and
// dark mode (form, server errors, delete dialog); Tab follows the visual order of the fields; a server error is linked
// to its input next to the note of the field (aria-describedby, aria-invalid); the delete dialog keeps the focus, Esc
// closes it and the focus goes back to the delete button.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoForm from '../../../../components/form/BoForm.vue';
import { _resetPasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useSettingsStore } from '../../../../stores/settings.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import PasswordPolicyItemRoute from './PasswordPolicyItemRoute.vue';

enableAutoUnmount(afterEach);

const t = (key: string) => i18n.global.t(key);

const POLICY = {
	id: 'pp-a',
	name: 'Admins',
	min_length: 16,
	require_uppercase: true,
	require_lowercase: false,
	require_number: true,
	require_special: false,
	expiry_days: 90,
	min_age_days: 1,
	history_count: 5,
	regex: null,
};

const routes: RouteRecordRaw[] = [
	{ path: '/settings/password-policies/:primaryKey', component: PasswordPolicyItemRoute, props: true },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

let noTransitions: HTMLStyleElement;

beforeAll(async () => {
	await page.viewport(1440, 900);
	noTransitions = document.head.appendChild(document.createElement('style'));
	noTransitions.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
});

afterAll(() => noTransitions.remove());

beforeEach(async () => {
	_resetPasswordPolicies();
	resetNotices();
	await replaceQueue();
});

afterEach(() => {
	document.documentElement.classList.remove('dark');
	vi.unstubAllGlobals();
});

async function open(path: string, answers: Record<string, unknown> = {}) {
	mockApi({
		'GET /backoffice/password-policies': [{ id: 'pp-a', name: 'Admins' }],
		'GET /backoffice/password-policies/pp-a': POLICY,
		'GET /policies': [{ id: 'p1', name: 'Editors' }],
		...answers,
	});

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path,
			beforeMount() {
				useUserStore().currentUser = { id: 'u', app_access: true, admin_access: true } as never;
				useSettingsStore().settings = { id: 1, bo_password_policy: 'pp-a' } as never;
			},
		},
	);
	await flushPromises();
	return mounted;
}

async function violations(): Promise<string[]> {
	const result = await axe.run(document.body, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return result.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.html.slice(0, 160)}`));
}

async function bothSchemes() {
	expect(await violations(), 'light').toEqual([]);
	document.documentElement.classList.add('dark');
	expect(await violations(), 'dark').toEqual([]);
	document.documentElement.classList.remove('dark');
}

const control = (field: string) =>
	document.querySelector<HTMLElement>(
		`[data-field="${field}"] input, [data-field="${field}"] button[role="switch"], [data-field="${field}"] button[role="checkbox"]`,
	)!;

test('edit page: no serious axe violation in light and dark; Tab goes through the fields in the visual order', async () => {
	await open('/settings/password-policies/pp-a');
	await bothSchemes();

	const order = [
		'name',
		'min_length',
		'require_uppercase',
		'require_lowercase',
		'require_number',
		'require_special',
		'expiry_days',
		'min_age_days',
		'history_count',
		'regex',
		'lockout_attempts',
		'lockout_minutes',
	];
	control('name').focus();
	const reached = ['name'];
	for (let i = 0; i < 40 && reached.length < order.length; i++) {
		await userEvent.tab();
		const field = document.activeElement?.closest('[data-field]')?.getAttribute('data-field');
		if (field && field !== reached.at(-1)) reached.push(field);
	}
	expect(reached).toEqual(order);
});

test('server errors: linked to their input, listed at the top; no serious axe violation', async () => {
	const { wrapper } = await open('/settings/password-policies/+', {
		'POST /backoffice/password-policies': () =>
			json(
				{
					errors: [
						{
							message: 'x',
							extensions: { code: 'RECORD_NOT_UNIQUE', collection: 'backoffice_password_policies', field: 'name' },
						},
						{ message: 'y', extensions: { code: 'FAILED_VALIDATION', field: 'history_count', type: 'lte', valid: 10 } },
					],
				},
				400,
			),
	});

	wrapper.findComponent(BoForm).vm.$emit('update:modelValue', { name: 'Admins', history_count: 20 });
	await flushPromises();
	document.querySelector<HTMLButtonElement>(`button[aria-label="${t('save')}"]`)!.click();
	await flushPromises();
	await flushPromises();

	for (const field of ['name', 'history_count']) {
		const input = control(field);
		expect(input.getAttribute('aria-invalid')).toBe('true');
		const describedBy = input.getAttribute('aria-describedby')!.split(' ');
		const error = document.querySelector(`[data-field="${field}"] [id$="-error"]`)!;
		expect(describedBy).toContain(error.id);
		// The note stays with the error (owner 2026-12-24: every field has one).
		const note = document.querySelector(`[data-field="${field}"] [id$="-note"]`)!;
		expect(note.checkVisibility()).toBe(true);
		expect(describedBy).toContain(note.id);
	}
	expect(document.querySelectorAll('main .validation-error')).toHaveLength(2);
	await bothSchemes();
});

test('delete dialog: no serious axe violation; the focus stays inside, Esc closes, the focus is back on the button', async () => {
	await open('/settings/password-policies/pp-a');

	const trigger = document.querySelector<HTMLButtonElement>(`button[aria-label="${t('delete_label')}"]`)!;
	trigger.focus();
	await userEvent.keyboard('{Enter}');
	await flushPromises();
	await vi.waitUntil(() => document.querySelector('[role="dialog"]'));

	const dialog = document.querySelector('[role="dialog"]')!;
	expect(dialog.textContent).toContain(t('password_policy_system_default'));
	expect(dialog.textContent).toContain('Editors');
	await bothSchemes();

	for (let i = 0; i < 4; i++) {
		await userEvent.tab();
		expect(dialog.contains(document.activeElement)).toBe(true);
	}

	await userEvent.keyboard('{Escape}');
	await vi.waitUntil(() => !document.querySelector('[role="dialog"]'));
	await vi.waitUntil(() => document.activeElement === trigger);
	expect(document.activeElement).toBe(trigger);
});
