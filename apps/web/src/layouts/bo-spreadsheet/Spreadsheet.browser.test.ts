// Spec 043 (T060, T061, T072): the Spreadsheet layout in chromium: roles and names, keys, each interface, marks and
// errors, Save and Discard, new rows, focus, select mode, 768 px, axe and the UI invariants in light and dark.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import '../../styles/index.css';
import { assertOnlyKnownRequests, calls, mockFixtureApi } from '../../test-utils/fetch.ts';
import { animationsDone, clippedLayers } from '../../test-utils/ui-invariants.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { FIELDS, ROWS, spreadsheetSnapshot } from './fixtures.ts';
import spreadsheet from './index.ts';

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;
let writes: { method: string; body: any }[];
let patch: () => Response | Promise<Response>;

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function hydrate(meta: Parameters<typeof spreadsheetSnapshot>[1] = {}) {
	vi.unstubAllGlobals();
	await replaceQueue();
	setActivePinia(createPinia());
	writes = [];
	patch = () => json({ data: [] });

	const answer =
		(method: string, response: () => Response | Promise<Response>) =>
		({ init }: { init: RequestInit }) => {
			writes.push({ method, body: JSON.parse(String(init.body)) });
			return response();
		};

	fetch = mockFixtureApi(spreadsheetSnapshot(ROWS, meta), {
		answers: {
			'POST /items/bo_content': answer('POST', () => json({ data: [] })),
			'PATCH /items/bo_content': answer('PATCH', () => patch()),
		} as any,
	});

	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
}

beforeEach(async () => {
	await page.viewport(1280, 800);
	await hydrate();
});

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	document.documentElement.classList.remove('dark');
});

async function mountGrid(
	props: Record<string, unknown> = {},
	rows = 4,
	height = 'h-150',
	fields = FIELDS,
	layoutOptions: Record<string, any> | null = null,
) {
	const options = ref(layoutOptions);
	const query = ref<Record<string, any> | null>({ fields, sort: ['id'], page: 1, limit: 25 });
	const selection = ref<(string | number)[]>([]);
	let state: Record<string, any> = {};
	const Wrapper = createLayoutWrapper(spreadsheet);

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection: 'bo_content',
					showSelect: 'multiple',
					...props,
					layoutOptions: options.value,
					layoutQuery: query.value,
					selection: selection.value,
					'onUpdate:layoutOptions': (value: any) => (options.value = value),
					'onUpdate:layoutQuery': (value: any) => (query.value = value),
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{
					default: ({ layoutState }: { layoutState: Record<string, any> }) => (
						(state = layoutState),
						h('main', { class: `flex ${height} flex-col p-6 bg-white dark:bg-gray-900` }, [
							h('button', { id: 'before' }, 'Before'),
							h('div', { class: 'min-h-0 flex-1' }, [
								h(spreadsheet.component as any, layoutState, {
									'no-items': () => h('p', 'NO ITEMS'),
									'no-results': () => h('p', 'NO RESULTS'),
								}),
							]),
							h('button', { id: 'after' }, 'After'),
						])
					),
				},
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	const wrapper = mount(Harness, { global: { plugins: [router, i18n] }, attachTo: document.body });
	await vi.waitFor(() => expect(document.querySelectorAll('tbody tr')).toHaveLength(rows), { timeout: 5000 });
	return { wrapper, router, options, query, selection, state: () => state };
}

const tableRows = () => [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')];
const cell = (index: number, field: string) =>
	tableRows().at(index)!.querySelector<HTMLElement>(`[data-grid-col="${field}"]`)!;
const editor = () => document.querySelector<HTMLElement>('[data-grid-editor]');
const control = () => editor()!.querySelector<HTMLElement>('input, textarea, button')!;
const popup = () => document.querySelector('[data-reka-popper-content-wrapper]');
const status = () => document.querySelector<HTMLElement>('[role="status"]')!;
const button = (name: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find((element) =>
		(element.getAttribute('aria-label') ?? element.textContent!.trim()).includes(name),
	)!;
const active = () => (document.activeElement as HTMLElement).dataset['gridCol'];
const focused = (element: () => Element | null) => vi.waitFor(() => expect(document.activeElement).toBe(element()));

async function open(index: number, field: string, key = '{Enter}') {
	cell(index, field).focus();
	await userEvent.keyboard(key);
	await vi.waitFor(() => expect(editor()).not.toBeNull());
	await vi.waitFor(() => expect(editor()!.contains(document.activeElement)).toBe(true));
}

async function type(index: number, field: string, text: string) {
	await open(index, field);
	await userEvent.keyboard(`{Control>}a{/Control}{Meta>}a{/Meta}${text}{Enter}`);
	await vi.waitFor(() => expect(editor()).toBeNull());
}

async function expectNoViolations() {
	await animationsDone();
	const { violations } = await axe.run({
		include: document.body,
		// The handle of a table that is not sorted by hand: a control that is off, as in the tabular layout.
		exclude: '.drag-handle',
	});
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' ')}`)).toEqual([]);
}

describe('the grid', () => {
	test('role, names, read only cells, one tab stop, the hint', async () => {
		await mountGrid();
		const table = document.querySelector('table')!;
		expect(table.getAttribute('role')).toBe('grid');
		expect(document.getElementById(table.getAttribute('aria-describedby')!)!.textContent).toBe(
			i18n.global.t('spreadsheet_edit_hint'),
		);
		expect(cell(0, 'title').textContent).toContain('Title:');
		expect(cell(0, 'title').getAttribute('aria-readonly')).toBe('false');
		expect(cell(0, 'author').getAttribute('aria-readonly')).toBe('true');
		expect(document.querySelectorAll('tbody [tabindex="0"]')).toHaveLength(1);
		expect(cell(0, 'title').tabIndex).toBe(0);
		expect(cell(-1, 'title').textContent).toContain(i18n.global.t('spreadsheet_new_row'));
	});

	test('arrows, Home and End; Tab leaves the grid; a click on the row opens nothing', async () => {
		const { router } = await mountGrid();
		cell(0, 'title').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe('status');
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(cell(1, 'status'));
		await userEvent.keyboard('{End}');
		expect(active()).toBe('$open');
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		// The empty row has no link: its last cell stands in.
		expect(document.activeElement).toBe(cell(3, 'author'));
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(cell(3, 'author'));
		await userEvent.keyboard('{Home}');
		expect(document.activeElement).toBe(cell(3, 'title'));
		await userEvent.keyboard('{ArrowUp}{Home}');
		expect(active()).toBe('$select');
		expect(document.querySelectorAll('tbody [tabindex="0"]')).toHaveLength(1);

		await userEvent.tab();
		expect(document.querySelector('tbody')!.contains(document.activeElement)).toBe(false);
		await userEvent.tab({ shift: true });
		expect(active()).toBe('$select');

		await userEvent.click(cell(0, 'title'));
		expect(router.currentRoute.value.path).toBe('/');
		expect(editor()).toBeNull();
	});

	test('rows of 43 px, also with an open editor', async () => {
		await mountGrid();
		const height = tableRows()[0]!.getBoundingClientRect().height;
		expect(height).toBeGreaterThanOrEqual(43);
		await open(0, 'title');
		expect(tableRows()[0]!.getBoundingClientRect().height).toBe(height);
	});

	test('the editor of the last row ends with the row, so that no scrollbar appears', async () => {
		await mountGrid();
		await open(3, 'title');
		const bottom = (element: Element) => element.getBoundingClientRect().bottom;
		expect(bottom(editor()!)).toBeLessThanOrEqual(bottom(cell(3, 'title')));
	});

	test('Enter on the link opens the item', async () => {
		const { router } = await mountGrid();
		cell(1, '$open').focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/content/bo_content/2'));
	});

	test('select mode: the tabular layout, a click selects', async () => {
		await mountGrid({ selectMode: true }, 3);
		expect(document.querySelector('[role="grid"]')).toBeNull();
		expect(document.querySelector('[data-grid-col]')).toBeNull();
		expect(tableRows()[0]!.tabIndex).toBe(0);
	});

	test('select all takes the items only', async () => {
		const { selection } = await mountGrid();
		document.querySelector<HTMLElement>('thead [role="checkbox"]')!.click();
		await vi.waitFor(() => expect(selection.value).toEqual([1, 2, 3]));
		expect(document.querySelector('thead [role="checkbox"]')!.getAttribute('aria-checked')).toBe('true');
		expect(cell(-1, '$select')).toBeNull();
	});
});

describe('editing', () => {
	test.each(['{Enter}', '{F2}'])('%s edits; Enter keeps and marks, Esc cancels', async (key) => {
		await mountGrid();
		await open(0, 'title', key);
		expect((control() as HTMLInputElement).value).toBe('Item 1');
		expect(editor()!.querySelector('label')!.textContent).toBe('Title');
		await userEvent.keyboard('Changed{Enter}');
		await focused(() => cell(0, 'title'));
		expect(cell(0, 'title').textContent).toContain('Changed');
		expect(cell(0, 'title').querySelector('[data-changed]')).not.toBeNull();
		expect(cell(0, 'title').textContent).toContain(i18n.global.t('spreadsheet_cell_changed'));
		expect(status().textContent).toContain('1 unsaved');

		await open(1, 'title');
		await userEvent.keyboard('Nope{Escape}');
		await focused(() => cell(1, 'title'));
		expect(cell(1, 'title').textContent).toContain('Item 2');
	});

	test('a double click edits; a read only cell stays closed', async () => {
		await mountGrid();
		await userEvent.dblClick(cell(0, 'title'));
		await vi.waitFor(() => expect(editor()).not.toBeNull());
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(editor()).toBeNull());
		await userEvent.dblClick(cell(0, 'author'));
		cell(0, 'author').focus();
		await userEvent.keyboard('{Enter}{F2}');
		expect(editor()).toBeNull();
	});

	test('Tab keeps and goes on to the next cell that can be edited, over the read only one', async () => {
		await mountGrid();
		await open(0, 'date_published');
		await userEvent.keyboard('{Tab}');
		await vi.waitFor(() => expect(cell(1, 'title').querySelector('[data-grid-editor]')).not.toBeNull());
		await userEvent.keyboard('Second{Shift>}{Tab}{/Shift}');
		await vi.waitFor(() => expect(cell(0, 'date_published').querySelector('[data-grid-editor]')).not.toBeNull());
		expect(cell(1, 'title').textContent).toContain('Second');
	});

	test('number: read as a number, text the input cannot read keeps the editor open', async () => {
		const { state } = await mountGrid();
		await type(0, 'amount', '15');
		expect(state()['edits']).toEqual({ 1: { amount: 15 } });
		await type(0, 'amount', '10');
		expect(state()['edits']).toEqual({});

		await open(0, 'amount');
		await userEvent.keyboard('-{Enter}');
		expect(editor()).not.toBeNull();
		await userEvent.keyboard('{Escape}');
	});

	test('boolean: Space toggles', async () => {
		const { state } = await mountGrid();
		await open(0, 'active');
		await userEvent.keyboard(' ');
		await vi.waitFor(() => expect(state()['editing'].value).toBe(true));
		await userEvent.keyboard('{Enter}');
		await focused(() => cell(0, 'active'));
		expect(state()['edits']).toEqual({ 1: { active: true } });
	});

	test('list: the first Esc closes the list, the next one the editor; a choice is kept', async () => {
		const { state } = await mountGrid();
		await open(0, 'status');
		await userEvent.keyboard(' ');
		await vi.waitFor(() => expect(popup()).not.toBeNull());
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(popup()).toBeNull());
		expect(editor()).not.toBeNull();

		await userEvent.keyboard(' ');
		await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull());
		const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
			(element) => element.getAttribute('aria-selected') !== 'true',
		)!;
		await userEvent.click(option);
		await vi.waitFor(() => expect(popup()).toBeNull());
		await vi.waitFor(() => expect(state()['editing'].touched).toBe(true));
		control().focus();
		await userEvent.keyboard('{Tab}');
		await vi.waitFor(() => expect(Object.keys(state()['edits'][1])).toEqual(['status']));
	});

	test('date: the picker closes first, then the editor', async () => {
		await mountGrid();
		await open(0, 'date_published');
		await userEvent.click(control());
		await vi.waitFor(() => expect(popup()).not.toBeNull());
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(popup()).toBeNull());
		expect(editor()).not.toBeNull();
		control().focus();
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(editor()).toBeNull());
	});

	test('several lines: Shift+Enter adds one, Enter keeps', async () => {
		const { state, query } = await mountGrid();
		query.value = { ...query.value, fields: [...FIELDS, 'body'] };
		await vi.waitFor(() => expect(cell(0, 'body')).not.toBeNull());
		await open(0, 'body');
		await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
		expect(editor()).not.toBeNull();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(editor()).toBeNull());
		expect(state()['edits'][1].body).toContain('\n');
	});

	test('a click elsewhere keeps the value; select all in the editor selects its text only', async () => {
		const { state, selection } = await mountGrid();
		await open(0, 'title');
		await userEvent.keyboard('{Control>}a{/Control}{Meta>}a{/Meta}');
		expect(selection.value).toEqual([]);
		await userEvent.keyboard('Kept');
		await userEvent.click(cell(2, 'title'));
		await vi.waitFor(() => expect(editor()).toBeNull());
		expect(state()['edits']).toEqual({ 1: { title: 'Kept' } });
	});
});

describe('save and discard', () => {
	test('Save sends the changes, the bar goes and the focus is back in the grid', async () => {
		await mountGrid();
		expect(button('Save Changes')).toBeUndefined();
		await type(1, 'title', 'Two');
		button('Save Changes').click();
		await vi.waitFor(() => expect(writes).toEqual([{ method: 'PATCH', body: [{ id: 2, title: 'Two' }] }]));
		await vi.waitFor(() => expect(button('Save Changes')).toBeUndefined());
		await focused(() => cell(1, 'title'));
		expect(status()).not.toBeNull();
	});

	test('an error: the notice takes the focus, the button leads to the cell, the cell names its error', async () => {
		await mountGrid();
		await type(1, 'title', 'Same');

		patch = () =>
			json(
				{ errors: [{ message: 'x', extensions: { code: 'RECORD_NOT_UNIQUE', field: 'title', value: 'Same' } }] },
				400,
			);

		button('Save Changes').click();
		const alert = await vi.waitFor(() => {
			const element = document.querySelector<HTMLElement>('[role="alert"]');
			expect(element).not.toBeNull();
			return element!;
		});
		await focused(() => alert);
		button(i18n.global.t('spreadsheet_go_to_error')).click();
		await focused(() => cell(1, 'title'));
		expect(cell(1, 'title').getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById(cell(1, 'title').getAttribute('aria-describedby')!)!.textContent).toBe(
			'Value has to be unique',
		);

		await expectNoViolations();
		await open(1, 'title');
		expect(control().getAttribute('aria-invalid')).toBe('true');
		expect(editor()!.textContent).toContain('Value has to be unique');
	});

	test('Discard asks; the default keeps the changes and the focus returns', async () => {
		const { state } = await mountGrid();
		await type(0, 'title', 'One');
		const discard = button(i18n.global.t('spreadsheet_cancel'));
		await userEvent.click(discard);
		await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
		await focused(() => discard);
		expect(state()['changeCount']).toBe(1);

		await userEvent.click(discard);
		await vi.waitFor(() => expect(button('Discard Changes')).toBeDefined());
		await animationsDone();
		await userEvent.click(button('Discard Changes'));
		await vi.waitFor(() => expect(state()['changeCount']).toBe(0));
		await focused(() => cell(0, 'title'));
		expect(cell(0, 'title').textContent).toContain('Item 1');
	});

	test('sort, page and rows per page ask first; a column without changes goes at once', async () => {
		const { state, query } = await mountGrid();
		await type(0, 'title', 'One');

		const attempt = async (action: () => void) => {
			action();
			await vi.waitFor(() => expect(state()['confirmOpen']).toBe(true));
			state()['answerDiscard'](false);
			await vi.waitFor(() => expect(state()['confirmOpen']).toBe(false));
		};

		const component = tabularProps();
		await attempt(() => component['onSortChange']({ by: 'title', desc: false }));
		await attempt(() => component['toPage'](2));
		await attempt(() => component['onUpdate:limit'](50));
		await attempt(() => component['onUpdate:fields'](FIELDS.filter((field) => field !== 'title')));
		expect(query.value).toMatchObject({ sort: ['id'], page: 1, limit: 25, fields: FIELDS });

		component['onUpdate:fields'](FIELDS.filter((field) => field !== 'author'));
		await vi.waitFor(() => expect(query.value!['fields']).not.toContain('author'));
		expect(state()['changeCount']).toBe(1);
	});
});

describe('new rows', () => {
	test('typing in the last row adds a row and another empty one; the button removes it', async () => {
		const { state } = await mountGrid();
		expect(cell(-1, 'title').textContent).toContain('Add Item');
		await type(3, 'title', 'Fresh');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
		await focused(() => cell(3, 'title'));
		expect(tableRows()[3]!.textContent).toContain(i18n.global.t('spreadsheet_new'));

		cell(3, '$open').click();
		await vi.waitFor(() => expect(tableRows()).toHaveLength(4));
		expect(state()['hasEdits']).toBe(false);
		await focused(() => cell(3, 'title'));
	});

	test.each(['the label', 'the plus icon', 'a date cell', 'a cell that cannot be edited'])(
		'"Add Item": a click on %s opens the first text cell',
		async (target) => {
			await mountGrid({}, 4, 'h-150', ['author', 'date_published', 'title']);
			const row = tableRows().at(-1)!;
			expect(row.textContent).toContain('Add Item');
			await userEvent.click(
				{
					'the label': row.querySelector('[data-add-row]')!,
					'the plus icon': row.cells[0]!,
					'a date cell': cell(-1, 'date_published'),
					'a cell that cannot be edited': cell(-1, 'author'),
				}[target]!,
			);
			await vi.waitFor(() => expect(cell(-1, 'title').contains(document.activeElement)).toBe(true));
			expect(row.querySelector('[data-add-row]')).toBeNull();
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(row.querySelector('[data-add-row]')).not.toBeNull());
		},
	);

	test('"Add Item" being edited: a click on another cell opens that one, or none when it cannot be edited', async () => {
		await mountGrid();
		await userEvent.click(cell(3, 'title'));
		await vi.waitFor(() => expect(cell(3, 'title').contains(document.activeElement)).toBe(true));

		for (const field of ['amount', 'date_published']) {
			await userEvent.click(cell(3, field));
			await vi.waitFor(() => expect(cell(3, field).contains(editor())).toBe(true));
			await vi.waitFor(() => expect(editor()!.contains(document.activeElement)).toBe(true));
		}

		// The open editor is wider than its cell: the end of the next one is free.
		await userEvent.click(cell(3, 'author'), { position: { x: 130, y: 20 } });
		await vi.waitFor(() => expect(tableRows()[3]!.textContent).toContain('Add Item'));
		expect(editor()).toBeNull();
		expect(tableRows()).toHaveLength(4);
	});

	test('one click edits a cell of a row that was added', async () => {
		await mountGrid();
		await userEvent.click(cell(3, 'title'));
		await vi.waitFor(() => expect(cell(3, 'title').contains(document.activeElement)).toBe(true));
		await userEvent.keyboard('Fresh{Enter}');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
		expect(cell(3, 'title').textContent).toContain('Fresh');

		await userEvent.click(cell(3, 'amount'));
		await vi.waitFor(() => expect(cell(3, 'amount').contains(document.activeElement)).toBe(true));
	});

	test('typing in a cell of a new row enters the text, first character included; not in an item', async () => {
		await mountGrid();
		cell(3, 'title').focus();
		await userEvent.keyboard('Fresh{Enter}');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
		expect(cell(3, 'title').textContent).toContain('Fresh');

		cell(0, 'title').focus();
		await userEvent.keyboard('x');
		expect(editor()).toBeNull();
	});

	test('"Add Item" by keyboard: Enter or typing in its cell opens the first text cell', async () => {
		await mountGrid({}, 4, 'h-150', ['author', 'date_published', 'title']);
		expect(cell(-1, 'author').hasAttribute('aria-readonly')).toBe(false);
		await open(3, 'author');
		expect(cell(3, 'title').contains(editor())).toBe(true);
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(editor()).toBeNull());

		cell(3, 'author').focus();
		await userEvent.keyboard('Fresh{Enter}');
		await vi.waitFor(() => expect(tableRows()).toHaveLength(5));
		expect(cell(3, 'title').textContent).toContain('Fresh');
	});

	test('a required field that is no column: the row names it', async () => {
		await hydrate({ code: { required: true } });
		await mountGrid();
		await type(3, 'title', 'Fresh');
		button('Save Changes').click();
		await vi.waitFor(() => expect(cell(3, 'title').getAttribute('aria-invalid')).toBe('true'));
		expect(cell(3, 'title').textContent).toContain('Code is required');
		expect(writes).toEqual([]);
	});
});

test('the Save bar stays in view while the rows scroll', async () => {
	await page.viewport(1280, 420);
	await mountGrid({}, 4, 'h-80');
	await type(0, 'title', 'One');
	const bar = status().parentElement!;
	const top = bar.getBoundingClientRect().top;
	const scroller = document.querySelector('[data-fixed-header]')!;
	scroller.scrollTop = 500;
	await new Promise((resolve) => requestAnimationFrame(resolve));
	expect(bar.getBoundingClientRect().top).toBe(top);
	const header = document.querySelector('thead')!.getBoundingClientRect();
	expect(header.top).toBeGreaterThanOrEqual(bar.getBoundingClientRect().bottom);
});

test('768 px: the page does not scroll sideways, a cell reached by the keys is in view', async () => {
	await page.viewport(768, 800);
	await mountGrid();
	expect(document.documentElement.scrollWidth).toBe(768);
	cell(0, 'title').focus();
	await userEvent.keyboard('{End}');
	const { left, right } = document.activeElement!.getBoundingClientRect();
	expect(left).toBeGreaterThanOrEqual(0);
	expect(right).toBeLessThanOrEqual(768);
});

describe('pinned columns (D-241)', () => {
	const scroller = () => document.querySelector<HTMLElement>('[data-fixed-header]')!;
	const box = (element: Element) => element.getBoundingClientRect();
	/** What is drawn in the middle of the height of a cell, `x` px from its start. */
	const at = (element: Element, x: number) =>
		document.elementFromPoint(box(element).left + x, box(element).top + box(element).height / 2);

	async function mountPinned() {
		await page.viewport(768, 800);
		// Shown: amount, active, title, status, date_published, author.
		await mountGrid({}, 4, 'h-150', FIELDS, { pinned: ['amount', 'active'], widths: { amount: 100, active: 100 } });
		expect(
			[...tableRows()[0]!.querySelectorAll('td[data-grid-col]')].map((td) => (td as HTMLElement).dataset['gridCol']),
		).toEqual(['amount', 'active', 'title', 'status', 'date_published', 'author']);
	}

	test('the keys and Tab bring a cell out from under them; moving in them scrolls nothing', async () => {
		await mountPinned();
		const edge = () => box(cell(0, 'active')).right;
		const end = () => (scroller().scrollLeft = scroller().scrollWidth);

		end();
		expect(box(cell(0, 'title')).left).toBeLessThan(edge());
		cell(0, 'active').focus();
		const scrolled = scroller().scrollLeft;
		await userEvent.keyboard('{ArrowDown}{ArrowLeft}{ArrowUp}{ArrowRight}');
		expect(active()).toBe('active');
		expect(scroller().scrollLeft).toBe(scrolled);

		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe('title');
		await vi.waitFor(() => expect(box(cell(0, 'title')).left).toBeGreaterThanOrEqual(edge()));

		// Tab from an open editor to the next cell that can be edited.
		await open(0, 'active');
		end();
		await userEvent.keyboard('{Tab}');
		await vi.waitFor(() => expect(cell(0, 'title').contains(document.activeElement)).toBe(true));
		await vi.waitFor(() => expect(box(editor()!).left).toBeGreaterThanOrEqual(edge()));
	});

	test('an editor wider than its cell is over the next pinned cell; one that scrolls away is under them', async () => {
		await mountPinned();
		await open(0, 'amount');
		expect(box(editor()!).width).toBeGreaterThan(box(cell(0, 'amount')).width + 50);
		expect(editor()!.contains(at(cell(0, 'active'), 50))).toBe(true);
		await userEvent.keyboard('{Escape}');

		await open(1, 'title');
		scroller().scrollLeft = 100;
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(cell(1, 'active').contains(at(cell(1, 'active'), 80))).toBe(true);
		await userEvent.keyboard('{Escape}');
	});

	test('"Add Item" is in the first shown column, over the pinned cell after it, and opens the first text cell', async () => {
		await mountPinned();
		const label = tableRows().at(-1)!.querySelector('[data-add-row]')!;
		expect(cell(-1, 'amount').contains(label)).toBe(true);
		await userEvent.click(label);
		await vi.waitFor(() => expect(cell(-1, 'amount').contains(document.activeElement)).toBe(true));
	});

	test.each([[['amount']], [['amount', 'active']]])(
		'"Add Item" is not cut by a pinned column narrower than its text (%s)',
		async (pinned) => {
			await page.viewport(768, 800);
			await mountGrid({}, 4, 'h-150', FIELDS, { pinned, widths: { amount: 48, active: 100 } });
			const label = tableRows().at(-1)!.querySelector('[data-add-row]')!;
			expect(cell(-1, 'amount').contains(label)).toBe(true);
			expect(box(label).right).toBeGreaterThan(box(cell(-1, 'amount')).right + 10);
			expect(label.contains(at(label, box(label).width - 4))).toBe(true);
		},
	);
});

test.each(['light', 'dark'])('%s: axe on the grid, with changes, an open editor and an open list', async (scheme) => {
	document.documentElement.classList.toggle('dark', scheme === 'dark');
	await mountGrid();
	await expectNoViolations();
	await type(0, 'title', 'One');
	await type(3, 'title', 'Fresh');
	await expectNoViolations();
	await open(1, 'title');
	await expectNoViolations();
	await userEvent.keyboard('{Escape}');
	await open(1, 'status');
	await userEvent.keyboard(' ');
	await vi.waitFor(() => expect(popup()).not.toBeNull());
	await animationsDone();
	expect(clippedLayers()).toEqual([]);
});

/** The listeners the layout hands to the tabular component. */
function tabularProps(): Record<string, any> {
	const element = document.querySelector('[data-layout="bo-spreadsheet"] table')!.closest('.flex.h-full.min-h-0')!;
	let instance = (element as any).__vueParentComponent;
	while (instance && !instance.vnode.props?.onSortChange) instance = instance.parent;
	return instance.vnode.props;
}
