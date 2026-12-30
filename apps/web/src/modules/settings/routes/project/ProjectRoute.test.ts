// Feature 016 (T091, US5-1, US5-2, US5-5, FR-072, FR-076): the Project and Appearance pages as DR project.vue and
// appearance/item.vue: the fields of directus_settings without the theming, AI and MCP groups (Appearance: theming
// only), no Reporting nor Collaborative Editing section (owner 2026-10-28), save sends `PATCH /settings` with the edited keys only
// and reloads the server info. The fields come from settings.yaml of DR 11.17.4: every interface it names is
// registered, with its option keys, and the two special fields keep their DR interface and options.
import type { Field } from '@directus/types';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { load } from 'js-yaml';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import registry from '../../../../../fixtures/interfaces/directus-registry.json';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoForm from '../../../../components/form/BoForm.vue';
import { _resetPasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { getInterfaces } from '../../../../interfaces/index.ts';
import SelectDropdown from '../../../../interfaces/select-dropdown/SelectDropdown.vue';
import { i18n } from '../../../../lang/index.ts';
import { setLanguage } from '../../../../lang/set-language.ts';
import { useCollectionsStore } from '../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useServerStore } from '../../../../stores/server.ts';
import { useSettingsStore } from '../../../../stores/settings.ts';
import { calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import AppearanceRoute from '../appearance/AppearanceRoute.vue';
import ProjectRoute from './ProjectRoute.vue';

enableAutoUnmount(afterEach);

type YamlField = { field: string; interface?: string; options?: Record<string, unknown>; group?: string } & Record<
	string,
	unknown
>;

const here = dirname(fileURLToPath(import.meta.url));
const SETTINGS_YAML = (
	load(
		readFileSync(join(here, '../../../../../../../directus/packages/system-data/src/fields/settings.yaml'), 'utf8'),
	) as { fields: YamlField[] }
).fields;

/** The fields of the store as /fields returns system fields: the yaml keys under `meta`. */
const SETTINGS_FIELDS = SETTINGS_YAML.map(({ field, ...meta }, sort) => ({
	collection: 'directus_settings',
	field,
	name: field,
	type: Array.isArray(meta['special']) && (meta['special'] as string[]).includes('alias') ? 'alias' : 'string',
	schema: null,
	meta: { collection: 'directus_settings', field, sort, group: null, ...meta },
})) as unknown as Field[];

const GROUPS = ['theming_group', 'ai_group', 'mcp_group'];

type OpenOptions = { answers?: Record<string, unknown>; fields?: Field[]; settings?: Record<string, unknown> };

beforeEach(async () => {
	_resetPasswordPolicies();
	await replaceQueue();
});

let fetch: ReturnType<typeof mockApi>;

async function open(
	component: typeof ProjectRoute,
	{ answers = {}, fields = SETTINGS_FIELDS, settings = {} }: OpenOptions = {},
) {
	fetch = mockApi({
		'PATCH /settings': ({ init }: { init: RequestInit }) =>
			json({ data: { project_name: 'Old', ...JSON.parse(String(init.body)) } }),
		'GET /server/info': { project: {}, websocket: false },
		'GET /auth': [],
		...answers,
	});
	const mounted = await mountLayout(component, {
		beforeMount() {
			const collections = useCollectionsStore();
			collections.collections = [
				collections.prepareCollectionForApp({ collection: 'directus_settings', schema: {}, meta: null } as never),
			];
			useFieldsStore().fields = fields as never;
			useSettingsStore().settings = { id: 1, project_name: 'Old', module_bar: null, ...settings } as never;
			useServerStore().info.websocket = false;
		},
	});
	await flushPromises();
	return mounted;
}

const formFields = (wrapper: Awaited<ReturnType<typeof open>>['wrapper']) =>
	wrapper.findComponent(BoForm).props('fields') as Field[];

describe('ProjectRoute', () => {
	test('every field but the theming, AI and MCP groups and their children', async () => {
		const { wrapper } = await open(ProjectRoute);
		const names = formFields(wrapper).map((field) => field.field);

		const excluded = SETTINGS_YAML.filter((f) => GROUPS.includes(f.field) || GROUPS.includes(f.group ?? '')).map(
			(f) => f.field,
		);
		expect(excluded.length).toBeGreaterThan(5);
		expect(names.some((name) => excluded.includes(name))).toBe(false);
		expect(names).toEqual(expect.arrayContaining(['project_name', 'project_owner', 'module_bar', 'basemaps']));
	});

	test('no Reporting nor Collaborative Editing section (owner 2026-10-28)', async () => {
		const { wrapper } = await open(ProjectRoute);
		const names = formFields(wrapper).map((field) => field.field);

		expect(names.filter((name) => name.startsWith('report') || name.startsWith('collaborative_editing'))).toEqual([]);
		expect(names).toContain('mapbox_key');
	});

	test('save: PATCH /settings with the edited keys only, then the server info reloads', async () => {
		const { wrapper } = await open(ProjectRoute);

		const save = wrapper.get('button[aria-label="Save"]');
		expect(save.attributes('disabled')).toBeDefined();

		wrapper.findComponent(BoForm).vm.$emit('update:modelValue', { project_name: 'New name' });
		await flushPromises();
		await save.trigger('click');
		await flushPromises();

		const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
		expect(JSON.parse(String(patch[1]!.body))).toEqual({ project_name: 'New name' });
		expect(calls(fetch)).toContain('GET /server/info');
		expect(useSettingsStore().settings?.project_name).toBe('New name');
		expect(wrapper.get('button[aria-label="Save"]').attributes('disabled')).toBeDefined();
	});
});

// Backoffice (spec 035, T061, D-218.3, research [Inference] #6): the default password policy is the directus_fields row
// `bo_password_policy` (interface input, half), shown as a select-dropdown of the password policies with allowNone
// in the place of Auth Password Policy, which is hidden (D-219), on either side of the system divider; left out without
// the Password Policies pages, where Auth Password Policy stays.
describe('ProjectRoute: default password policy (spec 035)', () => {
	const ROW = {
		collection: 'directus_settings',
		field: 'bo_password_policy',
		name: 'bo_password_policy',
		type: 'uuid',
		schema: null,
		meta: {
			collection: 'directus_settings',
			field: 'bo_password_policy',
			interface: 'input',
			width: 'half',
			sort: null,
		},
	} as unknown as Field;

	const POLICIES = { 'GET /backoffice/password-policies': [{ id: 'pp-a', name: 'Admins' }] };

	/** The settings fields as /fields answers them: the yaml ones flagged `system` or not, then the Backoffice row. */
	const withRow = (system: boolean): Field[] => [
		...SETTINGS_FIELDS.map((field) => ({ ...field, meta: { ...field.meta!, system } }) as Field),
		ROW,
	];

	test.each([false, true])(
		'system %s: a select-dropdown with the policies in the place of auth_password_policy',
		async (system) => {
			const { wrapper } = await open(ProjectRoute, { answers: POLICIES, fields: withRow(system) });

			const order = [...document.querySelectorAll('[data-field]')].map((el) => el.getAttribute('data-field'));
			expect(order).not.toContain('auth_password_policy');
			expect(order[order.indexOf('auth_login_attempts') - 1]).toBe('bo_password_policy');

			const field = formFields(wrapper).find((f) => f.field === 'bo_password_policy')!;
			expect(field.meta).toMatchObject({
				interface: 'select-dropdown',
				width: 'half',
				options: { choices: [{ text: 'Admins', value: 'pp-a' }], allowNone: true },
			});
			// The interface reads its choices from the overridden meta.options.
			const select = wrapper.findAllComponents(SelectDropdown).find((c) => c.props('choices')?.[0]?.value === 'pp-a');
			expect(select?.props()).toMatchObject({ choices: [{ text: 'Admins', value: 'pp-a' }], allowNone: true });
		},
	);

	test('a stored id of a deleted policy shows empty, not the uuid', async () => {
		await open(ProjectRoute, { answers: POLICIES, fields: withRow(true), settings: { bo_password_policy: 'pp-gone' } });
		const cell = () => document.querySelector('[data-field="bo_password_policy"]')!;
		expect(cell().textContent).not.toContain('pp-gone');
		expect(cell().textContent).toContain(i18n.global.t('select_an_item'));
	});

	test('a stored id of an existing policy shows its name', async () => {
		await open(ProjectRoute, { answers: POLICIES, fields: withRow(true), settings: { bo_password_policy: 'pp-a' } });
		expect(document.querySelector('[data-field="bo_password_policy"]')!.textContent).toContain('Admins');
	});

	test('without the Password Policies pages (probe 404) the field is left out', async () => {
		const { wrapper } = await open(ProjectRoute, { fields: withRow(true) });

		expect(formFields(wrapper).map((f) => f.field)).not.toContain('bo_password_policy');
		expect(document.querySelector('[data-field="bo_password_policy"]')).toBeNull();
		expect(document.querySelector('[data-field="auth_password_policy"]')).not.toBeNull();
	});
});

// Spec 046 (D-252, Q-67): `bo_default_save_action` is the directus_fields row of migration 20261231A; the page puts it
// after Default Language and gives it the note, which the row cannot hold in two languages.
describe('ProjectRoute: default save action (spec 046)', () => {
	const NAME = 'bo_default_save_action';
	const ROW = {
		collection: 'directus_settings',
		field: NAME,
		name: 'Default Save Action',
		type: 'string',
		schema: { is_nullable: true, default_value: null },
		meta: {
			collection: 'directus_settings',
			field: NAME,
			interface: 'select-dropdown',
			options: {
				placeholder: 'Save and Quit',
				allowNone: true,
				choices: [
					{ text: 'Save and Quit', value: 'save-and-quit' },
					{ text: 'Save and Stay', value: 'save-and-stay' },
					{ text: 'Save and Create New', value: 'save-and-create-new' },
				],
			},
			width: 'half',
			note: null,
			sort: null,
		},
	} as unknown as Field;

	/** The fields as /fields answers them: the system ones, then the Backoffice row. */
	const FIELDS = [
		...SETTINGS_FIELDS.map((field) => ({ ...field, meta: { ...field.meta!, system: true } }) as Field),
		ROW,
	];

	const cell = () => document.querySelector<HTMLElement>(`[data-field="${NAME}"]`)!;

	afterEach(() => {
		i18n.global.locale.value = 'en-US';
	});

	test('once, right after Default Language, half width, without a divider before it', async () => {
		await open(ProjectRoute, { fields: FIELDS });

		const order = [...document.querySelectorAll('[data-field]')].map((el) => el.getAttribute('data-field'));
		expect(order.filter((name) => name === NAME)).toHaveLength(1);
		expect(order[order.indexOf('default_language') + 1]).toBe(NAME);
		expect(order).not.toContain('$system_divider');
	});

	test.each([
		['en-US', 'The action the Save button performs by default when editing an item.'],
		['vi-VN', 'Việc nút Lưu làm khi bấm ở trang item.'],
	])('%s: the note is linked to the select (FR-004)', async (locale, text) => {
		await open(ProjectRoute, { fields: FIELDS });
		await setLanguage(locale);
		await flushPromises();

		const control = cell().querySelector('[aria-describedby]')!;
		const note = document.getElementById(control.getAttribute('aria-describedby')!.split(' ')[0]!)!;
		expect(note.textContent).toContain(text);
	});

	test('not chosen: Save and Quit as the placeholder; a chosen one shows its name', async () => {
		await open(ProjectRoute, { fields: FIELDS });
		expect(cell().textContent).toContain('Save and Quit');
	});

	test('an unknown string shows as it is, so it can be replaced', async () => {
		await open(ProjectRoute, { fields: FIELDS, settings: { [NAME]: 'nonsense' } });
		expect(cell().textContent).toContain('nonsense');
	});

	test.each([['save-and-stay'], [null]])('%s: PATCH /settings with this key only (FR-003)', async (value) => {
		const { wrapper } = await open(ProjectRoute, { fields: FIELDS, settings: { [NAME]: 'save-and-create-new' } });

		wrapper
			.findAllComponents(SelectDropdown)
			.find((c) => c.props('choices')?.[1]?.value === 'save-and-stay')!
			.vm.$emit('input', value);
		await flushPromises();
		await wrapper.get('button[aria-label="Save"]').trigger('click');
		await flushPromises();

		const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
		expect(JSON.parse(String(patch[1]!.body))).toEqual({ [NAME]: value });
		expect(useSettingsStore().settings?.[NAME]).toBe(value);
	});

	test('a database without the column: the page as before', async () => {
		const { wrapper } = await open(ProjectRoute);
		expect(formFields(wrapper).map((f) => f.field)).not.toContain(NAME);
		expect(cell()).toBeNull();
	});
});

test('AppearanceRoute: the theming group and its children, without the Directus theme fields (D-168)', async () => {
	const { wrapper } = await open(AppearanceRoute);
	const names = formFields(wrapper).map((field) => field.field);
	const themeFields = ['default_theme_light', 'theme_light_overrides', 'default_theme_dark', 'theme_dark_overrides'];

	expect(names).toEqual(
		SETTINGS_YAML.filter((f) => f.field === 'theming_group' || f.group === 'theming_group')
			.map((f) => f.field)
			.filter((field) => !themeFields.includes(field)),
	);
	expect(names).toEqual(expect.arrayContaining(['project_color', 'default_appearance', 'custom_css']));
	expect(names).not.toEqual(expect.arrayContaining(['default_theme_light']));
});

describe('settings.yaml against the registry (FR-072, FR-076)', () => {
	const fixture = registry as unknown as { interfaces: Record<string, { optionKeys: string[] }> };
	const registered = new Set(getInterfaces().map((inter) => inter.id));
	const visible = SETTINGS_YAML.filter(
		(f) => f.interface && !GROUPS.includes(f.field) && !GROUPS.includes(f.group ?? ''),
	);

	test.each(visible.map((f) => [f.field, f.interface!] as const))('%s: interface %s is registered', (_field, id) => {
		expect(registered.has(id)).toBe(true);
	});

	test('option keys of the non-system interfaces exist in the registry', () => {
		const unknown = visible
			.filter((f) => f.options && !f.interface!.startsWith('system-') && fixture.interfaces[f.interface!])
			.flatMap((f) =>
				Object.keys(f.options!)
					.filter((key) => !fixture.interfaces[f.interface!]!.optionKeys.includes(key))
					.map((key) => `${f.field}.${key}`),
			);

		// `icon` and `title` of mapbox_key are not options of the DR input interface either (the registry fixture
		// is extracted from DR): both apps ignore them.
		expect(unknown).toEqual(['mapbox_key.icon', 'mapbox_key.title']);
	});

	test('public_registration_email_filter is a system-filter on directus_users; report_error_url a display template', () => {
		const filter = SETTINGS_YAML.find((f) => f.field === 'public_registration_email_filter')!;
		expect(filter.interface).toBe('system-filter');
		expect(filter.options).toMatchObject({ collectionName: 'directus_users' });

		const report = SETTINGS_YAML.find((f) => f.field === 'report_error_url')!;
		expect(report.interface).toBe('system-display-template');
	});
});
