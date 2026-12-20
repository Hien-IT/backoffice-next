// Backoffice (spec 042, T088/T092/T094, recipe Q-60): the Custom API form in chromium: no serious axe violation in light
// and dark (GET form with a parameter and test-run rows, a test-run database error, POST steps with server errors);
// the SQL editor is labelled and described (note + leave hint), Esc then Tab leaves it (question 14); a server error is
// linked to its control; the list page with its rows. T111: the GET and POST forms again at 1024 px (contracts/web.md
// "A11y": 768, 1024, 1280 px; E2E covers 768 and 1280).
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { h } from 'vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../../api/sdk.ts';
import BoInput from '../../../../components/BoInput.vue';
import BoSelect from '../../../../components/BoSelect.vue';
import { _resetCustomApis } from '../../../../composables/use-custom-apis.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import CustomApiItemRoute from './CustomApiItemRoute.vue';
import CustomApisRoute from './CustomApisRoute.vue';
import StepList from './components/StepList.vue';

enableAutoUnmount(afterEach);

const t = (key: string, args?: Record<string, unknown>) => i18n.global.t(key, args ?? {});

const ID = '1d0b1ad3-6a2f-4e57-9a51-8f0bbf3b9a10';
const ENDPOINT = {
	id: ID,
	name: 'Orders',
	method: 'GET',
	path: '/orders/:id',
	status: 'active',
	params: [{ name: 'id', in: 'path', type: 'integer', array: false, required: true }],
	sql: 'select id, note, meta from orders where id = :id',
	steps: null,
	policies: ['p-sales'],
	row_limit: 100,
	timeout: 5,
};

const POST_ENDPOINT = {
	id: 'e2',
	name: 'Add order',
	method: 'POST',
	path: '/orders',
	status: 'inactive',
	params: [{ name: 'note', in: 'body', type: 'string', array: false, required: true }],
	sql: null,
	steps: [
		{
			name: 'add',
			sql: 'insert into orders (note) values (:note) returning id',
			min_rows: 1,
			max_rows: 1,
			outputs: ['id'],
		},
		{
			name: 'back',
			sql: 'select id, note from orders where id = :add_id',
			min_rows: null,
			max_rows: null,
			outputs: [],
		},
	],
	policies: [],
	row_limit: 100,
	timeout: 5,
};

const routes: RouteRecordRaw[] = [
	{ path: '/settings/custom-apis', component: CustomApisRoute },
	{ path: '/settings/custom-apis/:primaryKey', component: CustomApiItemRoute, props: true },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

let noTransitions: HTMLStyleElement;

beforeAll(async () => {
	await page.viewport(1440, 900);
	noTransitions = document.head.appendChild(document.createElement('style'));
	noTransitions.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
});

afterAll(() => noTransitions.remove());

beforeEach(async () => {
	_resetCustomApis();
	resetNotices();
	await replaceQueue();
});

afterEach(() => {
	document.documentElement.classList.remove('dark');
	vi.unstubAllGlobals();
});

async function open(path: string, answers: Record<string, unknown> = {}) {
	mockApi({
		'GET /backoffice/custom-apis': [
			{ id: ID, name: 'Orders', method: 'GET', path: '/orders/:id', status: 'active' },
			{ id: 'e2', name: 'Add order', method: 'POST', path: '/orders', status: 'inactive' },
		],
		[`GET /backoffice/custom-apis/${ID}`]: ENDPOINT,
		'GET /policies': [{ id: 'p-sales', name: 'Sales' }],
		...answers,
	});

	const mounted = await mountLayout(
		{ render: () => h(RouterView) },
		{
			routes,
			path,
			beforeMount() {
				useUserStore().currentUser = { id: 'u', app_access: true, admin_access: true } as never;
			},
		},
	);
	await flushPromises();
	await vi.waitUntil(() => document.querySelectorAll('.CodeMirror').length > 0 || !path.includes(ID));
	return mounted;
}

async function violations(): Promise<string[]> {
	const result = await axe.run(document.body, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return result.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.html.slice(0, 160)}`));
}

async function bothSchemes() {
	expect(await violations(), 'light').toEqual([]);
	document.documentElement.classList.add('dark');
	expect(await violations(), 'dark').toEqual([]);
	document.documentElement.classList.remove('dark');
}

const runButton = () =>
	[...document.querySelectorAll<HTMLButtonElement>('main button')].find((b) =>
		b.textContent?.includes(t('custom_api_test_run')),
	)!;

test('GET form with test-run rows: axe clean in light and dark; the SQL editor is labelled and described; Esc then Tab leaves it', async () => {
	await open(`/settings/custom-apis/${ID}`, {
		'POST /backoffice/custom-apis/test': () =>
			json({ data: { rows: [{ id: 7, note: null, meta: { a: 1 } }], duration_ms: 4, error: null } }),
	});

	runButton().focus();
	runButton().click();
	await flushPromises();
	await vi.waitUntil(() => document.querySelector('main table'));
	expect(document.querySelector('main .test-run [role="status"]')!.textContent).toBe(
		t('custom_api_test_result', { rows: 1, ms: 4 }),
	);
	// T107: the loading button dropped the focus to body.
	expect(document.activeElement, 'focus stays on Run').toBe(runButton());
	await bothSchemes();

	const input = document.querySelector<HTMLTextAreaElement>('.CodeMirror textarea')!;
	const label = document.getElementById(input.getAttribute('aria-labelledby')!)!;
	expect(label.textContent).toContain(t('custom_api_sql'));
	const described = input
		.getAttribute('aria-describedby')!
		.split(' ')
		.map((id) => document.getElementById(id)!.textContent!.trim());
	expect(described).toEqual([t('custom_api_sql_note'), t('code_editor_leave_hint')]);

	input.focus();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement, 'a plain Tab indents').toBe(input);
	await userEvent.keyboard('{Escape}');
	await userEvent.tab();
	expect(document.activeElement).not.toBe(input);
	expect(document.activeElement?.closest('.CodeMirror')).toBeNull();
});

test('test-run database error: the code and the message in an alert; axe clean in light and dark', async () => {
	await open(`/settings/custom-apis/${ID}`, {
		'POST /backoffice/custom-apis/test': () =>
			json(
				{
					errors: [
						{
							message: 'relation "orderz" does not exist',
							extensions: { code: 'INVALID_QUERY', database_code: '42P01' },
						},
					],
				},
				400,
			),
	});

	runButton().click();
	await flushPromises();
	const alert = await vi.waitUntil(() => document.querySelector('main [role="alert"]'));
	expect(alert.textContent).toContain(t('custom_api_test_code', { code: '42P01' }));
	expect(document.activeElement).not.toBe(alert);
	await bothSchemes();
});

test('POST steps with server errors: linked to their controls, the summary focused; axe clean in light and dark', async () => {
	const { wrapper } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': () =>
			json(
				{
					errors: [
						{ message: 'x', extensions: { code: 'RECORD_NOT_UNIQUE', field: 'path' } },
						{
							message: 'y',
							extensions: { code: 'FAILED_VALIDATION', field: 'steps.0.sql', type: 'custom_api_sql_kind' },
						},
					],
				},
				400,
			),
	});

	wrapper
		.findAllComponents(BoSelect)
		.find((c) => c.props('label') === t('custom_api_method'))!
		.vm.$emit('update:modelValue', 'POST');
	await flushPromises();
	wrapper.findComponent(StepList).vm.$emit('update:modelValue', [
		{ name: 'add', sql: 'delete from t', min_rows: 0, max_rows: 1, outputs: ['id'] },
		{ name: 'back', sql: 'select a from t where id = :add_id', min_rows: null, max_rows: null, outputs: [] },
	]);
	wrapper
		.findAllComponents(BoInput)
		.find((c) => c.props('label') === t('custom_api_name'))!
		.vm.$emit('update:modelValue', 'Add');
	wrapper
		.findAllComponents(BoInput)
		.find((c) => c.props('label') === t('custom_api_path'))!
		.vm.$emit('update:modelValue', '/orders');
	await flushPromises();
	await vi.waitUntil(() => document.querySelectorAll('.CodeMirror').length === 2);

	document.querySelector<HTMLButtonElement>(`button[aria-label="${t('save')}"]`)!.click();
	await flushPromises();
	await flushPromises();

	const summary = document.querySelector<HTMLElement>('main .summary')!;
	expect(document.activeElement).toBe(summary);

	const path = [...document.querySelectorAll<HTMLInputElement>('main input')].find((i) => i.value === '/orders')!;
	expect(path.getAttribute('aria-invalid')).toBe('true');
	const pathError = path
		.getAttribute('aria-describedby')!
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent);
	expect(pathError.join(' ')).toContain(t('custom_api_error_path_unique'));

	const stepSql = document.querySelectorAll<HTMLTextAreaElement>('.CodeMirror textarea')[0]!;
	expect(stepSql.getAttribute('aria-invalid')).toBe('true');
	const stepError = stepSql
		.getAttribute('aria-describedby')!
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent);
	expect(stepError.join(' ')).toContain(t('custom_api_error_sql_kind'));

	await bothSchemes();
});

test('list page: axe clean in light and dark', async () => {
	await open('/settings/custom-apis');
	await vi.waitUntil(() => document.querySelectorAll('main tbody tr').length === 2);
	await bothSchemes();
});

test('1024 px: the GET form with test-run rows and the POST form with steps, axe clean in light and dark', async () => {
	await page.viewport(1024, 768);
	expect(window.innerWidth).toBe(1024);
	try {
		const get = await open(`/settings/custom-apis/${ID}`, {
			'POST /backoffice/custom-apis/test': () =>
				json({ data: { rows: [{ id: 7, note: null, meta: { a: 1 } }], duration_ms: 4, error: null } }),
		});
		runButton().click();
		await flushPromises();
		await vi.waitUntil(() => document.querySelector('main table'));
		await bothSchemes();
		get.wrapper.unmount();

		await open('/settings/custom-apis/e2', { 'GET /backoffice/custom-apis/e2': POST_ENDPOINT });
		await vi.waitUntil(() => document.querySelectorAll('.CodeMirror').length === 2);
		await bothSchemes();
	} finally {
		await page.viewport(1440, 900);
	}
});
