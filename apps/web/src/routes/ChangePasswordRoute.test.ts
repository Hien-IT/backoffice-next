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
const user = (values: Partial<AppUser> = {}) => ({ id: 'u1', provider: 'default', last_page: '/files', ...values }) as AppUser;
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
		expect(calls(fetch)).toEqual([]);
	});

	test('204: the flag is off and the page opens last_page', async () => {
		const fetch = mockApi({ [`POST ${PATH}`]: noContent });
		const { wrapper, router } = await mountRoute();

		await fill(wrapper, 'New-password-1', 'New-password-1');

		expect(body(fetch)).toEqual({ password: 'New-password-1' });
		expect(useUserStore().passwordChangeRequired).toBe(false);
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
});
