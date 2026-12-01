// Backoffice (spec 035, T060, recipe Q-53): the Password Policies list in chromium: no serious axe violation in light
// and dark mode with rows and in the blank state; the rows are reached with Tab in the visual order and Enter opens one.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { replaceQueue } from '../../../../api/sdk.ts';
import { _resetPasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import PasswordPoliciesRoute from './PasswordPoliciesRoute.vue';

enableAutoUnmount(afterEach);

const POLICIES = [
	{ id: 'pp-a', name: 'Admins', min_length: 16, expiry_days: 90, history_count: 5 },
	{ id: 'pp-b', name: 'Basic', min_length: null, expiry_days: 0, history_count: null },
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
	await replaceQueue();
});

afterEach(() => {
	document.documentElement.classList.remove('dark');
	vi.unstubAllGlobals();
});

async function open(rows: unknown[]) {
	mockApi({
		'GET /backoffice/password-policies': ({ url }: { url: URL }) =>
			json({
				data: url.searchParams.get('fields') === 'id,name' ? POLICIES.map(({ id, name }) => ({ id, name })) : rows,
			}),
	});

	const mounted = await mountLayout(PasswordPoliciesRoute, {
		path: '/settings/password-policies',
		beforeMount: () => void (useUserStore().currentUser = { id: 'u', app_access: true, admin_access: true } as never),
	});
	await flushPromises();
	return mounted;
}

async function violations(): Promise<string[]> {
	const result = await axe.run(document.body, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return result.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
}

async function bothSchemes() {
	expect(await violations(), 'light').toEqual([]);
	document.documentElement.classList.add('dark');
	expect(await violations(), 'dark').toEqual([]);
	document.documentElement.classList.remove('dark');
}

test('rows: no serious axe violation in light and dark; Tab reaches the rows in order, Enter opens one', async () => {
	const { router } = await open(POLICIES);
	await bothSchemes();

	const rows = [...document.querySelectorAll<HTMLElement>('main tbody tr')];
	expect(rows.map((r) => r.getAttribute('tabindex'))).toEqual(['0', '0']);

	rows[0]!.focus();
	await userEvent.tab();
	expect(document.activeElement).toBe(rows[1]);

	await userEvent.keyboard('{Enter}');
	await flushPromises();
	expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/pp-b');
});

test('blank state: no serious axe violation in light and dark', async () => {
	await open([]);
	await bothSchemes();
});
