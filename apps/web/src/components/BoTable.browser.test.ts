import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { i18n } from '../lang/index.ts';
import '../styles/index.css';
import BoTable, { type BoTableColumn } from './BoTable.vue';

// Manual sort with a real mouse drag of the row handle (v-table: vuedraggable, handle `.drag-handle`, force-fallback).
enableAutoUnmount(afterEach);

type Row = { id: number; name: string };

const Harness = defineComponent(() => {
	const rows = ref<Row[]>([
		{ id: 1, name: 'Alpha' },
		{ id: 2, name: 'Beta' },
		{ id: 3, name: 'Gamma' },
	]);

	return () =>
		h(BoTable, {
			columns: [{ key: 'name', label: 'Name' }],
			rows: rows.value,
			showManualSort: true,
			manualSortKey: 'sort',
			sort: { by: 'sort', desc: false },
			'onUpdate:rows': (next: Record<string, any>[]) => (rows.value = next as Row[]),
		});
});

const names = () => [...document.querySelectorAll('tbody tr')].map((tr) => tr.querySelectorAll('td')[1]?.textContent);

test('dragging a row handle below another row reorders the rows', async () => {
	mount(Harness, { global: { plugins: [i18n] }, attachTo: document.body });

	const handles = document.querySelectorAll<HTMLElement>('.drag-handle');
	const rows = document.querySelectorAll<HTMLElement>('tbody tr');

	// Sortable's fallback drag: pointerdown on the handle, pointer moves on the document in steps, mouseup drops.
	const start = handles[0]!.getBoundingClientRect();
	const end = rows[2]!.getBoundingClientRect();
	const x = start.left + start.width / 2;
	const pointer = (type: string, target: EventTarget, y: number) =>
		target.dispatchEvent(
			new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }),
		);

	pointer('pointerdown', handles[0]!, start.top + start.height / 2);

	for (let step = 1; step <= 10; step++) {
		const y = start.top + ((end.bottom - 4 - start.top) * step) / 10;
		pointer('pointermove', document, y);
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}

	document.dispatchEvent(
		new MouseEvent('mouseup', { bubbles: true, cancelable: true, clientX: x, clientY: end.bottom - 4 }),
	);

	await vi.waitFor(() => expect(names()).toEqual(['Beta', 'Gamma', 'Alpha']));
});

/* 014 (T034): optional props of the Q-2 recipe. */

const COLUMNS: BoTableColumn[] = [
	{ key: 'name', label: 'Name' },
	{ key: 'city', label: 'City', description: 'Author -> City' },
	{ key: 'age', label: 'Age', align: 'right' },
];

const ROWS = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, name: `Row ${i + 1}`, city: 'Hanoi', age: i }));

function mountTable(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
	return mount(BoTable, {
		props: { columns: COLUMNS, rows: ROWS.slice(0, 3), ...props },
		slots,
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
}

test('header menu: the header button opens the header-context-menu slot; aria-sort and description stay', async () => {
	const wrapper = mountTable(
		{ sort: { by: 'name', desc: true } },
		{ 'header-context-menu': '<p data-test="menu">menu of {{ params.column.key }} at {{ params.index }}</p>' },
	);

	const ths = wrapper.findAll('thead th[scope="col"]');
	expect(ths.map((th) => th.attributes('aria-sort'))).toEqual(['descending', 'none', 'none']);
	expect(ths[1]!.attributes('title')).toBe('Author -> City');
	expect(ths[1]!.get('.sr-only').text()).toBe('(Author -> City)');

	await userEvent.click(ths[1]!.get('button').element);
	await vi.waitFor(() => expect(document.querySelector('[data-test="menu"]')?.textContent).toBe('menu of city at 1'));
	// The menu replaces the sort toggle (table-header.vue): no update:sort on click.
	expect(wrapper.emitted('update:sort')).toBeUndefined();
	await userEvent.keyboard('{Escape}');
});

test('D-276: checkboxes are in the middle of their row; digits have one width', async () => {
	const wrapper = mountTable({ showSelect: 'multiple', rowHeight: 43, modelValue: [] });
	const middle = (el: Element) => {
		const { top, height } = el.getBoundingClientRect();
		return top + height / 2;
	};

	for (const row of wrapper.element.querySelectorAll('tr')) {
		expect(Math.abs(middle(row.querySelector('[role="checkbox"]')!) - middle(row))).toBeLessThanOrEqual(1);
	}

	const width = (text: string) => {
		const cell = wrapper.element.querySelector('tbody td:nth-child(2)')!;
		cell.textContent = text;
		const range = document.createRange();
		range.selectNodeContents(cell);
		return range.getBoundingClientRect().width;
	};

	await document.fonts.load('400 14px "Space Grotesk"');
	expect(width('1111111')).toBeCloseTo(width('0000000'), 1);
});

test('allowHeaderReorder: dropping a header on another moves the column there', async () => {
	const wrapper = mountTable({ allowHeaderReorder: true });
	const handles = document.querySelectorAll<HTMLElement>('[data-reorder-handle]');
	const ths = document.querySelectorAll<HTMLElement>('thead th[scope="col"]');
	const dataTransfer = new DataTransfer();
	const drag = (type: string, target: Element) =>
		target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));

	expect(handles[0]!.getAttribute('draggable')).toBe('true');
	drag('dragstart', handles[0]!);
	drag('dragover', ths[2]!);
	await wrapper.vm.$nextTick();
	expect(ths[2]!.classList).toContain('border-brand-500');
	drag('drop', ths[2]!);
	drag('dragend', handles[0]!);

	expect(wrapper.emitted('update:columns')![0]![0]).toEqual([COLUMNS[1], COLUMNS[2], COLUMNS[0]]);
	expect(mountTable().find('[data-reorder-handle]').attributes('draggable')).toBeUndefined();
});

test('rowHeight sets the row height in px; fixedHeader scrolls the body under a visible header', async () => {
	const wrapper = mount(
		{
			components: { BoTable },
			data: () => ({ columns: COLUMNS, rows: ROWS }),
			template:
				'<div style="height: 300px; display: flex; flex-direction: column"><BoTable :columns="columns" :rows="rows" fixed-header :row-height="58" /></div>',
		},
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	const row = wrapper.get('tbody tr').element as HTMLElement;
	expect(row.getBoundingClientRect().height).toBe(58);

	const scroller = wrapper.get('[data-fixed-header]').element as HTMLElement;
	expect(scroller.clientHeight).toBeLessThan(300);
	scroller.scrollTop = 500;
	await new Promise((resolve) => requestAnimationFrame(resolve));
	const th = wrapper.get('thead th').element.getBoundingClientRect();
	expect(scroller.scrollTop).toBeGreaterThan(0);
	expect(Math.abs(th.top - scroller.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
});

test('manual sort emits { item, to } with the keys of the moved row and of its new place (v-table manual-sort)', async () => {
	const wrapper = mountTable({ showManualSort: true, manualSortKey: 'sort', sort: { by: 'sort', desc: false } });

	const handles = document.querySelectorAll<HTMLElement>('.drag-handle');
	const rows = document.querySelectorAll<HTMLElement>('tbody tr');
	const start = handles[0]!.getBoundingClientRect();
	const end = rows[2]!.getBoundingClientRect();
	const x = start.left + start.width / 2;
	const pointer = (type: string, target: EventTarget, y: number) =>
		target.dispatchEvent(
			new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }),
		);

	pointer('pointerdown', handles[0]!, start.top + start.height / 2);

	for (let step = 1; step <= 10; step++) {
		pointer('pointermove', document, start.top + ((end.bottom - 4 - start.top) * step) / 10);
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}

	document.dispatchEvent(
		new MouseEvent('mouseup', { bubbles: true, cancelable: true, clientX: x, clientY: end.bottom - 4 }),
	);

	await vi.waitFor(() => expect(wrapper.emitted('manual-sort')).toEqual([[{ item: 1, to: 3 }]]));
});

test('showResize: the resize line is drawn inside the header cell, which clips its overflow (truncate)', () => {
	const wrapper = mountTable({ showResize: true });

	const handle = wrapper.get('[data-resize-handle]').element as HTMLElement;
	const box = handle.getBoundingClientRect();
	const line = getComputedStyle(handle, '::after');
	const x = box.left + parseFloat(line.left) + parseFloat(line.width) / 2;

	expect(line.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
	// Owner 2026-12-11: a centred 16px mark, not a line over the header height.
	expect(line.height).toBe('16px');
	// elementFromPoint honours overflow clipping: a line outside the th would hit the next header cell.
	expect(document.elementFromPoint(x, box.top + box.height / 2)).toBe(handle);
});

/* D-241: pinned columns. */

const WIDE: BoTableColumn[] = [
	{ key: 'name', label: 'Name', width: 120, pinned: true },
	{ key: 'city', label: 'City', width: 100, pinned: true },
	{ key: 'age', label: 'Age', width: 200 },
	{ key: 'link', label: 'Link', width: 200 },
	{ key: 'end', label: 'End', width: 200 },
];

async function mountPinned(dir = 'ltr') {
	await page.viewport(800, 600);
	mount(
		{
			render: () =>
				h('div', { dir, style: 'width: 600px; height: 300px; display: flex; flex-direction: column' }, [
					h(
						BoTable,
						{
							columns: WIDE,
							rows: ROWS,
							showSelect: 'multiple',
							modelValue: [2],
							showManualSort: true,
							manualSortKey: 'sort',
							showResize: true,
							allowHeaderReorder: true,
							fixedHeader: true,
							'onClick:row': () => undefined,
						},
						{ 'item.link': () => h('a', { href: '#x' }, 'a link') },
					),
				]),
		},
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	const scroller = document.querySelector<HTMLElement>('[data-fixed-header]')!;
	return { scroller, rows: [...document.querySelectorAll<HTMLTableRowElement>('table tr')] };
}

const left = (cell: Element) => Math.round(cell.getBoundingClientRect().left);

test.each(['ltr', 'rtl'])(
	'pinned columns stay in place, over the cells and handles that scroll, under the header (%s)',
	async (dir) => {
		const { scroller, rows } = await mountPinned(dir);
		const pinnedCells = rows.slice(0, 4).flatMap((row) => [...row.cells].slice(0, 4));
		const before = pinnedCells.map(left);
		const age = left(rows[1]!.cells[4]!);

		scroller.scrollLeft = dir === 'rtl' ? -150 : 150;
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(pinnedCells.map(left)).toEqual(before);
		expect(Math.abs(left(rows[1]!.cells[4]!) - age)).toBe(150);

		for (const cell of pinnedCells) {
			const box = cell.getBoundingClientRect();
			for (const x of [box.left + 3, box.right - 3]) {
				expect(cell.contains(document.elementFromPoint(x, box.top + box.height / 2))).toBe(true);
			}
		}

		scroller.scrollTop = 60;
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const header = rows[0]!.cells[2]!;
		const box = header.getBoundingClientRect();
		expect(header.contains(document.elementFromPoint(box.left + 40, box.bottom - 4))).toBe(true);
	},
);

test.each([
	['light', '--color-gray-200'],
	['dark', '--color-gray-700'],
])('the scrollbar of the table has the color of the theme (%s)', (scheme, token) => {
	document.documentElement.classList.toggle('dark', scheme === 'dark');

	try {
		const wrapper = mount(
			() => [h('div', { class: 'custom-scrollbar' }), h('div', { style: `background-color: var(${token})` })],
			{ attachTo: document.body },
		);
		const [scroller, color] = wrapper.findAll('div').map(({ element }) => element);
		expect(getComputedStyle(scroller!, '::-webkit-scrollbar-thumb').backgroundColor).toBe(
			getComputedStyle(color!).backgroundColor,
		);
		expect(getComputedStyle(scroller!, '::-webkit-scrollbar-corner').backgroundColor).toBe('rgba(0, 0, 0, 0)');
	} finally {
		document.documentElement.classList.remove('dark');
	}
});

test.each(['light', 'dark'])('pinned cells are opaque in the color of their row (%s)', async (scheme) => {
	document.documentElement.classList.toggle('dark', scheme === 'dark');

	try {
		const { rows } = await mountPinned();
		const color = (element: Element) => getComputedStyle(element).backgroundColor;
		await userEvent.hover(rows[4]!.cells[5]!);

		// A plain, the selected and the hovered row.
		const colors = [rows[1]!, rows[2]!, rows[4]!].map((row) => {
			for (const cell of [...row.cells].slice(0, 4)) expect(color(cell)).toBe(color(row));
			expect(color(row)).toMatch(/^rgb\(/);
			return color(row);
		});

		expect(colors[1]).not.toBe(colors[0]);
		expect(colors[2]).toBe(colors[1]);
		for (const cell of [...rows[0]!.cells].slice(0, 4)) expect(color(cell)).toMatch(/^rgb\(/);
	} finally {
		document.documentElement.classList.remove('dark');
	}
});

test('a link or header button that gets the focus is not left under the pinned columns; a pinned one scrolls nothing', async () => {
	const { scroller, rows } = await mountPinned();
	const edge = () => rows[1]!.cells[3]!.getBoundingClientRect().right;

	for (const target of [rows[1]!.cells[5]!.querySelector('a')!, rows[0]!.cells[4]!.querySelector('button')!]) {
		scroller.scrollLeft = scroller.scrollWidth;
		expect(target.getBoundingClientRect().left).toBeLessThan(edge());
		target.focus();
		await vi.waitFor(() => expect(target.getBoundingClientRect().left).toBeGreaterThanOrEqual(edge()));
	}

	scroller.scrollLeft = 150;
	rows[0]!.cells[3]!.querySelector('button')!.focus();
	await new Promise((resolve) => setTimeout(resolve, 100));
	expect(scroller.scrollLeft).toBe(150);
});

test('a header is dropped among the pinned columns or among the others, not across', async () => {
	const { rows } = await mountPinned();
	const [, , name, city, age, link] = [...rows[0]!.cells];
	const dataTransfer = new DataTransfer();

	const drag = (type: string, target: Element) => {
		const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
		target.dispatchEvent(event);
		return event.defaultPrevented;
	};

	drag('dragstart', name!.querySelector('[data-reorder-handle]')!);
	expect([drag('dragover', city!), drag('dragover', age!)]).toEqual([true, false]);
	drag('dragend', name!.querySelector('[data-reorder-handle]')!);
	drag('dragstart', age!.querySelector('[data-reorder-handle]')!);
	expect([drag('dragover', city!), drag('dragover', link!)]).toEqual([false, true]);
});

// D-243: an sr-only text in a cell is an absolute box; past the edge of the screen it widened the page.
test('a table wider than a phone scrolls in its box, the page does not', async () => {
	await page.viewport(360, 740);
	const columns = [...'abcdef'].map((key) => ({ key, label: key, width: 160 }));
	mount(BoTable, {
		props: { columns, rows: [{ id: 1 }] },
		slots: { 'item.f': () => h('span', { class: 'sr-only' }, 'Yes') },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});

	const scroller = document.querySelector('table')!.parentElement!;
	expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
	expect(document.documentElement.scrollWidth).toBe(360);
	await page.viewport(1280, 800);
});
