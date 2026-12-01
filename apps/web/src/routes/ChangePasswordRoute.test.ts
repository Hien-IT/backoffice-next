// Backoffice (spec 034, T022, contracts/web.md): the change-password page of a user with a temporary password.
import { createHead } from '@unhead/vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../api/sdk.ts';
import { i18n } from '../lang/index.ts';
import { useAppStore } from '../stores/app.ts';
import { useUserStore } from '../stores/user.ts';
import { calls, json, mockApi } from '../test-utils/fetch.ts';
import type { AppUser } from '../types/user.ts';
import ChangePasswordRoute from './ChangePasswordRoute.vue';

vi.mock('../lang/set-language.ts', () => ({ setLanguage: vi.fn() }));

const PATH = '/backoffice/users/me/password';
const RULES_GET = 'GET /backoffice/users/u1/password-rules';
const user = (values: Partial<AppUser> = {}) => ({ id: 'u1', provider: 'default', last_page: '/files', ...values }) as AppUser;
const NO_RULES = {
	min_length: null,
	require_uppercase: false,
	require_lowercase: false,
	require_number: false,
	require_special: false,
	expiry_days: null,
	min_age_days: null,
	history_count: null,
	patterns: [],
};
const noContent = () => new Response(null, { status: 204 });
const apiError = (code: string, status: number) => () =>
	json({ errors: [{ message: code, extensions: { code } }] }, status);

beforeEach(async () => {
	await replaceQueue();
	setActivePinia(createPinia());
	useAppStore().authenticated = true;
	useUserStore().currentUser = user();
	useUserStore().passwordChangeRequired = true;
});
afterEach(() => {
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
});

async function mountRoute(path = '/change-password') {
	const component = { template: '<p />' };
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{ path: '/change-password', component: ChangePasswordRoute },
			...['/login', '/logout', '/files', '/content/a'].map((p) => ({ path: p, component })),
		],
	});
	await router.push(path);
	const wrapper = mount(
		{ template: '<RouterView />' },
		{ global: { plugins: [router, i18n, createHead()] }, attachTo: document.body },
	);
	await flushPromises();
	return { wrapper, router };
}

async function fill(wrapper: Awaited<ReturnType<typeof mountRoute>>['wrapper'], password: string, confirm: string) {
	await wrapper.get('input[name="new-password"]').setValue(password);
	await wrapper.get('input[name="confirm-password"]').setValue(confirm);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
}

function body(fetch: ReturnType<typeof mockApi>) {
	const call = fetch.mock.calls.find(([input, init]) => String(input).endsWith(PATH) && init?.method === 'POST');
	return call ? JSON.parse(String(call[1]!.body)) : undefined;
}

describe('ChangePasswordRoute', () => {
	test('labelled required password fields, the first focused; save disabled while a field is empty', async () => {
		mockApi({});
		const { wrapper } = await mountRoute();

		const first = wrapper.get('input[name="new-password"]');
		const second = wrapper.get('input[name="confirm-password"]');
		expect(wrapper.get(`label[for="${first.attributes('id')}"]`).text()).toBe('New Password');
		expect(wrapper.get(`label[for="${second.attributes('id')}"]`).text()).toBe('Confirm New Password');
		expect(first.attributes('type')).toBe('password');
		expect(first.attributes('autocomplete')).toBe('new-password');
		expect(first.attributes('required')).toBeDefined();
		expect(second.attributes('required')).toBeDefined();
		expect(document.activeElement).toBe(first.element);
		expect(wrapper.get('h1').text()).toBe('Change Password');

		const save = wrapper.get('button[type="submit"]');
		expect(save.attributes('disabled')).toBeDefined();
		await first.setValue('one');
		expect(save.attributes('disabled')).toBeDefined();
		await second.setValue('one');
		expect(save.attributes('disabled')).toBeUndefined();
	});

	test('two different passwords: an error on the second field, nothing sent', async () => {
		const fetch = mockApi({});
		const { wrapper } = await mountRoute();

		await fill(wrapper, 'New-password-1', 'New-password-2');

		const second = wrapper.get('input[name="confirm-password"]');
		expect(second.attributes('aria-invalid')).toBe('true');
		const describedBy = second.attributes('aria-describedby')!;
		expect(document.getElementById(describedBy)!.textContent).toContain('Passwords do not match');
		// Only the rules of the checklist, read on mount (spec 035).
		expect(calls(fetch)).toEqual([RULES_GET]);
	});

	test('204: the flag is off and the page opens last_page', async () => {
		const fetch = mockApi({ [`POST ${PATH}`]: noContent });
		const { wrapper, router } = await mountRoute();

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(body(fetch)).toEqual({ password: 'New-password-1' });
		expect(useUserStore().passwordChangeRequired).toBe(false);
		expect(useUserStore().passwordExpired).toBe(false);
		expect(router.currentRoute.value.fullPath).toBe('/files');
	});

	test('204 with a safe redirect: the page opens it', async () => {
		mockApi({ 'POST /utils/resolve-redirect': '/content/a', [`POST ${PATH}`]: noContent });
		const { wrapper, router } = await mountRoute('/change-password?redirect=/content/a');

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(router.currentRoute.value.fullPath).toBe('/content/a');
	});

	test('a redirect the API refuses is ignored: last_page, or /login without one', async () => {
		mockApi({ 'POST /utils/resolve-redirect': apiError('INVALID_PAYLOAD', 400), [`POST ${PATH}`]: noContent });
		useUserStore().currentUser = user({ last_page: null });
		const { wrapper, router } = await mountRoute('/change-password?redirect=https://evil.example.com');

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(router.currentRoute.value.fullPath).toBe('/login');
	});

	test('the password policy refuses it: a notice, the fields kept, the flag still on', async () => {
		mockApi({ [`POST ${PATH}`]: apiError('FAILED_VALIDATION', 400) });
		const { wrapper, router } = await mountRoute();

		await fill(wrapper, 'short', 'short');

		expect(wrapper.get('[role="alert"]').text()).toContain('The password does not meet the password policy.');
		expect((wrapper.get('input[name="new-password"]').element as HTMLInputElement).value).toBe('short');
		expect(useUserStore().passwordChangeRequired).toBe(true);
		expect(router.currentRoute.value.fullPath).toBe('/change-password');
	});

	test('the same password as the current one: its own notice', async () => {
		mockApi({ [`POST ${PATH}`]: apiError('INVALID_PAYLOAD', 400) });
		const { wrapper } = await mountRoute();

		await fill(wrapper, 'Temporary-1', 'Temporary-1');

		expect(wrapper.get('[role="alert"]').text()).toContain('The new password must be different from the current one.');
	});

	test('403 (the flag was turned off elsewhere): reads the user again and leaves', async () => {
		mockApi({
			[`POST ${PATH}`]: apiError('FORBIDDEN', 403),
			'GET /users/me': { id: 'u1', last_page: '/files' },
			'GET /policies/me/globals': { app_access: true },
			'GET /roles/me': [],
			[`GET ${PATH}`]: { change_required: false },
		});
		const { wrapper, router } = await mountRoute();

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(useUserStore().passwordChangeRequired).toBe(false);
		expect(router.currentRoute.value.fullPath).toBe('/files');
	});

	test('another error: the translated API error', async () => {
		mockApi({ [`POST ${PATH}`]: apiError('INVALID_CREDENTIALS', 401) });
		const { wrapper } = await mountRoute();

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(wrapper.get('[role="alert"]').text()).toContain('Wrong username or password');
	});

	test('a sign out link to /logout and the page title', async () => {
		mockApi({});
		const { wrapper } = await mountRoute();

		expect(wrapper.get('a[href="/logout"]').text()).toBe('Sign Out');
		expect(document.title).toContain('Change Password');
	});

	// Backoffice (spec 035, T067, FR-040, FR-042): the rules checklist between the two inputs, read on mount for the
	// signed-in user; one notice line per broken rule.
	test('the rules checklist sits between the two inputs, read on mount, and describes the first input', async () => {
		const rules = { ...NO_RULES, min_length: 12, history_count: 3 };
		const fetch = mockApi({ [RULES_GET]: { rules } });
		const { wrapper } = await mountRoute();

		expect(calls(fetch)).toEqual([RULES_GET]);
		const first = wrapper.get('input[name="new-password"]');
		const list = wrapper.get('[data-password-rules] ul');
		expect(first.attributes('aria-describedby')).toBe(list.attributes('id'));
		const order = [
			...wrapper.element.querySelectorAll(
				'input[name="new-password"], [data-password-rules], input[name="confirm-password"]',
			),
		];
		expect(order.map((el) => el.getAttribute('name') ?? 'rules')).toEqual([
			'new-password',
			'rules',
			'confirm-password',
		]);
		expect(wrapper.findAll('[data-password-rules] li').map((li) => li.attributes('data-state'))).toEqual([
			'unmet',
			'on_save',
		]);

		await first.setValue('abcdefghijkl');
		expect(wrapper.get('[data-password-rules] li').attributes('data-state')).toBe('met');
	});

	test('no rules (DR 404, or none apply): no checklist, the first input keeps no description', async () => {
		for (const answer of [() => json({ errors: [] }, 404), { rules: null }]) {
			mockApi({ [RULES_GET]: answer });
			const { wrapper } = await mountRoute();

			expect(wrapper.find('[data-password-rules]').exists()).toBe(false);
			expect(wrapper.get('input[name="new-password"]').attributes('aria-describedby')).toBeUndefined();
			wrapper.unmount();
		}
	});

	test('password rule errors: the notice lists one line per broken rule, the flag still on', async () => {
		mockApi({
			[`POST ${PATH}`]: () =>
				json(
					{
						errors: [
							{
								message: 'x',
								extensions: { code: 'FAILED_VALIDATION', field: 'password', type: 'password_min_length', valid: 12 },
							},
							{
								message: 'x',
								extensions: { code: 'FAILED_VALIDATION', field: 'password', type: 'password_history', valid: 3 },
							},
						],
					},
					400,
				),
		});
		const { wrapper } = await mountRoute();

		await fill(wrapper, 'short', 'short');

		const alert = wrapper.get('[role="alert"]');
		expect(alert.text()).toContain('The password does not meet the password policy.');
		expect(alert.findAll('ul li').map((li) => li.text())).toEqual([
			'At least 12 characters',
			'Not one of your last 3 passwords',
		]);
		expect(useUserStore().passwordChangeRequired).toBe(true);
	});

	test('a FAILED_VALIDATION without rule types (the settings regex) shows no list', async () => {
		mockApi({
			[`POST ${PATH}`]: () =>
				json({ errors: [{ message: 'x', extensions: { code: 'FAILED_VALIDATION', type: 'regex' } }] }, 400),
		});
		const { wrapper } = await mountRoute();

		await fill(wrapper, 'short', 'short');

		expect(wrapper.get('[role="alert"]').text()).toContain('The password does not meet the password policy.');
		expect(wrapper.find('[role="alert"] ul').exists()).toBe(false);
	});

	// Backoffice (spec 035, T071, FR-031): an expired password gets its own description; after the 204 both flags are off.
	test('expired: the expired description, then both flags off after the 204', async () => {
		mockApi({ [`POST ${PATH}`]: noContent });
		useUserStore().passwordExpired = true;
		const { wrapper } = await mountRoute();

		expect(wrapper.get('form p').text()).toBe('Your password has expired. Set a new one to continue.');

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(useUserStore().passwordChangeRequired).toBe(false);
		expect(useUserStore().passwordExpired).toBe(false);
	});

	test('not expired: the temporary password description of 034', async () => {
		mockApi({});
		const { wrapper } = await mountRoute();

		expect(wrapper.get('form p').text()).toBe(
			'An administrator set a temporary password for you. Set a new password to continue.',
		);
	});
});
