import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetNotices, useNotices } from '../composables/use-notices.ts';
import { i18n } from '../lang/index.ts';
import { usePermissionsStore } from '../stores/permissions.ts';
import { useUserStore } from '../stores/user.ts';
import { mountLayout } from '../test-utils/layout.ts';
import type { AppUser, ShareUser } from '../types/user.ts';
import LanguageSwitch from './LanguageSwitch.vue';

vi.mock('../lang/set-language.ts', () => ({ setLanguage: vi.fn() }));

enableAutoUnmount(afterEach);

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	resetNotices();
});

afterEach(() => {
	i18n.global.locale.value = 'en-US';
	vi.restoreAllMocks();
});

async function render(user: Partial<AppUser> | ShareUser | null, updateFields?: string[]) {
	const { wrapper } = await mountLayout(LanguageSwitch, {
		beforeMount: () => {
			useUserStore().currentUser = user as AppUser;
			if (updateFields) {
				usePermissionsStore().permissions = {
					directus_users: { update: { access: updateFields.length ? 'partial' : 'none', fields: updateFields } },
				};
			}
		},
	});
	return wrapper;
}

describe('LanguageSwitch (D-242)', () => {
	test('shows the other language: its code, its own name with `lang`', async () => {
		const button = (await render(null)).get('button');
		expect(button.text()).toBe('VI');
		expect(button.attributes()).toMatchObject({ lang: 'vi-VN', 'aria-label': 'VI – Tiếng Việt', title: 'Tiếng Việt' });

		i18n.global.locale.value = 'vi-VN' as never;
		await flushPromises();
		expect(button.text()).toBe('EN');
		expect(button.attributes()).toMatchObject({ lang: 'en-US', 'aria-label': 'EN – English', title: 'English' });
	});

	test('a saved language without strings shows as English, so the button offers Vietnamese', async () => {
		expect((await render({ id: 'u1', language: 'fr-FR', admin_access: true })).get('button').text()).toBe('VI');
	});

	test('only for a user who may update their own language; public pages and share sessions always', async () => {
		expect((await render({ id: 'u1', language: null })).find('button').exists()).toBe(false);
		expect((await render({ id: 'u1', language: null }, [])).find('button').exists()).toBe(false);
		expect((await render({ id: 'u1', language: null }, ['first_name'])).find('button').exists()).toBe(false);
		expect((await render({ id: 'u1', language: null }, ['language'])).find('button').exists()).toBe(true);
		expect((await render({ id: 'u1', language: null }, ['*'])).find('button').exists()).toBe(true);
		expect((await render({ id: 'u1', language: null, admin_access: true })).find('button').exists()).toBe(true);
		expect((await render({ share: 's1', admin_access: false, app_access: false })).find('button').exists()).toBe(true);
	});

	test('one press switches; a second one while it is saved sends nothing', async () => {
		const wrapper = await render({ id: 'u1', language: null, admin_access: true });
		let done = () => {};
		const switchLanguage = vi
			.spyOn(useUserStore(), 'switchLanguage')
			.mockReturnValue(new Promise<void>((resolve) => (done = resolve)));

		await wrapper.get('button').trigger('click');
		await wrapper.get('button').trigger('click');
		expect(switchLanguage.mock.calls).toEqual([['vi-VN']]);

		done();
		await flushPromises();
		await wrapper.get('button').trigger('click');
		expect(switchLanguage).toHaveBeenCalledTimes(2);
	});

	test('a refused save opens the error dialog and the button works again', async () => {
		const wrapper = await render({ id: 'u1', language: null, admin_access: true });
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const switchLanguage = vi
			.spyOn(useUserStore(), 'switchLanguage')
			.mockRejectedValue({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] });

		await wrapper.get('button').trigger('click');
		await flushPromises();
		expect(useNotices().dialogs.value).toMatchObject([{ code: 'FORBIDDEN', type: 'error' }]);
		expect(wrapper.get('button').text()).toBe('VI');

		await wrapper.get('button').trigger('click');
		expect(switchLanguage).toHaveBeenCalledTimes(2);
	});
});
