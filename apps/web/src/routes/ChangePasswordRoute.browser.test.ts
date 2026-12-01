// Backoffice (spec 034, T023, FR-024): axe (wcag2a/aa, wcag21a/aa; serious and critical) on the change-password page,
// light and `html.dark`, in its first state and with the mismatch and API errors shown; keyboard order and the error
// semantics of the design-system (aria-invalid, aria-describedby, role="alert", aria-busy while saving).
import { userEvent } from '@vitest/browser/context';
import { createHead } from '@unhead/vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { createSdk } from '../api/sdk.ts';
import { i18n } from '../lang/index.ts';
import { useAppStore } from '../stores/app.ts';
import { useUserStore } from '../stores/user.ts';
import type { AppUser } from '../types/user.ts';
import '../styles/index.css';
import ChangePasswordRoute from './ChangePasswordRoute.vue';

enableAutoUnmount(afterEach);
afterEach(() => {
	document.documentElement.classList.remove('dark');
	vi.unstubAllGlobals();
});

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function violations(): Promise<string[]> {
	const results = await axe.run(document.body, { runOnly: { type: 'tag', values: TAGS } });

	return results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.html.slice(0, 200)}`));
}

const RULES = {
	min_length: 12,
	require_uppercase: true,
	require_lowercase: false,
	require_number: true,
	require_special: false,
	expiry_days: 90,
	min_age_days: null,
	history_count: 3,
	patterns: [],
};

/**
 * POST /backoffice/users/me/password answers `answer`; the rules of the checklist (spec 035) answer RULES; anything else
 * 404.
 */
function stubApi(answer: () => Response | Promise<Response>) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			if (String(input).endsWith('/backoffice/users/me/password') && init?.method === 'POST') return answer();

			if (String(input).endsWith('/backoffice/users/u1/password-rules')) {
				return new Response(JSON.stringify({ data: { rules: RULES } }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				});
			}

			return new Response(JSON.stringify({ errors: [] }), { status: 404 });
		}),
	);
}

beforeEach(() => {
	createSdk('http://api.test/');
	stubApi(
		() =>
			// Spec 035: one error per broken rule, listed in the notice.
			new Response(
				JSON.stringify({
					errors: [
						{
							message: 'x',
							extensions: { code: 'FAILED_VALIDATION', field: 'password', type: 'password_min_length', valid: 12 },
						},
						{ message: 'x', extensions: { code: 'FAILED_VALIDATION', field: 'password', type: 'password_uppercase' } },
					],
				}),
				{
					status: 400,
					headers: { 'Content-Type': 'application/json' },
				},
			),
	);
});

async function mountPage() {
	const pinia = createPinia();
	setActivePinia(pinia);
	useAppStore().authenticated = true;
	useUserStore().currentUser = { id: 'u1', provider: 'default', last_page: '/files' } as unknown as AppUser;
	useUserStore().passwordChangeRequired = true;

	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{ path: '/change-password', component: ChangePasswordRoute },
			{ path: '/:p(.*)*', component: { render: () => null } },
		],
	});
	await router.push('/change-password');

	const wrapper = mount(
		// The browser project has no template compiler.
		{ render: () => h(RouterView) },
		{ attachTo: document.body, global: { plugins: [pinia, router, i18n, createHead()] } },
	);
	await flushPromises();
	return wrapper;
}

describe('ChangePasswordRoute', () => {
	test.each(['light', 'dark'])('no serious or critical axe violation, first state and errors (%s)', async (theme) => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
		const wrapper = await mountPage();

		// The rules checklist of spec 035 between the two inputs.
		await vi.waitFor(() => expect(document.querySelector('[data-password-rules] li')).not.toBeNull());
		expect(await violations()).toEqual([]);

		// Mismatch on the second field.
		await wrapper.get('input[name="new-password"]').setValue('New-password-1');
		await wrapper.get('input[name="confirm-password"]').setValue('New-password-2');
		await wrapper.get('form').trigger('submit');
		await flushPromises();
		expect(await violations()).toEqual([]);

		// The API refuses the password: the alert notice.
		await wrapper.get('input[name="confirm-password"]').setValue('New-password-1');
		await wrapper.get('form').trigger('submit');
		await flushPromises();
		expect(document.querySelector('[role="alert"]')?.textContent).toContain('password policy');
		expect(document.querySelectorAll('[role="alert"] li')).toHaveLength(2);
		expect(await violations()).toEqual([]);
	});

	test('error semantics: aria-invalid and aria-describedby on the mismatching field', async () => {
		const wrapper = await mountPage();

		await wrapper.get('input[name="new-password"]').setValue('a');
		await wrapper.get('input[name="confirm-password"]').setValue('b');
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		const second = wrapper.get('input[name="confirm-password"]');
		expect(second.attributes('aria-invalid')).toBe('true');
		expect(document.getElementById(second.attributes('aria-describedby')!)?.textContent).toContain(
			'Passwords do not match',
		);
		expect(wrapper.get('input[name="new-password"]').attributes('aria-invalid')).toBeUndefined();
	});

	test('keyboard: Tab goes new password → confirm → sign out → save; Enter submits', async () => {
		let resolve: (r: Response) => void = () => undefined;
		stubApi(() => new Promise<Response>((r) => (resolve = r)));
		const wrapper = await mountPage();

		const first = wrapper.get('input[name="new-password"]').element as HTMLInputElement;
		const second = wrapper.get('input[name="confirm-password"]').element as HTMLInputElement;
		const save = wrapper.get('button[type="submit"]').element as HTMLButtonElement;
		const signOut = wrapper.get('a[href="/logout"]').element as HTMLAnchorElement;

		expect(document.activeElement).toBe(first);
		await userEvent.keyboard('Same-password-1');
		await userEvent.tab();
		// The password field may have its show/hide button between the two inputs.
		while (document.activeElement !== second) await userEvent.tab();
		await userEvent.keyboard('Same-password-1');

		// Visual order (design-system: the focus order follows it): sign out on the start side, save on the end side.
		const order: Element[] = [];
		for (let i = 0; i < 6 && document.activeElement !== save; i++) {
			await userEvent.tab();
			order.push(document.activeElement!);
		}
		expect(order).toContain(signOut);
		expect(order.indexOf(signOut)).toBeLessThan(order.indexOf(save));

		second.focus();
		await userEvent.keyboard('{Enter}');
		await flushPromises();
		// Saving: busy until the API answers.
		expect(save.getAttribute('aria-busy')).toBe('true');
		resolve(new Response(null, { status: 204 }));
		await flushPromises();
	});
});
