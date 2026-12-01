// Backoffice (spec 035, T059, contracts/web.md "Trang danh sách", recipe Q-53): the Password Policies list: the
// columns, sorted by name by the API, an off rule as ValueNull, the empty and error states, a row opens its page, the
// Settings not-found page when the probe fails (DR 404, non-admin 403).
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { replaceQueue } from '../../../../api/sdk.ts';
import { _resetPasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { i18n } from '../../../../lang/index.ts';
import { assertOnlyKnownRequests, calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import PasswordPoliciesRoute from './PasswordPoliciesRoute.vue';

enableAutoUnmount(afterEach);

const t = (key: string) => i18n.global.t(key);

let fetch: ReturnType<typeof mockApi>;

beforeEach(async () => {
	_resetPasswordPolicies();
	await replaceQueue();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	vi.unstubAllGlobals();
});

const POLICIES = [
	{ id: 'pp-a', name: 'Admins', min_length: 16, expiry_days: 90, history_count: 5 },
	{ id: 'pp-b', name: 'Basic', min_length: null, expiry_days: 0, history_count: null },
];

/** The probe (`fields=id,name`) answers 200; the list answers `list`. */
async function open(list: () => Response, probe = 200) {
	fetch = mockApi({
		'GET /backoffice/password-policies': ({ url }: { url: URL }) =>
			url.searchParams.get('fields') === 'id,name'
				? json({ data: POLICIES.map(({ id, name }) => ({ id, name })) }, probe)
				: list(),
	});

	const mounted = await mountLayout(PasswordPoliciesRoute, { path: '/settings/password-policies' });
	await flushPromises();
	return mounted;
}

const rows = () =>
	[...document.querySelectorAll('main tbody tr')].map((row) =>
		[...row.querySelectorAll('td')].slice(0, 4).map((td) => td.textContent?.trim()),
	);

test('the columns, the rows sorted by name by the API, an off rule as ValueNull; a row opens its page', async () => {
	const { router } = await open(() => json({ data: POLICIES }));

	expect(calls(fetch)).toContain(
		'GET /backoffice/password-policies?fields=id,name,min_length,expiry_days,history_count&sort=name&limit=-1',
	);
	expect(document.querySelector('main h1')!.textContent).toContain(t('settings_password_policies'));
	expect([...document.querySelectorAll('main thead th')].map((th) => th.textContent?.trim()).slice(0, 4)).toEqual([
		t('name'),
		t('password_min_length'),
		t('password_expiry_days'),
		t('password_history_count'),
	]);
	const noValue = `--${t('no_value')}`;
	expect(rows()).toEqual([
		['Admins', '16', '90', '5'],
		['Basic', noValue, noValue, noValue],
	]);

	const create = [...document.querySelectorAll('a')].find(
		(a) => a.getAttribute('aria-label') === t('create_password_policy'),
	)!;
	expect(create.getAttribute('href')).toBe('/settings/password-policies/+');

	document.querySelectorAll<HTMLElement>('main tbody tr')[1]!.click();
	await flushPromises();
	expect(router.currentRoute.value.fullPath).toBe('/settings/password-policies/pp-b');
});

test('empty: the blank state with the create button', async () => {
	await open(() => json({ data: [] }));

	const main = document.querySelector('main')!;
	expect(main.querySelector('table')).toBeNull();
	expect(main.textContent).toContain(t('no_password_policies'));
	const button = [...main.querySelectorAll('a')].find((a) => a.textContent?.trim() === t('create_password_policy'))!;
	expect(button.getAttribute('href')).toBe('/settings/password-policies/+');
});

test('a load error is a danger notice', async () => {
	await open(() => json({ errors: [{ message: 'x', extensions: { code: 'INTERNAL_SERVER_ERROR' } }] }, 500));

	const main = document.querySelector('main')!;
	expect(main.querySelector('table')).toBeNull();
	expect(main.textContent).toContain(t('errors.INTERNAL_SERVER_ERROR'));
	expect(main.textContent).not.toContain(t('no_password_policies'));
});

test.each([404, 403])('the probe answers %i: the Settings not-found page, no list request', async (status) => {
	await open(() => json({ data: POLICIES }), status);

	expect(document.querySelector('main table')).toBeNull();
	expect(document.body.textContent).toContain(t('page_not_found'));
	expect(calls(fetch).filter((c) => c.startsWith('GET /backoffice/password-policies'))).toHaveLength(1);
});
