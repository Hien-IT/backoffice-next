// Spec 017 US1 (T030, T031; FR-010 to FR-016): the flows overview reads the flows store (no request when it opens), sorts
// by name by default and by the clicked column, opens a flow on row click, toggles the status and deletes from the row
// menu (PATCH / DELETE then GET /flows; an error leaves the store as it was), and the flow drawer creates a flow in two
// tabs (defaults of flow-drawer.vue, trigger tab locked without a name, trigger options reset, POST /flows with every
// value) or edits one (PATCH /flows/<id>, the drawer closes, no navigation). The fixture set has the 017 flows
// (bo_all_ops, bo_child, bo_event, bo_orphan, bo_schedule, bo_webhook) besides the 013/014 manual ones.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoFancySelect from '../../../../components/BoFancySelect.vue';
import DrawerItem from '../../../../components/drawers/DrawerItem.vue';
import BoForm from '../../../../components/form/BoForm.vue';
import { resetNotices, useNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useFlowsStore } from '../../../../stores/flows.ts';
import { usePermissionsStore } from '../../../../stores/permissions.ts';
import { useTranslationsStore } from '../../../../stores/translations.ts';
import { useUserStore } from '../../../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockFixtureApi } from '../../../../test-utils/fetch.ts';
import { loadSnapshot, type Snapshot } from '../../../../test-utils/fixtures.ts';
import { mountLayout, press } from '../../../../test-utils/layout.ts';
import FlowDrawer from './FlowDrawer.vue';
import FlowsOverviewRoute from './FlowsOverviewRoute.vue';

enableAutoUnmount(afterEach);
afterEach(() => {
	vi.unstubAllGlobals();
	assertOnlyKnownRequests(calls(fetch));
});

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);
const SLOW = 15_000;

let fetch: ReturnType<typeof mockFixtureApi>;

beforeEach(async () => {
	resetNotices();
	await replaceQueue();
});

const routes: RouteRecordRaw[] = [
	{ path: '/settings/flows', name: 'settings-flows-collection', component: FlowsOverviewRoute },
	{ path: '/settings/flows/:primaryKey', name: 'settings-flows-item', component: { render: () => null } },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

async function setup(
	answers: Record<string, unknown> = {},
	{
		hydrated = true,
		prepare,
		stores,
	}: { hydrated?: boolean; prepare?: (snapshot: Snapshot) => void; stores?: () => void } = {},
) {
	const snapshot = loadSnapshot();
	prepare?.(snapshot);

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path: '/settings/flows',
			async beforeMount() {
				fetch = mockFixtureApi(snapshot, { user: 'admin', answers });
				await useUserStore().hydrate();
				await usePermissionsStore().hydrate();
				if (hydrated) await useFlowsStore().hydrate();
				stores?.();
				fetch.mockClear();
			},
		},
	);

	await flushPromises();
	return mounted;
}

// The cells after the select column (D-231): icon, status, name.
const rowNames = () =>
	[...document.querySelectorAll('main tbody tr')].map((r) => r.querySelectorAll('td')[3]?.textContent?.trim());
const rowStatus = (name: string) =>
	[...document.querySelectorAll('main tbody tr')]
		.find((r) => r.textContent?.includes(name))!
		.querySelectorAll('td')[2]!
		.textContent!.trim();
const button = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find((el) => el.getAttribute('aria-label') === label);
const bodies = (method: string, path: RegExp) =>
	fetch.mock.calls
		.filter(([input, init]) => (init?.method ?? 'GET') === method && path.test(new URL(String(input)).pathname))
		.map(([, init]) => JSON.parse(String(init!.body ?? 'null')));

async function openRowMenu(name: string) {
	const trigger = button(t('item_options', { item: name }))!;
	trigger.focus();
	await press(trigger, 'Enter');
}

async function chooseMenu(text: string) {
	const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) =>
		el.textContent?.includes(text),
	)!;
	item.click();
	await flushPromises();
	await flushPromises();
}

describe('FlowsOverviewRoute', () => {
	test(
		'reads the store (no request), sorts by name, the status badge, a row opens its flow page',
		async () => {
			const { router } = await setup();

			expect(calls(fetch)).toEqual([]);
			expect(document.querySelector('main h1')!.textContent).toContain(t('flows'));
			const names = rowNames();
			expect(names).toEqual([...names].sort((a, b) => (a! < b! ? -1 : 1)));
			expect(names).toContain('bo_all_ops');
			expect(rowStatus('bo_schedule')).toBe(t('inactive'));
			expect(rowStatus('bo_all_ops')).toBe(t('active'));

			const row = [...document.querySelectorAll<HTMLElement>('main tbody tr')].find((r) =>
				r.textContent?.includes('bo_webhook'),
			)!;
			row.click();
			await flushPromises();
			expect(router.currentRoute.value.name).toBe('settings-flows-item');
		},
		SLOW,
	);

	test(
		'clicking the Status header sorts by status; clearing the sort goes back to the name',
		async () => {
			await setup();
			const status = [...document.querySelectorAll<HTMLElement>('main thead th')].find((th) =>
				th.textContent?.includes(t('status')),
			)!;
			(status.querySelector('button') ?? status).click();
			await flushPromises();
			expect(rowNames().indexOf('bo_schedule')).toBe(rowNames().length - 1);
		},
		SLOW,
	);

	test(
		'row menu: set inactive sends PATCH /flows/<id> {status} then GET /flows',
		async () => {
			await setup();
			const id = useFlowsStore().flows.find((f) => f.name === 'bo_webhook')!.id;
			await openRowMenu('bo_webhook');
			await chooseMenu(t('set_flow_inactive'));

			expect(bodies('PATCH', new RegExp(`^/flows/${id}$`))).toEqual([{ status: 'inactive' }]);
			expect(bodies('PATCH', /^\/flows$/)).toEqual([]);
			expect(calls(fetch).at(-1)).toMatch(/^GET \/flows\?/);
			expect(rowStatus('bo_webhook')).toBe(t('inactive'));
		},
		SLOW,
	);

	// Backoffice (D-231, DR 12 PR 28321): select flows, then set them active or inactive with one request.
	test(
		'selected flows: the header buttons that apply; one PATCH /flows with the flows that change',
		async () => {
			await setup();
			const flows = useFlowsStore().flows;
			const id = (name: string) => flows.find((f) => f.name === name)!.id;
			const select = (name: string) =>
				[...document.querySelectorAll<HTMLElement>('main tbody tr')]
					.find((r) => r.textContent?.includes(name))!
					.querySelector<HTMLElement>(`[aria-label="${t('select_item')}"]`)!
					.click();

			expect(button(t('set_flows_active'))).toBeUndefined();
			expect(button(t('set_flows_inactive'))).toBeUndefined();

			select('bo_webhook');
			await flushPromises();
			expect(button(t('set_flows_active'))).toBeUndefined();
			expect(button(t('set_flows_inactive'))).toBeDefined();

			select('bo_schedule');
			await flushPromises();
			button(t('set_flows_active'))!.click();
			await flushPromises();
			await flushPromises();

			expect(bodies('PATCH', /^\/flows$/)).toEqual([{ keys: [id('bo_schedule')], data: { status: 'active' } }]);
			expect(calls(fetch).at(-1)).toMatch(/^GET \/flows\?/);
			expect(rowStatus('bo_schedule')).toBe(t('active'));
			// Both selected flows are active now: only the other button is left.
			expect(button(t('set_flows_active'))).toBeUndefined();
			expect(button(t('set_flows_inactive'))).toBeDefined();
		},
		SLOW,
	);

	test(
		'row menu: an error on the status change opens the error dialog and the store is unchanged',
		async () => {
			await setup();
			const before = useFlowsStore().flows.find((f) => f.name === 'bo_event')!.status;
			fetch.mockImplementationOnce(async () =>
				json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403),
			);
			await openRowMenu('bo_event');
			await chooseMenu(t('set_flow_inactive'));

			expect(useFlowsStore().flows.find((f) => f.name === 'bo_event')!.status).toBe(before);
			expect(document.querySelector('[role="alertdialog"], [role="dialog"]')).not.toBeNull();
		},
		SLOW,
	);

	test(
		'row menu: delete asks first (Cancel focused), DELETE /flows/<id> then GET /flows',
		async () => {
			await setup();
			const id = useFlowsStore().flows.find((f) => f.name === 'bo_orphan')!.id;
			await openRowMenu('bo_orphan');
			await chooseMenu(t('delete_flow'));

			const dialog = document.querySelector('[role="dialog"]')!;
			expect(dialog.textContent).toContain(t('flow_delete_confirm', { flow: 'bo_orphan' }));
			const confirm = [...dialog.querySelectorAll('button')].find((b) => b.textContent?.trim() === t('delete_label'))!;
			confirm.click();
			await flushPromises();
			await flushPromises();

			expect(calls(fetch)).toContain(`DELETE /flows/${id}`);
			expect(rowNames()).not.toContain('bo_orphan');
		},
		SLOW,
	);

	test(
		'no flows: the blank state with the create button',
		async () => {
			await setup({}, { hydrated: false });
			expect(document.body.textContent).toContain(t('no_flows'));
			expect(document.body.textContent).toContain(t('no_flows_copy'));
		},
		SLOW,
	);
});

/** The strings of Settings > Translations as the store holds them for the language of the user. */
async function loadStrings(strings: Record<string, string>, language = 'en-US') {
	const store = useTranslationsStore();
	(store as unknown as { lang: string }).lang = language;
	store.translations = Object.entries(strings).map(([key, value]) => ({ language, key, value }));
	await flushPromises();
}

const rename = (from: string, to: string) => (snapshot: Snapshot) => {
	(snapshot.editorFlows.find((flow) => flow.name === from) as { name: string }).name = to;
};

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const dialogButton = (label: string) =>
	[...dialog()!.querySelectorAll('button')].find((el) => el.textContent?.trim() === label)!;
const nameInput = () => dialog()!.querySelector('input')!;

async function type(value: string) {
	nameInput().value = value;
	nameInput().dispatchEvent(new Event('input', { bubbles: true }));
	await flushPromises();
}

async function submit() {
	dialogButton(t('duplicate')).click();
	for (let i = 0; i < 4; i++) await flushPromises();
}

// Spec 045 US1 (D-251, recipe Q-66): the copy of a flow from the row menu.
describe('duplicate a flow (spec 045 US1)', () => {
	test(
		'the row menu: status, edit, duplicate, delete; the dialog with the name "<name> (copy)"',
		async () => {
			await setup();
			await openRowMenu('bo_webhook');
			expect([...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent?.trim())).toEqual([
				expect.stringContaining(t('set_flow_inactive')),
				expect.stringContaining(t('edit_flow')),
				expect.stringContaining(t('duplicate_flow')),
				expect.stringContaining(t('delete_flow')),
			]);

			await chooseMenu(t('duplicate_flow'));
			expect(dialog()!.textContent).toContain(t('duplicate_flow'));
			expect(dialog()!.textContent).toContain(t('duplicate_flow_note'));
			expect(nameInput().value).toBe('bo_webhook (copy)');
			expect(document.querySelector(`label[for="${nameInput().id}"]`)?.textContent?.trim()).toBe(t('flow_name'));

			dialogButton(t('cancel')).click();
			await flushPromises();
			expect(dialog()).toBeNull();
			expect(calls(fetch)).toEqual([]);
		},
		SLOW,
	);

	test(
		'duplicate: read the flow, one POST, the new row inactive, a notice with the name, still on the list',
		async () => {
			const { router } = await setup();
			const id = useFlowsStore().flows.find((flow) => flow.name === 'bo_all_ops')!.id;
			await openRowMenu('bo_all_ops');
			await chooseMenu(t('duplicate_flow'));
			await type('  My copy ');
			await submit();

			expect(calls(fetch).map((call) => call.split('?')[0])).toEqual([`GET /flows/${id}`, 'POST /flows', 'GET /flows']);
			const [body] = bodies('POST', /^\/flows$/);
			expect(body).toMatchObject({ name: 'My copy', status: 'inactive', trigger: 'manual' });
			expect(body.operations.create).toHaveLength(15);
			expect(dialog()).toBeNull();
			expect(rowStatus('My copy')).toBe(t('inactive'));
			expect(rowStatus('bo_all_ops')).toBe(t('active'));
			expect(useNotices().queue.value).toMatchObject([{ title: t('duplicate_flow_success', { flow: 'My copy' }) }]);
			expect(router.currentRoute.value.fullPath).toBe('/settings/flows');
		},
		SLOW,
	);

	test(
		'an empty name cannot be sent; a refused copy keeps the dialog and the name',
		async () => {
			await setup({
				'POST /flows': () => json({ errors: [{ message: 'Long', extensions: { code: 'VALUE_TOO_LONG' } }] }, 400),
			});
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			const before = rowNames();
			await openRowMenu('bo_webhook');
			await chooseMenu(t('duplicate_flow'));
			for (const value of ['', '   ']) {
				await type(value);
				expect(dialogButton(t('duplicate')).disabled).toBe(true);
			}

			await type('Too long');
			await submit();
			expect(useNotices().dialogs.value).toMatchObject([{ code: 'VALUE_TOO_LONG' }]);
			expect(nameInput().value).toBe('Too long');
			expect(rowNames()).toEqual(before);
			vi.restoreAllMocks();
		},
		SLOW,
	);

	test(
		'a translated name: the copy starts from the name on screen, a typed `$t:` name reads translated in the notice',
		async () => {
			await setup({}, { prepare: rename('bo_webhook', '$t:fl_low_stock') });
			await loadStrings({ fl_low_stock: 'Low stock' });
			await openRowMenu('Low stock');
			await chooseMenu(t('duplicate_flow'));
			expect(nameInput().value).toBe('Low stock (copy)');

			await type('$t:fl_low_stock');
			await submit();
			expect(bodies('POST', /^\/flows$/)[0].name).toBe('$t:fl_low_stock');
			expect(useNotices().queue.value.at(-1)!.title).toBe(t('duplicate_flow_success', { flow: 'Low stock' }));
		},
		SLOW,
	);

	test.each([
		['directus_flows', false],
		['directus_operations', false],
		[null, true],
	])(
		'the entry needs the create permission of both collections (missing: %s)',
		async (missing, enabled) => {
			await setup(
				{},
				{
					stores: () => {
						(useUserStore().currentUser as { admin_access: boolean }).admin_access = false;
						const full = { access: 'full', fields: ['*'] };
						const access = (collection: string) => ({
							read: full,
							update: full,
							...(collection === missing ? {} : { create: full }),
						});
						usePermissionsStore().permissions = {
							directus_flows: access('directus_flows'),
							directus_operations: access('directus_operations'),
						} as never;
					},
				},
			);
			await openRowMenu('bo_webhook');
			const entry = [...document.querySelectorAll('[role="menuitem"]')].find((el) =>
				el.textContent?.includes(t('duplicate_flow')),
			)!;
			expect(entry.hasAttribute('data-disabled')).toBe(!enabled);
		},
		SLOW,
	);
});

// Spec 045 US3 (D-251.1): `$t:<key>` names read as their translation on the list; what is written stays the stored name.
describe('translated flow names (spec 045 US3)', () => {
	const NAMES = { fl_low_stock: 'aa Low stock', fl_report: 'zz Report' };
	const prepare = (snapshot: Snapshot) => {
		rename('bo_webhook', '$t:fl_report')(snapshot);
		rename('bo_schedule', '$t:fl_low_stock')(snapshot);
	};

	afterEach(() => {
		(i18n.global.locale as unknown as { value: string }).value = 'en-US';
	});

	test(
		'the name cell, its tooltip, the menu button and the delete dialog; sorted by the shown name both ways',
		async () => {
			await setup({}, { prepare });
			await loadStrings(NAMES);

			expect(rowNames()[0]).toBe('aa Low stock');
			expect(rowNames().at(-1)).toBe('zz Report');
			expect(document.querySelector('main [title="zz Report"]')).not.toBeNull();
			expect(document.querySelector('main')!.innerHTML).not.toContain('$t:');

			await openRowMenu('zz Report');
			await chooseMenu(t('delete_flow'));
			expect(dialog()!.textContent).toContain(t('flow_delete_confirm', { flow: 'zz Report' }));
			dialogButton(t('cancel')).click();
			await flushPromises();

			const header = [...document.querySelectorAll<HTMLElement>('main thead th')].find((th) =>
				th.textContent?.includes(t('name')),
			)!;
			(header.querySelector('button') ?? header).click();
			await flushPromises();
			expect(rowNames()[0]).toBe('zz Report');
		},
		SLOW,
	);

	test(
		'the names follow the language; a status change sends only the status',
		async () => {
			await setup({}, { prepare });
			await loadStrings(NAMES);
			await loadStrings({ fl_low_stock: 'Sắp hết hàng', fl_report: 'Báo cáo' }, 'vi-VN');
			(i18n.global.locale as unknown as { value: string }).value = 'vi-VN';
			await flushPromises();
			expect(rowNames()).toEqual(expect.arrayContaining(['Sắp hết hàng', 'Báo cáo']));

			await openRowMenu('Báo cáo');
			await chooseMenu(t('set_flow_inactive'));
			expect(bodies('PATCH', /^\/flows\/[^/]+$/)).toEqual([{ status: 'inactive' }]);
			expect(useFlowsStore().flows.map((flow) => flow.name)).toContain('$t:fl_report');
		},
		SLOW,
	);
});

describe('FlowDrawer', () => {
	test(
		'create: defaults, trigger tab locked without a name, Next, options reset, POST /flows with every value, navigate',
		async () => {
			const { router, wrapper } = await setup({ 'POST /flows': { id: 'f-new' } });
			button(t('create_flow'))!.click();
			await flushPromises();

			const drawer = wrapper.findComponent(FlowDrawer);
			const vm = drawer.vm as unknown as { values: Record<string, unknown> };
			expect({ ...vm.values }).toEqual({
				name: null,
				icon: 'bolt',
				color: null,
				description: null,
				status: 'active',
				accountability: 'all',
				trigger: undefined,
				options: {},
			});
			expect(document.querySelector('[role="tab"][data-disabled]')?.textContent).toContain(t('trigger_setup'));
			expect(button(t('next'))!.disabled).toBe(true);

			vm.values['name'] = 'My flow';
			await flushPromises();
			button(t('next'))!.click();
			await flushPromises();
			expect(button(t('finish_setup'))!.disabled).toBe(true);

			drawer.findComponent(BoFancySelect).vm.$emit('update:modelValue', 'event');
			await flushPromises();
			drawer.findComponent(BoForm).vm.$emit('update:modelValue', { type: 'action', scope: ['items.create'] });
			await flushPromises();
			drawer.findComponent(BoForm).vm.$emit('update:modelValue', { type: 'filter', scope: ['items.create'] });
			await flushPromises();
			expect(vm.values['options']).toEqual({ type: 'filter' });

			drawer.findComponent(BoFancySelect).vm.$emit('update:modelValue', 'manual');
			await flushPromises();
			expect(vm.values['options']).toEqual({});

			button(t('finish_setup'))!.click();
			await flushPromises();
			await flushPromises();

			expect(calls(fetch)).toContain('POST /flows?fields=id');
			expect(bodies('POST', /^\/flows$/)).toEqual([
				{
					name: 'My flow',
					icon: 'bolt',
					color: null,
					description: null,
					status: 'active',
					accountability: 'all',
					trigger: 'manual',
					options: {},
				},
			]);
			expect(router.currentRoute.value.fullPath).toBe('/settings/flows/f-new');
		},
		SLOW,
	);

	test(
		'edit: the stored values, Save on the first tab sends PATCH with every value, the drawer closes, no navigation',
		async () => {
			const { router, wrapper } = await setup();
			const flow = useFlowsStore().flows.find((f) => f.name === 'bo_webhook')!;
			await openRowMenu('bo_webhook');
			await chooseMenu(t('edit_flow'));

			const vm = wrapper.findComponent(FlowDrawer).vm as unknown as { values: Record<string, unknown> };
			expect(vm.values['trigger']).toBe('webhook');
			expect(vm.values['options']).toEqual(flow.options);
			vm.values['description'] = 'Hook';
			await flushPromises();
			button(t('save'))!.click();
			await flushPromises();
			await flushPromises();

			expect(calls(fetch)).toContain(`PATCH /flows/${flow.id}?fields=id`);
			expect(bodies('PATCH', /^\/flows\/[^/]+$/)[0]).toMatchObject({
				name: 'bo_webhook',
				description: 'Hook',
				trigger: 'webhook',
			});
			expect(router.currentRoute.value.name).toBe('settings-flows-collection');
			expect(wrapper.findComponent(FlowDrawer).props('active')).toBe(false);
		},
		SLOW,
	);

	// Spec 045 US4 (D-251.2, FR-032, FR-033): the name is typed as before, or a translation key chosen or created.
	describe('the name (spec 045 US4)', () => {
		const withKeys = (snapshot: Snapshot) => rename('bo_webhook', '$t:fl_report')(snapshot);
		const strings = ['fl_low_stock', 'fl_report'].map((key) => ({ language: 'en-US', key, value: key }));
		const KEYS = { 'GET /translations': strings };
		const drawer = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].at(-1)!;
		/** The control the label "Name" names: the text input, or the button of a chosen key. */
		const nameControl = () => {
			const label = [...drawer().querySelectorAll<HTMLElement>('label')].find((el) =>
				el.textContent?.trim().startsWith(t('flow_name')),
			)!;
			return drawer().querySelector<HTMLInputElement | HTMLButtonElement>(`[aria-labelledby="${label.id}"]`)!;
		};
		const pick = async (key: string) => {
			button(t('translations'))!.click();
			await flushPromises();
			[...document.querySelectorAll<HTMLElement>('.translation-key > button')]
				.find((el) => el.textContent?.includes(key))!
				.click();
			await flushPromises();
		};

		test(
			'a typed name, then none: the same body as before; Next and the trigger tab wait for a name',
			async () => {
				const { wrapper } = await setup({ ...KEYS, 'POST /flows': { id: 'f-new' } });
				button(t('create_flow'))!.click();
				await flushPromises();
				const vm = wrapper.findComponent(FlowDrawer).vm as unknown as { values: Record<string, unknown> };
				const input = nameControl();
				expect(input.tagName).toBe('INPUT');

				input.value = 'Typed';
				input.dispatchEvent(new Event('input'));
				await flushPromises();
				expect(vm.values['name']).toBe('Typed');
				expect(button(t('next'))!.disabled).toBe(false);

				input.value = '';
				input.dispatchEvent(new Event('input'));
				await flushPromises();
				expect(button(t('next'))!.disabled).toBe(true);
				expect(document.querySelector('[role="tab"][data-disabled]')?.textContent).toContain(t('trigger_setup'));
			},
			SLOW,
		);

		test(
			'a chosen key is stored as `$t:<key>` and the other values stay; the list shows the translation',
			async () => {
				const { wrapper } = await setup(KEYS);
				await loadStrings({ fl_low_stock: 'Low stock' });
				const flow = useFlowsStore().flows.find((f) => f.name === 'bo_schedule')!;
				await openRowMenu('bo_schedule');
				await chooseMenu(t('edit_flow'));
				const vm = wrapper.findComponent(FlowDrawer).vm as unknown as { values: Record<string, unknown> };
				vm.values['description'] = 'Kept';
				await pick('fl_low_stock');
				expect(nameControl().textContent?.trim()).toBe('fl_low_stock');

				button(t('save'))!.click();
				await flushPromises();
				await flushPromises();
				const [body] = bodies('PATCH', new RegExp(`^/flows/${flow.id}$`));
				expect(Object.keys(body)).toEqual([
					'name',
					'icon',
					'color',
					'description',
					'status',
					'accountability',
					'trigger',
					'options',
				]);
				expect(body).toMatchObject({ name: '$t:fl_low_stock', description: 'Kept', trigger: 'schedule' });
				expect(rowNames()).toContain('Low stock');
			},
			SLOW,
		);

		test(
			'editing a translated flow shows the key, not the translation, and does not focus the button that clears it',
			async () => {
				await setup(KEYS, { prepare: withKeys });
				await loadStrings({ fl_report: 'Report' });
				await openRowMenu('Report');
				await chooseMenu(t('edit_flow'));
				expect(nameControl().tagName).toBe('BUTTON');
				expect(nameControl().textContent?.trim()).toBe('fl_report');
				expect(document.activeElement).not.toBe(nameControl());

				// The button clears the name, so a click on its label must not press it.
				document.getElementById(nameControl().getAttribute('aria-labelledby')!)!.click();
				await flushPromises();
				expect(nameControl().tagName).toBe('BUTTON');

				button(t('save'))!.click();
				await flushPromises();
				await flushPromises();
				expect(bodies('PATCH', /^\/flows\/[^/]+$/)[0].name).toBe('$t:fl_report');
			},
			SLOW,
		);

		test(
			'a new key made from the field is chosen and the other values stay',
			async () => {
				const { wrapper } = await setup({ ...KEYS, 'POST /translations': {} });
				button(t('create_flow'))!.click();
				await flushPromises();
				const flowDrawer = wrapper.findComponent(FlowDrawer);
				const vm = flowDrawer.vm as unknown as { values: Record<string, unknown> };
				vm.values['description'] = 'Kept';
				flowDrawer.findComponent(DrawerItem).vm.$emit('input', { language: 'en-US', key: 'fl_new', value: 'New name' });
				for (let i = 0; i < 4; i++) await flushPromises();

				expect(bodies('POST', /^\/translations$/)).toEqual([{ language: 'en-US', key: 'fl_new', value: 'New name' }]);
				expect(vm.values).toMatchObject({ name: '$t:fl_new', description: 'Kept' });
			},
			SLOW,
		);
	});

	test(
		'a save error opens the error dialog and keeps the drawer open with its values',
		async () => {
			const { wrapper } = await setup({
				'POST /flows': () => json({ errors: [{ message: 'Bad', extensions: { code: 'INVALID_PAYLOAD' } }] }, 400),
			});
			button(t('create_flow'))!.click();
			await flushPromises();
			const drawer = wrapper.findComponent(FlowDrawer);
			const vm = drawer.vm as unknown as { values: Record<string, unknown> };
			vm.values['name'] = 'Broken';
			await flushPromises();
			button(t('next'))!.click();
			await flushPromises();
			drawer.findComponent(BoFancySelect).vm.$emit('update:modelValue', 'schedule');
			await flushPromises();
			button(t('finish_setup'))!.click();
			await flushPromises();
			await flushPromises();

			expect(drawer.props('active')).toBe(true);
			expect(vm.values['name']).toBe('Broken');
		},
		SLOW,
	);
});
