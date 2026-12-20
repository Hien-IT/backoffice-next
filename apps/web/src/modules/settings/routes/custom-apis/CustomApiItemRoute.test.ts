// Backoffice (spec 042, T087/T091/T093/T096, contracts/web.md "Form", recipe Q-60): the Custom API form: the five
// cards, POST on create and PATCH on edit with the part of the chosen method, server errors under their control and a
// focused summary, one SQL editor for every method (a script for POST and PATCH since the owner change of 2026-12-21,
// errors named by statement, a syntax hint), deleted policy ids dropped on load, the
// test run, delete, the 503 reason and the Settings not-found page when the probe says no.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoInput from '../../../../components/BoInput.vue';
import BoMultiSelect from '../../../../components/BoMultiSelect.vue';
import BoSelect from '../../../../components/BoSelect.vue';
import { _resetCustomApis } from '../../../../composables/use-custom-apis.ts';
import { _resetEnvironmentSync } from '../../../../composables/use-environment-sync.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useUserStore } from '../../../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import CustomApiItemRoute from './CustomApiItemRoute.vue';
import ParamList from './components/ParamList.vue';
import SqlEditor from './components/SqlEditor.vue';
import TestRunPanel from './components/TestRunPanel.vue';

enableAutoUnmount(afterEach);

const t = (key: string, ...args: unknown[]) => (i18n.global.t as (...a: unknown[]) => string)(key, ...args);

let fetch: ReturnType<typeof mockApi>;

beforeEach(async () => {
	_resetCustomApis();
	_resetEnvironmentSync();
	resetNotices();
	await replaceQueue();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	vi.unstubAllGlobals();
});

const ID = '1d0b1ad3-6a2f-4e57-9a51-8f0bbf3b9a10';
const ENDPOINT = {
	id: ID,
	name: 'Orders',
	method: 'GET',
	path: '/orders/:id',
	status: 'active',
	params: [{ name: 'id', in: 'path', type: 'integer', array: false, required: true }],
	sql: 'select * from orders where id = :id',
	steps: null,
	path_shape: '/orders/:',
	policies: ['p-sales', 'p-gone'],
	row_limit: 100,
	timeout: 5,
};

const routes: RouteRecordRaw[] = [
	{ path: '/settings/custom-apis', name: 'list', component: { render: () => h('p', 'list') } },
	{ path: '/settings/custom-apis/:primaryKey', component: CustomApiItemRoute, props: true },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

async function open(path: string, answers: Record<string, unknown> = {}, probe = 200) {
	fetch = mockApi({
		'GET /backoffice/custom-apis': () => json({ data: [] }, probe),
		[`GET /backoffice/custom-apis/${ID}`]: ENDPOINT,
		'GET /policies': [
			{ id: 'p-public', name: '$t:public_label' },
			{ id: 'p-sales', name: 'Sales' },
		],
		...answers,
	});

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path,
			beforeMount() {
				useUserStore().currentUser = { id: 'u-admin', app_access: true, admin_access: true } as never;
			},
		},
	);
	await flushPromises();
	return mounted;
}

type Wrapper = Awaited<ReturnType<typeof open>>['wrapper'];

const button = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find((el) => el.getAttribute('aria-label') === label)!;
const dialogButton = (label: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
		(b) => b.textContent?.trim() === label,
	)!;
const bodyOf = (method: string, path = '/backoffice/custom-apis') =>
	fetch.mock.calls
		.filter(([input, init]) => init?.method === method && new URL(String(input)).pathname.startsWith(path))
		.map(([, init]) => JSON.parse(String(init!.body)));
const input = (wrapper: Wrapper, label: string) =>
	wrapper.findAllComponents(BoInput).find((c) => c.props('label') === label)!;
const select = (wrapper: Wrapper, label: string) =>
	wrapper.findAllComponents(BoSelect).find((c) => c.props('label') === label)!;

async function save() {
	button(t('save')).click();
	await flushPromises();
	await flushPromises();
}

test('create GET: the five cards, POST with the GET part only, back to the list', async () => {
	const { wrapper, router } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': { id: 'new' },
	});

	const headings = [...document.querySelectorAll('main section h2')].map((el) => el.textContent?.trim());
	expect(headings).toEqual([
		t('custom_api_section_endpoint'),
		t('custom_api_params'),
		t('custom_api_sql'),
		t('custom_api_policies'),
		t('custom_api_test'),
	]);
	expect(document.querySelector('main h1')!.textContent).toContain(t('custom_api_create'));
	expect(document.body.textContent).toContain(t('custom_api_raw_sql_warning'));
	expect(button(t('save')).disabled).toBe(true);
	expect(button(t('delete_label'))).toBeUndefined();

	input(wrapper, t('custom_api_name')).vm.$emit('update:modelValue', 'Report');
	input(wrapper, t('custom_api_path')).vm.$emit('update:modelValue', '/report');
	wrapper.findComponent(SqlEditor).vm.$emit('update:modelValue', 'select 1 as one');
	await flushPromises();
	await save();

	expect(bodyOf('POST')).toEqual([
		{
			name: 'Report',
			method: 'GET',
			path: '/report',
			status: 'active',
			params: [],
			sql: 'select 1 as one',
			policies: [],
			row_limit: 100,
			timeout: 5,
		},
	]);
	expect(router.currentRoute.value.name).toBe('list');
});

test('edit: deleted policy ids are dropped on load; PATCH; method POST shows the script editor with the same SQL', async () => {
	const { wrapper, router } = await open(`/settings/custom-apis/${ID}`, {
		[`PATCH /backoffice/custom-apis/${ID}`]: ENDPOINT,
	});

	expect(document.querySelector('main h1')!.textContent).toContain('Orders');
	expect(wrapper.findComponent(BoMultiSelect).props('modelValue')).toEqual(['p-sales']);
	expect(wrapper.findComponent(BoMultiSelect).props('items')).toEqual([
		{ text: t('public_label'), value: 'p-public' },
		{ text: 'Sales', value: 'p-sales' },
	]);

	select(wrapper, t('custom_api_method')).vm.$emit('update:modelValue', 'POST');
	await flushPromises();
	const editor = wrapper.findComponent(SqlEditor);
	expect(editor.props()).toMatchObject({
		label: t('custom_api_statements'),
		note: t('custom_api_statements_note'),
		modelValue: ENDPOINT.sql,
	});
	expect(wrapper.findComponent(TestRunPanel).exists()).toBe(false);
	expect(document.querySelector('main section:nth-of-type(3) h2')!.textContent).toContain(t('custom_api_statements'));

	select(wrapper, t('custom_api_method')).vm.$emit('update:modelValue', 'GET');
	await flushPromises();
	expect(wrapper.findComponent(SqlEditor).props('label')).toBe(t('custom_api_sql'));

	input(wrapper, t('custom_api_name')).vm.$emit('update:modelValue', 'Orders v2');
	await flushPromises();
	await save();

	const [body] = bodyOf('PATCH');
	expect(body).toMatchObject({ name: 'Orders v2', method: 'GET', sql: ENDPOINT.sql, policies: ['p-sales'] });
	expect(body).not.toHaveProperty('steps');
	expect(body).not.toHaveProperty('path_shape');
	expect(body.id).toBeUndefined();
	expect(router.currentRoute.value.name).toBe('list');
});

test('POST: the script goes in sql; an error of statement n reads "Statement n: ..." under the editor', async () => {
	const { wrapper } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': () =>
			json(
				{
					errors: [
						{
							message: 'x',
							extensions: { code: 'FAILED_VALIDATION', field: 'sql', type: 'custom_api_sql_kind', path: [2] },
						},
					],
				},
				400,
			),
	});

	select(wrapper, t('custom_api_method')).vm.$emit('update:modelValue', 'POST');
	wrapper.findComponent(SqlEditor).vm.$emit('update:modelValue', 'insert into t (a) values (:a); drop table t');
	input(wrapper, t('custom_api_name')).vm.$emit('update:modelValue', 'Add');
	input(wrapper, t('custom_api_path')).vm.$emit('update:modelValue', '/add');
	await flushPromises();
	await save();

	expect(bodyOf('POST')[0]).toMatchObject({ method: 'POST', sql: 'insert into t (a) values (:a); drop table t' });
	expect(wrapper.findComponent(SqlEditor).props('error')).toBe(
		t('custom_api_statement_error', { n: 2, error: t('custom_api_error_sql_kind') }),
	);
});

test('the hint gets the vendor of the sync probe and names a table or column missing from the fields store', async () => {
	const { wrapper } = await open('/settings/custom-apis/+', {
		'GET /backoffice/sync': { vendor: 'postgres' },
	});
	useFieldsStore().fields = [
		{ collection: 'orders', field: 'id', schema: {} },
		{ collection: 'orders', field: 'status', schema: {} },
		{ collection: 'orders', field: 'notes', schema: null },
	] as never;

	const editor = wrapper.findComponent(SqlEditor);
	expect(editor.props('vendor')).toBe('postgres');
	editor.vm.$emit('update:modelValue', 'select id, notes from orders o join items i on i.id = o.id');
	await vi.waitUntil(() => document.body.textContent?.includes(t('custom_api_sql_unknown_names', { names: 'items' })), {
		timeout: 3000,
	});
});

test('a body parameter left when the method goes back to GET is marked under its Location', async () => {
	const { wrapper } = await open('/settings/custom-apis/+');

	select(wrapper, t('custom_api_method')).vm.$emit('update:modelValue', 'POST');
	await flushPromises();
	const params = wrapper.findComponent(ParamList);
	params.vm.$emit('update:modelValue', [{ name: 'a', in: 'body', type: 'string', array: false, required: false }]);
	await flushPromises();
	expect(params.props('errors')).toEqual({});

	select(wrapper, t('custom_api_method')).vm.$emit('update:modelValue', 'GET');
	await flushPromises();
	expect(params.props('errors')).toMatchObject({ 'params.0.in': t('custom_api_error_param_rule') });
});

test('FAILED_VALIDATION and RECORD_NOT_UNIQUE go under their control; the summary gets the focus', async () => {
	const { wrapper, router } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': () =>
			json(
				{
					errors: [
						{ message: 'x', extensions: { code: 'RECORD_NOT_UNIQUE', field: 'path' } },
						{
							message: 'y',
							extensions: {
								code: 'FAILED_VALIDATION',
								field: 'sql',
								type: 'custom_api_sql_forbidden',
								invalid: 'delete',
							},
						},
						{ message: 'z', extensions: { code: 'FAILED_VALIDATION', field: 'timeout', type: 'custom_api_new_rule' } },
					],
				},
				400,
			),
	});

	input(wrapper, t('custom_api_name')).vm.$emit('update:modelValue', 'X');
	await flushPromises();
	await save();

	expect(router.currentRoute.value.fullPath).toBe('/settings/custom-apis/+');
	expect(input(wrapper, t('custom_api_path')).props('error')).toBe(t('custom_api_error_path_unique'));
	expect(wrapper.findComponent(SqlEditor).props('error')).toBe(
		t('custom_api_error_sql_forbidden', { invalid: 'delete' }),
	);
	expect(input(wrapper, t('custom_api_timeout')).props('error')).toBe(
		t('custom_api_error_unknown', { type: 'custom_api_new_rule' }),
	);
	const summary = document.querySelector<HTMLElement>('main .summary')!;
	expect(summary.textContent).toContain(t('custom_api_save_failed'));
	expect(document.activeElement).toBe(summary);
});

test('another error reads in the summary', async () => {
	const { wrapper } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': () =>
			json({ errors: [{ message: 'x', extensions: { code: 'INVALID_PAYLOAD', reason: '"name" is required' } }] }, 400),
	});

	input(wrapper, t('custom_api_path')).vm.$emit('update:modelValue', '/x');
	await flushPromises();
	await save();
	expect(document.querySelector('main .summary')!.textContent).toContain('"name" is required');
});

test('test run: sends the SQL being edited with the parameters and values; rows, then a database error', async () => {
	let answer: Response = json({ data: { rows: [{ id: 7, note: null }], duration_ms: 3, error: null } });
	const { wrapper } = await open(`/settings/custom-apis/${ID}`, {
		'POST /backoffice/custom-apis/test': () => answer,
	});

	const panel = wrapper.findComponent(TestRunPanel);
	panel.findComponent(BoInput).vm.$emit('update:modelValue', '7');
	await flushPromises();
	const run = panel.findAll('button').find((b) => b.text().includes(t('custom_api_test_run')))!;
	await run.trigger('click');
	await flushPromises();

	expect(bodyOf('POST', '/backoffice/custom-apis/test')).toEqual([
		{
			sql: ENDPOINT.sql,
			params: [
				{
					name: 'id',
					in: 'path',
					type: 'integer',
					array: false,
					max_items: null,
					required: true,
					default: null,
					max_length: null,
				},
			],
			values: { id: '7' },
			timeout: 5,
		},
	]);
	expect(panel.get('[role="status"]').text()).toBe(t('custom_api_test_result', { rows: 1, ms: 3 }));
	expect(panel.get('table').text()).toContain('NULL');

	answer = json(
		{
			errors: [
				{ message: 'relation "orderz" does not exist', extensions: { code: 'INVALID_QUERY', database_code: '42P01' } },
			],
		},
		400,
	);
	await run.trigger('click');
	await flushPromises();
	const alert = panel.get('[role="alert"]');
	expect(alert.text()).toContain(t('custom_api_test_error'));
	expect(alert.text()).toContain(t('custom_api_test_code', { code: '42P01' }));
	expect(alert.text()).toContain('relation "orderz" does not exist');
	expect(panel.find('table').exists()).toBe(false);

	// T107: a statement refused by the save checks was reported as "not saved".
	answer = json(
		{
			errors: [
				{ message: 'x', extensions: { code: 'FAILED_VALIDATION', field: 'sql', type: 'custom_api_sql_statement' } },
			],
		},
		400,
	);
	await run.trigger('click');
	await flushPromises();
	expect(panel.get('[role="alert"]').text()).toContain(t('custom_api_test_invalid'));
	expect(panel.text()).not.toContain(t('custom_api_save_failed'));
});

test('delete: the dialog, DELETE, back to the list', async () => {
	const { router } = await open(`/settings/custom-apis/${ID}`, {
		[`DELETE /backoffice/custom-apis/${ID}`]: () => new Response(null, { status: 204 }),
	});

	button(t('delete_label')).click();
	await flushPromises();
	expect(document.querySelector('[role="dialog"]')!.textContent).toContain(t('custom_api_delete_confirm'));
	dialogButton(t('delete_label')).click();
	await flushPromises();
	await flushPromises();

	expect(calls(fetch)).toContain(`DELETE /backoffice/custom-apis/${ID}`);
	expect(router.currentRoute.value.name).toBe('list');
});

test('503: the reason only, no save; probe 404: the Settings not-found page', async () => {
	await open('/settings/custom-apis/+', {}, 503);
	expect(document.body.textContent).toContain(t('custom_api_unsupported'));
	expect(button(t('save'))).toBeUndefined();
	expect(document.querySelector('main section')).toBeNull();
	expect(calls(fetch)).not.toContain('GET /policies?fields=id,name&sort=name&limit=-1');

	_resetCustomApis();
	await open('/settings/custom-apis/+', {}, 404);
	expect(document.querySelector('main section')).toBeNull();
	expect(document.body.textContent).not.toContain(t('custom_api_unsupported'));
});
