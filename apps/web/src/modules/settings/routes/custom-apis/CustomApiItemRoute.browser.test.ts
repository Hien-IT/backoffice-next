// Backoffice (spec 042, T088/T092/T094, recipe Q-60): the Custom API form in chromium: no serious axe violation in light
// and dark (GET form with a parameter and test-run rows, a test-run database error, a POST script with server errors
// and the syntax hint);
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
import { _resetEnvironmentSync } from '../../../../composables/use-environment-sync.ts';
import { resetNotices } from '../../../../composables/use-notices.ts';
import { i18n } from '../../../../lang/index.ts';
import { useUserStore } from '../../../../stores/user.ts';
import '../../../../styles/index.css';
import { json, mockApi } from '../../../../test-utils/fetch.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import CustomApiItemRoute from './CustomApiItemRoute.vue';
import CustomApisRoute from './CustomApisRoute.vue';
import SqlEditor from './components/SqlEditor.vue';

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
	sql: 'insert into orders (note) values (:note) returning id as order_id;\nselect id, note from orders where id = :order_id',
	steps: null,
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
	_resetEnvironmentSync();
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

test('POST script with server errors and a syntax hint: linked to the editor, the summary focused; axe clean in light and dark', async () => {
	const { wrapper } = await open('/settings/custom-apis/+', {
		'POST /backoffice/custom-apis': () =>
			json(
				{
					errors: [
						{ message: 'x', extensions: { code: 'RECORD_NOT_UNIQUE', field: 'path' } },
						{
							message: 'y',
							extensions: { code: 'FAILED_VALIDATION', field: 'sql', type: 'custom_api_sql_kind', path: [1] },
						},
					],
				},
				400,
			),
		'GET /backoffice/sync': { vendor: 'postgres' },
	});

	wrapper
		.findAllComponents(BoSelect)
		.find((c) => c.props('label') === t('custom_api_method'))!
		.vm.$emit('update:modelValue', 'POST');
	await flushPromises();
	wrapper.findComponent(SqlEditor).vm.$emit('update:modelValue', 'delete from t;\nselect a frm t where id = :id');
	wrapper
		.findAllComponents(BoInput)
		.find((c) => c.props('label') === t('custom_api_name'))!
		.vm.$emit('update:modelValue', 'Add');
	wrapper
		.findAllComponents(BoInput)
		.find((c) => c.props('label') === t('custom_api_path'))!
		.vm.$emit('update:modelValue', '/orders');
	await flushPromises();
	await vi.waitUntil(() => document.querySelectorAll('.CodeMirror').length === 1);

	// The parser hint (a warning) is read with the editor; Save stays open.
	const hint = await vi.waitUntil(
		() => [...document.querySelectorAll<HTMLElement>('main [id$="-syntax"]')].find((el) => el.textContent?.trim()),
		{ timeout: 5000 },
	);
	expect(hint.textContent).toMatch(/line 2, column \d+/);
	expect(document.querySelector('.CodeMirror textarea')!.getAttribute('aria-describedby')).toContain(hint.id);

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

	const sql = document.querySelector<HTMLTextAreaElement>('.CodeMirror textarea')!;
	expect(sql.getAttribute('aria-invalid')).toBe('true');
	const sqlError = sql
		.getAttribute('aria-describedby')!
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent);
	expect(sqlError.join(' ')).toContain(
		t('custom_api_statement_error', { n: 1, error: t('custom_api_error_sql_kind') }),
	);

	await bothSchemes();
});

test('list page: axe clean in light and dark', async () => {
	await open('/settings/custom-apis');
	await vi.waitUntil(() => document.querySelectorAll('main tbody tr').length === 2);
	await bothSchemes();
});

test('1024 px: the GET form with test-run rows and the POST form with its script, axe clean in light and dark', async () => {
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
		await vi.waitUntil(() => document.querySelectorAll('.CodeMirror').length === 1);
		await bothSchemes();
	} finally {
		await page.viewport(1440, 900);
	}
});
