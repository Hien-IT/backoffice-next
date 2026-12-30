// Spec 045 (US1, US4; FR-045, SC-008, recipe Q-66): the Flows page in chromium with the keyboard only. The copy of a flow
// from the row menu (the name takes the focus, Enter sends, Escape and Cancel give the focus back to the menu button of
// the row, also after the list was read again) and the flow name as a translation key in the drawer. No serious axe
// violation in light and dark. US2: the keyword and the filter with the keyboard, and how long 200 flows take.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { replaceQueue } from '../../../../api/sdk.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useFlowsStore } from '../../../../stores/flows.ts';
import { usePermissionsStore } from '../../../../stores/permissions.ts';
import { useRelationsStore } from '../../../../stores/relations.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { calls, mockFixtureApi } from '../../../../test-utils/fetch.ts';
import { loadSnapshot } from '../../../../test-utils/fixtures.ts';
import { FLOW_FIELDS, FLOW_RELATIONS } from '../../../../test-utils/flow-fields.ts';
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
			const fieldsStore = useFieldsStore();
			fieldsStore.fields.push(...FLOW_FIELDS.map(fieldsStore.parseField));
			useRelationsStore().relations.push(...FLOW_RELATIONS);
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

async function bothSchemes(label: string, scope: axe.ElementContext = dialog()!) {
	for (const scheme of ['light', 'dark']) {
		document.documentElement.classList.toggle('dark', scheme === 'dark');
		// Not the row icons: they have the color an admin gave the flow.
		const result = await axe.run(scope, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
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

const names = () => [...document.querySelectorAll('main tbody tr td:nth-child(4)')].map((el) => el.textContent!.trim());
const PAGE = { include: ['main'], exclude: ['main tbody td:nth-child(3)'] };
const headerButton = (label: string) =>
	document.querySelector<HTMLElement>(`main .search-input button[aria-label="${label}"]`)!;

test('keyword and filter with the keyboard: a trigger from the list, "No Results", clear', async () => {
	await open();
	const all = names();

	headerButton(t('search')).focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(focused().getAttribute('type')).toBe('search'));
	await userEvent.keyboard('BO_');
	await vi.waitFor(() => expect(names()).toEqual(all.filter((name) => name.includes('bo_'))));
	await bothSchemes('keyword', PAGE);

	headerButton(t('filter')).focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(document.querySelector('.add-filter')).not.toBeNull());
	document.querySelector<HTMLElement>('.add-filter')!.focus();
	await userEvent.keyboard('{Enter}');
	const fields = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
	await vi.waitFor(() => expect(fields().length).toBe(9));
	fields()[0]!.focus();
	for (let i = 0; i < 9 && !focused().textContent?.includes('Trigger'); i++) await userEvent.keyboard('{ArrowDown}');
	await userEvent.keyboard('{Enter}');

	const select = () =>
		[...document.querySelectorAll<HTMLElement>('.rule-header button')].find(
			(el) => el.textContent?.trim() === t('select'),
		)!;
	await vi.waitFor(() => expect(select()).toBeDefined());
	select().focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(focused().getAttribute('role')).toBe('menuitem'));
	for (let i = 0; i < 5 && !focused().textContent?.includes(t('triggers.webhook.name')); i++)
		await userEvent.keyboard('{ArrowDown}');
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(names()).toEqual(['bo_webhook']));
	expect(document.querySelector('.rule-header')!.textContent).toContain(t('triggers.webhook.name'));
	await bothSchemes('open filter', { include: ['[data-reka-popper-content-wrapper]'] } as never);

	await userEvent.keyboard('{Escape}');
	const box = document.querySelector<HTMLInputElement>('main .search-input input')!;
	box.focus();
	await userEvent.keyboard('nothing');
	await vi.waitFor(() => expect(document.querySelector('main')!.textContent).toContain(t('no_results_copy')));
	await bothSchemes('no results', PAGE);
	[...document.querySelectorAll<HTMLElement>('main button')]
		.find((el) => el.textContent?.trim() === t('clear_filters'))!
		.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(names()).toEqual(all));
	expect(calls(fetch)).toEqual([]);
});

// SC-005: the limit is checked on the two functions (filter-items.test.ts); a runner of CI is too uneven for the page.
test('200 flows: the time from a key to the new table is recorded', async () => {
	await open();
	const store = useFlowsStore();
	const [first] = store.flows;
	store.flows = Array.from({ length: 200 }, (_, i) => ({ ...first!, id: `many-${i}`, name: `Flow ${i}` }));
	await vi.waitFor(() => expect(names()).toHaveLength(200));

	const box = document.querySelector<HTMLInputElement>('main .search-input input')!;
	const start = performance.now();
	box.value = 'flow 19';
	box.dispatchEvent(new Event('input', { bubbles: true }));
	await vi.waitFor(() => expect(names()).toHaveLength(12), { interval: 1 });
	// eslint-disable-next-line no-console
	console.log(`200 flows, keyword to table: ${Math.round(performance.now() - start)} ms`);
});
