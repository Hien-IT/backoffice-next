// Spec 045 (US1, US4; FR-045, SC-008, recipe Q-66): the Flows page in chromium with the keyboard only. The copy of a flow
// from the row menu (the name takes the focus, Enter sends, Escape and Cancel give the focus back to the menu button of
// the row, also after the list was read again) and the flow name as a translation key in the drawer. No serious axe
// violation in light and dark.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { replaceQueue } from '../../../../api/sdk.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useFlowsStore } from '../../../../stores/flows.ts';
import { usePermissionsStore } from '../../../../stores/permissions.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { calls, mockFixtureApi } from '../../../../test-utils/fetch.ts';
import { loadSnapshot } from '../../../../test-utils/fixtures.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import FlowsOverviewRoute from './FlowsOverviewRoute.vue';

enableAutoUnmount(afterEach);

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);

let fetch: ReturnType<typeof mockFixtureApi>;
let noTransitions: HTMLStyleElement;

beforeAll(async () => {
	await page.viewport(1440, 900);
	noTransitions = document.head.appendChild(document.createElement('style'));
	noTransitions.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
});

afterAll(() => noTransitions.remove());

beforeEach(async () => {
	resetNotices();
	await replaceQueue();
});

afterEach(() => {
	document.documentElement.classList.remove('dark');
	vi.unstubAllGlobals();
});

async function open() {
	const strings = ['fl_low_stock', 'fl_report'].map((key) => ({ language: 'en-US', key, value: key }));

	const mounted = await mountLayout(FlowsOverviewRoute, {
		path: '/settings/flows',
		async beforeMount() {
			fetch = mockFixtureApi(loadSnapshot(), { user: 'admin', answers: { 'GET /translations': strings } });
			await useUserStore().hydrate();
			await usePermissionsStore().hydrate();
			await useFlowsStore().hydrate();
			fetch.mockClear();
		},
	});

	await flushPromises();
	return mounted;
}

const menuButton = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('main tbody button')].find(
		(el) => el.getAttribute('aria-label') === t('item_options', { item: name }),
	)!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const focused = () => document.activeElement as HTMLElement;

/** Opens the menu of a row and goes to an entry with the arrow keys. */
async function chooseWithKeyboard(name: string, entry: string) {
	menuButton(name).focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(focused().getAttribute('role')).toBe('menuitem'));
	for (let i = 0; i < 4 && !focused().textContent?.includes(entry); i++) await userEvent.keyboard('{ArrowDown}');
	expect(focused().textContent).toContain(entry);
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(dialog()).not.toBeNull());
	await flushPromises();
}

async function bothSchemes(label: string) {
	for (const scheme of ['light', 'dark']) {
		document.documentElement.classList.toggle('dark', scheme === 'dark');
		// The dialog only: a row icon of the page behind it has the color an admin gave the flow.
		const result = await axe.run(dialog()!, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
		const found = result.violations
			.filter((v) => v.impact === 'serious' || v.impact === 'critical')
			.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
		expect(found, `${label}, ${scheme}`).toEqual([]);
	}
	document.documentElement.classList.remove('dark');
}

test('duplicate with the keyboard: the name has the focus, Enter sends, the focus is back on the menu button', async () => {
	await open();
	await chooseWithKeyboard('bo_webhook', t('duplicate_flow'));
	await vi.waitFor(() => expect(focused()).toBe(dialog()!.querySelector('input')));
	await bothSchemes('duplicate dialog');

	await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}Copy by keys{Enter}');
	await vi.waitFor(() => expect(dialog()).toBeNull());
	expect(calls(fetch).filter((call) => call.startsWith('POST'))).toEqual(['POST /flows?fields=id']);
	await vi.waitFor(() => expect(menuButton('Copy by keys')).toBeDefined());
	expect(focused()).toBe(menuButton('bo_webhook'));
});

test.each(['Escape', 'Cancel'])('%s closes the dialog, writes nothing and gives the focus back', async (way) => {
	await open();
	await chooseWithKeyboard('bo_webhook', t('duplicate_flow'));

	if (way === 'Cancel') {
		await userEvent.tab();
		expect(focused().textContent?.trim()).toBe(t('cancel'));
		await userEvent.keyboard('{Enter}');
	} else {
		await userEvent.keyboard('{Escape}');
	}

	await vi.waitFor(() => expect(dialog()).toBeNull());
	await vi.waitFor(() => expect(focused()).toBe(menuButton('bo_webhook')));
	expect(calls(fetch)).toEqual([]);
});

test('the flow name in the drawer: a translation key chosen with the keyboard', async () => {
	await open();
	await chooseWithKeyboard('bo_webhook', t('edit_flow'));
	await bothSchemes('typed name');

	const name = dialog()!.querySelector<HTMLInputElement>('#flow-drawer-name')!;
	expect(name.value).toBe('bo_webhook');
	name.focus();
	await userEvent.tab();
	expect(focused().getAttribute('aria-label')).toBe(t('translations'));
	await userEvent.keyboard('{Enter}');
	const keys = () => [...document.querySelectorAll<HTMLElement>('.translation-key > button:first-child')];
	await vi.waitFor(() => expect(keys()).toHaveLength(2));
	await vi.waitFor(() => expect(focused()).toBe(keys()[0]));
	await userEvent.keyboard('{Enter}');

	await vi.waitFor(() => expect(document.querySelector('#flow-drawer-name')!.tagName).toBe('BUTTON'));
	expect(document.querySelector('#flow-drawer-name')!.textContent?.trim()).toBe('fl_low_stock');
	await bothSchemes('translation key');
});
