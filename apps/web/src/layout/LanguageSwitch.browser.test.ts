// D-242: the language button in the bottom row of the sidebar at its narrowest (240 px): user, language and bell stay
// inside the column, a long name is cut; axe (serious and critical) in light and `html.dark`; the keyboard switches.
import { createHead } from '@unhead/vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { userEvent } from '@vitest/browser/context';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createSdk } from '../api/sdk.ts';
import { i18n } from '../lang/index.ts';
import { getInternalModules, registeredModules } from '../modules/index.ts';
import { type Settings, useSettingsStore } from '../stores/settings.ts';
import { useUserStore } from '../stores/user.ts';
import '../styles/index.css';
import type { AppUser } from '../types/user.ts';
import AppSidebar from './AppSidebar.vue';
import { useNavBarStore } from './stores/nav-bar.ts';

enableAutoUnmount(afterEach);
afterEach(() => document.documentElement.classList.remove('dark'));

beforeEach(() => {
	localStorage.clear();
	createSdk('http://api.test/');
	registeredModules.value = getInternalModules();
});

test.each(['light', 'dark'])('sidebar row at 240 px (%s)', async (theme) => {
	if (theme === 'dark') document.documentElement.classList.add('dark');
	setActivePinia(createPinia());
	const userStore = useUserStore();
	userStore.currentUser = {
		id: 'u1',
		first_name: 'Nguyễn Hoàng',
		last_name: 'Bảo Ngọc Phương Anh',
		admin_access: true,
	} as AppUser;
	useSettingsStore().settings = { module_bar: null } as Settings;

	const router = createRouter({
		history: createMemoryHistory(),
		routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
	});
	await router.push('/content');
	mount(AppSidebar, { attachTo: document.body, global: { plugins: [router, i18n, createHead()] } });
	useNavBarStore().size = 240;
	await flushPromises();

	const aside = document.querySelector('aside#navigation')!;
	const button = document.querySelector<HTMLElement>('[data-testid="language-switch"]')!;
	const bell = document.querySelector('button[title="Notifications"]')!;
	const user = aside.querySelector('button[aria-label^="Nguyễn"]')!;
	const box = (el: Element) => el.getBoundingClientRect();

	expect(box(aside).width).toBe(240);
	expect(box(button).width).toBe(44);
	expect(box(user).right).toBeLessThanOrEqual(box(button).left);
	expect(box(button).right).toBeLessThanOrEqual(box(bell).left);
	expect(box(bell).right).toBeLessThanOrEqual(box(aside).right);

	const results = await axe.run(aside, {
		runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
	});
	expect(
		results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id),
	).toEqual([]);

	const switchLanguage = vi.spyOn(userStore, 'switchLanguage').mockResolvedValue();
	button.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(switchLanguage).toHaveBeenCalledWith('vi-VN'));
	expect(document.activeElement).toBe(button);
});
