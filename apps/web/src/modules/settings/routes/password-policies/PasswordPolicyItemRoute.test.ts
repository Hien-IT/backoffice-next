// Backoffice (spec 035, T059, contracts/web.md "Trang tạo và sửa", recipe Q-53): the password policy page: the twelve
// fields in the owner's order (the two lockout rules of spec 038 on the last row, after Regex), POST on create and PATCH on edit then the list and refresh(), FAILED_VALIDATION and
// RECORD_NOT_UNIQUE under their field, the delete dialog with where the policy is assigned (System default, access
// policies) or the not-in-use sentence, after delete refresh() and the settings reload, the edits guard, and the
// Settings not-found page when the probe fails.
import type { Field } from '@directus/types';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoForm from '../../../../components/form/BoForm.vue';
import { _resetPasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useSettingsStore } from '../../../../stores/settings.ts';
import { useUserStore } from '../../../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import PasswordPolicyItemRoute from './PasswordPolicyItemRoute.vue';

enableAutoUnmount(afterEach);

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);

let fetch: ReturnType<typeof mockApi>;

beforeEach(async () => {
	_resetPasswordPolicies();
	resetNotices();
	await replaceQueue();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	vi.unstubAllGlobals();
});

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
	{ path: '/settings/password-policies', name: 'list', component: { render: () => h('p', 'list') } },
	{ path: '/settings/password-policies/:primaryKey', component: PasswordPolicyItemRoute, props: true },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

async function open(path: string, answers: Record<string, unknown> = {}, probe = 200) {
	fetch = mockApi({
		'GET /backoffice/password-policies': () => json({ data: [{ id: 'pp-a', name: 'Admins' }] }, probe),
		'GET /backoffice/password-policies/pp-a': POLICY,
		'GET /settings': { id: 1, bo_password_policy: null },
		...answers,
	});

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path,
			beforeMount() {
				useUserStore().currentUser = { id: 'u-admin', app_access: true, admin_access: true } as never;
				useSettingsStore().settings = { id: 1 } as never;
			},
		},
	);
	await flushPromises();
	return mounted;
}

const form = (wrapper: Awaited<ReturnType<typeof open>>['wrapper']) => wrapper.findComponent(BoForm);
const button = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find((el) => el.getAttribute('aria-label') === label)!;
const dialogButton = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
		(b) => b.textContent?.trim() === label,
	)!;
const bodyOf = (method: string) =>
	fetch.mock.calls.filter(([, init]) => init?.method === method).map(([, init]) => JSON.parse(String(init!.body)));

test('the twelve fields in the order of the mockup, the rules as integer inputs with min and max', async () => {
	const { wrapper } = await open('/settings/password-policies/+');

	const fields = form(wrapper).props('fields') as Field[];
	expect(fields.map((f) => f.field)).toEqual([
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
	]);
	expect(fields.find((f) => f.field === 'name')!.meta).toMatchObject({ interface: 'input', required: true });
	// Spec 038 (D-222.3): the lockout pair on one row, the note on leaving both empty under the second field.
	expect(fields.find((f) => f.field === 'lockout_attempts')).toMatchObject({
		name: '$t:password_lockout_attempts',
		type: 'integer',
		meta: { interface: 'input', options: { min: 0, max: 100 }, width: 'half-left' },
	});
	expect(fields.find((f) => f.field === 'lockout_minutes')).toMatchObject({
		name: '$t:password_lockout_minutes',
		type: 'integer',
		meta: {
			interface: 'input',
			options: { min: 0, max: 1440 },
			width: 'half-right',
			note: '$t:password_lockout_note',
		},
	});
	expect(document.querySelector('[data-field="lockout_minutes"]')!.textContent).toContain(t('password_lockout_note'));
	expect(fields.find((f) => f.field === 'history_count')).toMatchObject({
		type: 'integer',
		meta: { interface: 'input', options: { min: 0, max: 10 } },
	});
	expect(fields.find((f) => f.field === 'require_special')!.meta!.interface).toBe('boolean');
	expect(fields.find((f) => f.field === 'regex')!.meta!.options).toEqual({ font: 'monospace' });

	// The rendered labels follow the same order.
	expect([...document.querySelectorAll('[data-field]')].map((el) => el.getAttribute('data-field'))).toEqual(
		fields.map((f) => f.field),
	);
	expect(document.querySelector('main h1')!.textContent).toContain(t('create_password_policy'));
	expect(button(t('delete_label'))).toBeUndefined();
});

test('every field has a note, translated and linked to its control', async () => {
	const { wrapper } = await open('/settings/password-policies/+');

	for (const { field, meta } of form(wrapper).props('fields') as Field[]) {
		const key = meta?.note?.replace('$t:', '') ?? '';
		expect(i18n.global.te(key), `${field}: ${key}`).toBe(true);

		const row = document.querySelector(`[data-field="${field}"]`)!;
		const note = row.querySelector('[id$="-note"]')!;
		expect(note.textContent!.trim()).toBe(t(key));
		expect(row.querySelector('[aria-describedby]')!.getAttribute('aria-describedby')!.split(' ')).toContain(note.id);
	}
});

test('create: POST with the edits, a toast, refresh() and back to the list', async () => {
	const { wrapper, router } = await open('/settings/password-policies/+', {
		'POST /backoffice/password-policies': { id: 'pp-new', name: 'Strong' },
	});

	expect(button(t('save')).disabled).toBe(true);
	form(wrapper).vm.$emit('update:modelValue', { name: 'Strong', min_length: 12, require_number: true });
	await flushPromises();
	const before = calls(fetch).length;
	button(t('save')).click();
	await flushPromises();
	await flushPromises();

	expect(bodyOf('POST')).toEqual([{ name: 'Strong', min_length: 12, require_number: true }]);
	expect(calls(fetch).slice(before)).toEqual([
		'POST /backoffice/password-policies',
		'GET /backoffice/password-policies?fields=id,name&limit=-1&sort=name',
	]);
	expect(router.currentRoute.value.name).toBe('list');
});

test('edit: GET the policy, PATCH with the edited keys only, back to the list', async () => {
	const { wrapper, router } = await open('/settings/password-policies/pp-a', {
		'PATCH /backoffice/password-policies/pp-a': { ...POLICY, expiry_days: 30 },
	});

	expect(calls(fetch)).toContain('GET /backoffice/password-policies/pp-a');
	expect(document.querySelector('main h1')!.textContent).toContain('Admins');
	expect(form(wrapper).props('initialValues')).toEqual(POLICY);

	form(wrapper).vm.$emit('update:modelValue', { expiry_days: 30 });
	await flushPromises();
	button(t('save')).click();
	await flushPromises();
	await flushPromises();

	expect(bodyOf('PATCH')).toEqual([{ expiry_days: 30 }]);
	expect(router.currentRoute.value.name).toBe('list');
});

test('FAILED_VALIDATION and RECORD_NOT_UNIQUE go under their field; the page stays', async () => {
	const { wrapper, router } = await open('/settings/password-policies/+', {
		'POST /backoffice/password-policies': () =>
			json(
				{
					errors: [
						{
							message: 'x',
							extensions: { code: 'RECORD_NOT_UNIQUE', collection: 'backoffice_password_policies', field: 'name' },
						},
						{ message: 'y', extensions: { code: 'FAILED_VALIDATION', field: 'min_age_days', type: 'lt', valid: 90 } },
					],
				},
				400,
			),
	});

	form(wrapper).vm.$emit('update:modelValue', { name: 'Admins', min_age_days: 100 });
	await flushPromises();
	button(t('save')).click();
	await flushPromises();
	await flushPromises();

	expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/+');
	const field = (name: string) => document.querySelector(`[data-field="${name}"]`)!;
	expect(field('name').textContent).toContain(t('validationError.unique'));
	expect(field('min_age_days').textContent).toContain(t('validationError.lt', { valid: 90 }));
	expect(field('min_length').querySelector('[id$="-error"]')).toBeNull();
	expect(field('min_age_days').querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
	// The ValidationErrors notice at the top of the form lists both.
	expect(document.querySelectorAll('main .validation-error')).toHaveLength(2);
});

test('lockout rules (spec 038): saved with the other edits; one without the other is an error under its field', async () => {
	const { wrapper, router } = await open('/settings/password-policies/+', {
		'POST /backoffice/password-policies': () =>
			json(
				{ errors: [{ message: 'y', extensions: { code: 'FAILED_VALIDATION', field: 'lockout_minutes', type: 'required' } }] },
				400,
			),
	});

	form(wrapper).vm.$emit('update:modelValue', { name: 'Locked', lockout_attempts: 5 });
	await flushPromises();
	button(t('save')).click();
	await flushPromises();
	await flushPromises();

	expect(bodyOf('POST')).toEqual([{ name: 'Locked', lockout_attempts: 5 }]);
	expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/+');
	const field = (name: string) => document.querySelector(`[data-field="${name}"]`)!;
	expect(field('lockout_minutes').textContent).toContain(t('validationError.required'));
	expect(field('lockout_minutes').querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
	expect(field('lockout_attempts').querySelector('[id$="-error"]')).toBeNull();
});

test('another error opens the error dialog, the form keeps no field error', async () => {
	const { wrapper } = await open('/settings/password-policies/+', {
		'POST /backoffice/password-policies': () =>
			json({ errors: [{ message: 'x', extensions: { code: 'INTERNAL_SERVER_ERROR' } }] }, 500),
	});

	form(wrapper).vm.$emit('update:modelValue', { name: 'X' });
	await flushPromises();
	button(t('save')).click();
	await flushPromises();
	await flushPromises();

	expect(form(wrapper).props('validationErrors')).toEqual([]);
	expect(document.body.textContent).toContain(t('errors.INTERNAL_SERVER_ERROR'));
});

describe('delete', () => {
	test('lists the System default and the access policies, DELETE, refresh() and the settings reload', async () => {
		const { router } = await open('/settings/password-policies/pp-a', {
			'GET /policies': [{ id: 'p1', name: 'Editors' }],
			'DELETE /backoffice/password-policies/pp-a': () => new Response(null, { status: 204 }),
		});
		useSettingsStore().settings = { id: 1, bo_password_policy: 'pp-a' } as never;

		button(t('delete_label')).click();
		await flushPromises();

		expect(calls(fetch)).toContain(
			'GET /policies?fields=id,name&filter={"bo_password_policy":{"_eq":"pp-a"}}&limit=-1',
		);
		const dialog = document.querySelector('[role="dialog"]')!;
		expect(dialog.textContent).toContain(t('password_policy_delete_confirm'));
		expect(dialog.textContent).toContain(t('password_policy_in_use'));
		expect([...dialog.querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
			t('password_policy_system_default'),
			'Editors',
		]);
		expect([...dialog.querySelectorAll('button')].map((b) => b.textContent?.trim()).slice(-2)).toEqual([
			t('cancel'),
			t('delete_label'),
		]);

		const before = calls(fetch).length;
		dialogButton(t('delete_label')).click();
		await flushPromises();
		await flushPromises();

		expect(calls(fetch).slice(before)).toEqual(
			expect.arrayContaining([
				'DELETE /backoffice/password-policies/pp-a',
				'GET /backoffice/password-policies?fields=id,name&limit=-1&sort=name',
				expect.stringMatching(/^GET \/settings/),
			]),
		);
		expect(router.currentRoute.value.name).toBe('list');
	});

	test('not assigned anywhere: the sentence instead of the list', async () => {
		await open('/settings/password-policies/pp-a', { 'GET /policies': [] });

		button(t('delete_label')).click();
		await flushPromises();

		const dialog = document.querySelector('[role="dialog"]')!;
		expect(dialog.textContent).toContain(t('password_policy_not_in_use'));
		expect(dialog.querySelector('li')).toBeNull();
	});

	test('a DELETE error stays in the dialog as a danger notice', async () => {
		const { router } = await open('/settings/password-policies/pp-a', {
			'GET /policies': [],
			'DELETE /backoffice/password-policies/pp-a': () =>
				json({ errors: [{ message: 'x', extensions: { code: 'FORBIDDEN' } }] }, 403),
		});

		button(t('delete_label')).click();
		await flushPromises();
		dialogButton(t('delete_label')).click();
		await flushPromises();

		expect(document.querySelector('[role="dialog"]')!.textContent).toContain(t('errors.FORBIDDEN'));
		expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/pp-a');
	});
});

test('leaving with edits asks first, Keep Editing first; discard leaves without a write', async () => {
	const { wrapper, router } = await open('/settings/password-policies/pp-a');

	form(wrapper).vm.$emit('update:modelValue', { name: 'Unsaved' });
	await flushPromises();
	await router.push('/settings/password-policies');
	await flushPromises();

	const dialog = document.querySelector('[role="dialog"]')!;
	expect(dialog.textContent).toContain(t('unsaved_changes'));
	expect([...dialog.querySelectorAll('button')].map((b) => b.textContent!.trim()).slice(-2)).toEqual([
		t('keep_editing'),
		t('discard_changes'),
	]);
	expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/pp-a');

	dialogButton(t('discard_changes')).click();
	await flushPromises();
	expect(router.currentRoute.value.name).toBe('list');
	expect(calls(fetch).filter((c) => c.startsWith('PATCH'))).toEqual([]);
});

test.each([404, 403])('the probe answers %i: the Settings not-found page, no item request', async (status) => {
	await open('/settings/password-policies/pp-a', {}, status);

	expect(document.body.textContent).toContain(t('page_not_found'));
	expect(calls(fetch)).not.toContain('GET /backoffice/password-policies/pp-a');
});
