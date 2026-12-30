// Spec 046 (FR-029, FR-030, SC-009): the Save button, its menu and the setting at Settings > Project in chromium: with the
// keyboard only, axe in light and dark, and the names of the actions on a phone.
import { page, userEvent } from '@vitest/browser/context';
import type { Field } from '@directus/types';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { i18n } from '../../lang/index.ts';
import { setLanguage } from '../../lang/set-language.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useSettingsStore } from '../../stores/settings.ts';
import { useUserStore } from '../../stores/user.ts';
import '../../styles/index.css';
import { json, mockApi, mockFixtureApi } from '../../test-utils/fetch.ts';
import { loadSnapshot } from '../../test-utils/fixtures.ts';
import { mountLayout } from '../../test-utils/layout.ts';
import ProjectRoute from '../settings/routes/project/ProjectRoute.vue';
import { systemFields } from '../settings/test-system-data.ts';
import ItemRoute from './routes/ItemRoute.vue';

enableAutoUnmount(afterEach);

const SETTING = 'bo_default_save_action';
const VALUES = ['save-and-quit', 'save-and-stay', 'save-and-create-new'];
let noTransitions: HTMLStyleElement;

beforeAll(async () => {
	noTransitions = document.head.appendChild(document.createElement('style'));
	// The button colors and the menu have transitions: axe must read the final colors.
	noTransitions.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
});

afterAll(() => noTransitions.remove());

beforeEach(async () => {
	vi.unstubAllGlobals();
	localStorage.clear();
	await page.viewport(1280, 900);
	await replaceQueue();
});

afterEach(() => {
	document.documentElement.classList.remove('dark');
	i18n.global.locale.value = 'en-US';
});

const routes = [
	{ path: '/content/:collection/:primaryKey', component: ItemRoute, props: true },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

/** The item page of bo_content/2 with the setting, a change typed into its title. */
async function mountItem(setting: string | null, meta: Record<string, unknown> = {}) {
	const snapshot = structuredClone(loadSnapshot());
	// The live preview on about:blank: no request leaves the test.
	Object.assign(snapshot.collections.find((c) => c['collection'] === 'bo_content')!['meta'], {
		preview_url: 'about:blank#{{ id }}',
		...meta,
	});

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			path: '/content/bo_content/2',
			routes,
			async beforeMount() {
				const [user, permissions, fields, relations, collections, settings] = [
					useUserStore(),
					usePermissionsStore(),
					useFieldsStore(),
					useRelationsStore(),
					useCollectionsStore(),
					useSettingsStore(),
				];
				mockFixtureApi(snapshot);
				await user.hydrate();
				await Promise.all([permissions.hydrate(), fields.hydrate(), relations.hydrate(), collections.hydrate()]);
				settings.settings = { module_bar: null, [SETTING]: setting } as never;
			},
		},
	);

	await change('Changed');
	return mounted;
}

const title = () => document.querySelector<HTMLInputElement>('[data-field="title"] input')!;
const save = () =>
	document.querySelector<HTMLButtonElement>('button[aria-label^="Save"], button[aria-label^="Lưu và"]')!;
const more = () => save().nextElementSibling as HTMLButtonElement;
const active = () => document.activeElement as HTMLElement | null;

async function change(value: string) {
	await vi.waitFor(() => expect(title()?.value).toBeTruthy(), { timeout: 10_000 });
	await userEvent.fill(title(), value);
	await vi.waitFor(() => expect(save().disabled).toBe(false));
}

/** An open menu or select is scanned alone: Reka hides the page behind it (aria-hidden) until it closes. */
async function violations(root: Element) {
	const { violations: found } = await axe.run(root, {
		runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
	});
	return (
		found
			.filter((v) => v.impact === 'serious' || v.impact === 'critical')
			.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, target: String(n.target[0]) })))
			// The attribution of MapLibre in the `location` field (accepted, a11y.browser.test.ts).
			.filter(({ target }) => !document.querySelector(target)?.closest('.maplibregl-ctrl-attrib'))
			.map(({ rule, target }) => `${rule}: ${target}`)
	);
}

async function bothSchemes(root: Element = document.body) {
	expect(await violations(root), 'light').toEqual([]);
	document.documentElement.classList.add('dark');
	expect(await violations(root), 'dark').toEqual([]);
	document.documentElement.classList.remove('dark');
}

describe('the Save button and its menu', () => {
	test('save and stay with Enter: the notice is announced, Tab goes on after the button', async () => {
		const { router } = await mountItem('save-and-stay');
		const button = save();
		button.focus();
		await userEvent.keyboard('{Enter}');

		await vi.waitFor(() =>
			expect([...document.querySelectorAll('[role="status"]')].map((el) => el.textContent).join()).toContain(
				'Item Updated',
			),
		);
		expect(router.currentRoute.value.path).toBe('/content/bo_content/2');
		// Nothing to save any more.
		await vi.waitFor(() => expect(save().disabled).toBe(true));

		await userEvent.keyboard('{Tab}');
		expect(button.compareDocumentPosition(active()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(active()).not.toBe(document.body);
	});

	test('the name changes with the setting: the same button, still focused', async () => {
		await mountItem('save-and-quit');
		const button = save();
		button.focus();

		useSettingsStore().settings = { [SETTING]: 'save-and-create-new' } as never;
		await flushPromises();

		expect(button.getAttribute('aria-label')).toBe('Save and Create New');
		expect(active()).toBe(button);
	});

	test('the menu with the keyboard: Esc returns to its button, Save and Quit opens the list', async () => {
		const { router } = await mountItem('save-and-create-new');
		const trigger = more();
		trigger.focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(active()?.closest('[role="menu"]')).not.toBeNull());
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(active()).toBe(trigger));

		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(active()?.textContent).toContain('Save and Quit'));
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content'));
	});

	test.each(VALUES)('%s: axe with the menu closed and open, light and dark', { timeout: 60_000 }, async (setting) => {
		await mountItem(setting);
		await bothSchemes();

		more().focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
		await bothSchemes(document.querySelector('[role="menu"]')!);
	});

	// D-243: below 640px the header writes the aria-label on the button. The item page has five controls with an archive
	// field and a preview, three without them.
	const BARE = { preview_url: null, archive_field: null };
	test.each([
		['en-US', 'Save and Create New', 'save-and-create-new', 5, {}],
		['en-US', 'Save and Create New', 'save-and-create-new', 3, BARE],
		['vi-VN', 'Lưu và Tiếp Tục Sửa Đổi', 'save-and-stay', 5, {}],
		['vi-VN', 'Lưu và Tiếp Tục Sửa Đổi', 'save-and-stay', 3, BARE],
	])('%s at 360px: "%s" (%s) fits, %i controls', async (locale, name, setting, count, meta) => {
		await page.viewport(360, 740);
		await mountItem(setting, meta);
		await setLanguage(locale);
		await flushPromises();

		expect(document.querySelectorAll('[data-header-actions] button')).toHaveLength(count);
		const button = save();
		expect(button.getAttribute('aria-label')).toBe(name);
		expect(getComputedStyle(button, '::after').content).toBe(`"${name}"`);
		expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(40);
		expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
	});
});

describe('the setting at Settings > Project', () => {
	const ROW = {
		collection: 'directus_settings',
		field: SETTING,
		name: 'Default Save Action',
		type: 'string',
		schema: { is_nullable: true, default_value: null },
		meta: {
			collection: 'directus_settings',
			field: SETTING,
			interface: 'select-dropdown',
			options: {
				placeholder: '$t:save_and_quit',
				allowNone: true,
				choices: [
					{ text: '$t:save_and_quit', value: 'save-and-quit' },
					{ text: '$t:save_and_stay', value: 'save-and-stay' },
					{ text: '$t:save_and_create_new', value: 'save-and-create-new' },
				],
			},
			width: 'half',
			note: null,
			sort: null,
		},
	} as unknown as Field;

	async function mountProject() {
		const fetch = mockApi({
			'PATCH /settings': ({ init }: { init: RequestInit }) => json({ data: JSON.parse(String(init.body)) }),
			'GET /server/info': { project: {}, websocket: false },
			'GET /auth': [],
		});
		await mountLayout(ProjectRoute, {
			path: '/settings/project',
			beforeMount() {
				const collections = useCollectionsStore();
				collections.collections = [
					collections.prepareCollectionForApp({ collection: 'directus_settings', schema: {}, meta: null } as never),
				];
				useFieldsStore().fields = [
					...(systemFields() as Field[]).filter((field) => field.collection === 'directus_settings'),
					ROW,
				] as never;
				useSettingsStore().settings = { id: 1, project_name: 'Acme', module_bar: null, [SETTING]: null } as never;
			},
		});
		return () =>
			fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([, init]) => JSON.parse(String(init!.body)));
	}

	const select = () => document.querySelector<HTMLElement>(`[data-field="${SETTING}"] [role="combobox"]`)!;

	test('chosen and cleared with the keyboard only', async () => {
		const patches = await mountProject();
		const submit = async () => {
			const button = document.querySelector<HTMLButtonElement>('button[aria-label="Save"]')!;
			await vi.waitFor(() => expect(button.disabled).toBe(false));
			button.focus();
			await userEvent.keyboard('{Enter}');
			await vi.waitFor(() => expect(button.disabled).toBe(true));
		};
		const pick = async (text: string) => {
			select().focus();
			await userEvent.keyboard('{Enter}');
			await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull());
			await userEvent.keyboard('{Home}');
			for (let i = 0; i < 6 && !active()?.textContent?.includes(text); i++) await userEvent.keyboard('{ArrowDown}');
			expect(active()?.textContent).toContain(text);
			await userEvent.keyboard('{Enter}');
			await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).toBeNull());
		};

		await pick('Save and Stay');
		await vi.waitFor(() => expect(select().textContent).toContain('Save and Stay'));
		await submit();
		await pick(i18n.global.t('deselect'));
		await submit();

		expect(patches()).toEqual([{ [SETTING]: 'save-and-stay' }, { [SETTING]: null }]);
	});

	test('axe with the select open, light and dark; no sideways scroll at 360px', { timeout: 60_000 }, async () => {
		await mountProject();
		select().scrollIntoView();
		select().focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull());
		await bothSchemes(document.querySelector('[role="listbox"]')!);

		await userEvent.keyboard('{Escape}');
		await page.viewport(360, 740);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
	});
});
