import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, test } from 'vitest';
import { h } from 'vue';
import Draggable from 'vuedraggable';
import { i18n } from '../lang/index.ts';
import BoSortableList from './BoSortableList.vue';

enableAutoUnmount(afterEach);

type Row = { id: number; name: string };

const rows: Row[] = [
	{ id: 1, name: 'Alpha' },
	{ id: 2, name: 'Beta' },
	{ id: 3, name: 'Gamma' },
];

function mountList(props: Record<string, unknown> = {}) {
	return mount(BoSortableList<Row>, {
		props: { modelValue: rows, itemKey: 'id', itemLabel: (row: Row) => row.name, ...props },
		slots: { item: ({ element }: { element: Row }) => h('span', { class: 'name' }, element.name) },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
}

async function openMenu(wrapper: ReturnType<typeof mountList>, index: number) {
	const trigger = wrapper.findAll('button.row-menu')[index]!.element as HTMLElement;
	trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
	await flushPromises();
	return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
}

async function select(item: HTMLElement) {
	item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
	await flushPromises();
}

test('renders each row through the item slot with a handle and a labelled menu trigger', () => {
	const wrapper = mountList();

	expect(wrapper.findAll('.name').map((n) => n.text())).toEqual(['Alpha', 'Beta', 'Gamma']);
	expect(wrapper.findAll('.drag-handle')).toHaveLength(3);
	expect(wrapper.findAll('button.row-menu').map((b) => b.attributes('aria-label'))).toEqual([
		'Options for Alpha',
		'Options for Beta',
		'Options for Gamma',
	]);
});

test('Move up is disabled on the first row and Move down on the last', async () => {
	const wrapper = mountList();

	const first = await openMenu(wrapper, 0);
	expect(
		first.map((i) => [i.textContent?.trim().replace(/^arrow_(upward|downward)/, ''), i.hasAttribute('data-disabled')]),
	).toEqual([
		['Move up', true],
		['Move down', false],
	]);
});

test('Move down emits the reordered array like a drag and announces the new position', async () => {
	const wrapper = mountList();

	const [, down] = await openMenu(wrapper, 0);
	await select(down!);

	expect(wrapper.emitted('update:modelValue')).toEqual([[[rows[1], rows[0], rows[2]]]]);
	expect(wrapper.get('[aria-live="polite"]').text()).toBe('Alpha moved to position 2 of 3');
});

test('Move up on the last row moves it one place up', async () => {
	const wrapper = mountList();

	const [up] = await openMenu(wrapper, 2);
	await select(up!);

	expect(wrapper.emitted('update:modelValue')).toEqual([[[rows[0], rows[2], rows[1]]]]);
});

test('row actions come before the move items; disabled keeps them and drops handle and moves', async () => {
	const rowActions = (row: Row) => [{ text: `Remove ${row.name}`, icon: 'close' }];
	const wrapper = mountList({ rowActions, disabled: true });

	expect(wrapper.findAll('.drag-handle')).toHaveLength(0);
	const items = await openMenu(wrapper, 1);
	expect(items.map((i) => i.textContent?.replace('close', '').trim())).toEqual(['Remove Beta']);
});

test('disabled without row actions shows no menu', () => {
	const wrapper = mountList({ disabled: true });
	expect(wrapper.findAll('button.row-menu')).toHaveLength(0);
});

test('tree: Indent needs a previous sibling, Outdent a parent; both emit the row index', async () => {
	const root = mountList({ tree: true });
	const rootItems = await openMenu(root, 0);
	const states = rootItems.map((i) => i.hasAttribute('data-disabled'));
	expect(states).toEqual([true, false, true, true]);
	root.unmount();

	const nested = mountList({ tree: true, nested: true });
	const items = await openMenu(nested, 1);
	expect(items.map((i) => i.hasAttribute('data-disabled'))).toEqual([false, false, false, false]);
	await select(items[2]!);
	expect(nested.emitted('indent')).toEqual([[1]]);

	const again = await openMenu(nested, 1);
	await select(again[3]!);
	expect(nested.emitted('outdent')).toEqual([[1]]);
});

test('the default row label is its position; a function item-key works', async () => {
	const wrapper = mountList({ itemLabel: undefined, itemKey: (row: Row) => `k${row.id}` });

	expect(wrapper.findAll('li').map((li) => li.attributes('data-row-key'))).toEqual(['k1', 'k2', 'k3']);
	expect(wrapper.findAll('button.row-menu')[1]!.attributes('aria-label')).toBe('Options for 2');
});

test('group is the vuedraggable group; change events are passed on, a `moved` one is also the reordered list', async () => {
	const wrapper = mountList({ group: 'g1' });
	const draggable = wrapper.getComponent(Draggable);

	expect(draggable.vm.$attrs['group']).toBe('g1');

	const added = { added: { newIndex: 0, element: { id: 9, name: 'New' } } };
	draggable.vm.$emit('change', added);
	expect(wrapper.emitted('change')?.[0]).toEqual([added]);
	expect(wrapper.emitted('update:modelValue')).toBeUndefined();

	const moved = { moved: { oldIndex: 0, newIndex: 2, element: rows[0] } };
	draggable.vm.$emit('change', moved);
	expect(wrapper.emitted('change')?.[1]).toEqual([moved]);
	expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([[rows[1], rows[2], rows[0]]]);
});

test('itemDisabled rows have no handle, are not draggable and have no move items', async () => {
	const wrapper = mountList({ itemDisabled: (row: Row) => row.id === 2 });

	expect(wrapper.findAll('li').map((li) => li.classes('draggable'))).toEqual([true, false, true]);
	expect(wrapper.findAll('li')[1]!.find('.drag-handle').exists()).toBe(false);
	expect(wrapper.findAll('button.row-menu')).toHaveLength(2);
});

// D-131 (owner 2026-10-21): lists of a `group` (nested trees) get the SortableJS nested-list settings; others do not.
test('a `group` list slides rows, swaps at 30%, drags its clone on body and takes drops into an empty list', () => {
	const options = (wrapper: ReturnType<typeof mountList>) => {
		const ul = wrapper.get('ul').element as unknown as Record<string, { options: Record<string, unknown> }>;
		return ul[Object.keys(ul).find((k) => k.startsWith('Sortable'))!]!.options;
	};

	expect(options(mountList({ group: 'collections' }))).toMatchObject({
		animation: 150,
		swapThreshold: 0.3,
		fallbackOnBody: true,
		emptyInsertThreshold: 20,
		forceFallback: true,
	});
	expect(options(mountList())).toMatchObject({ animation: 0, swapThreshold: 1, fallbackOnBody: false });
});

// Spec 043: the options of the Tree layout.
test('reorder false leaves no Move up / Move down, moveActions come after the built-in moves', async () => {
	const chosen: string[] = [];

	const wrapper = mountList({
		reorder: false,
		tree: true,
		moveActions: (row: Row) => [{ text: 'To root', onSelect: () => chosen.push(row.name) }],
	});

	const items = await openMenu(wrapper, 1);
	expect(items.map((item) => item.textContent?.replace(/^format_indent_\w+?ase/, '').trim())).toEqual([
		'Indent',
		'Outdent',
		'To root',
	]);
	await select(items.at(-1)!);
	expect(chosen).toEqual(['Beta']);
	expect(wrapper.findComponent(Draggable).vm.$attrs['sort']).toBe(false);
});

test('locked keeps the menu with its move items disabled', async () => {
	const wrapper = mountList({ locked: true });
	const items = await openMenu(wrapper, 1);
	expect(items.map((item) => item.hasAttribute('data-disabled'))).toEqual([true, true]);
	expect(wrapper.findComponent(Draggable).vm.$attrs['disabled']).toBe(true);
});

test('the children slot is a line of the row after its menu', () => {
	const wrapper = mount(BoSortableList<Row>, {
		props: { modelValue: rows, itemKey: 'id' },
		slots: { item: () => h('span', 'row'), children: () => h('span', { class: 'child' }, 'child') },
		global: { plugins: [i18n] },
	});

	const row = wrapper.find('li').element;
	const menu = row.querySelector('.row-menu')!;
	expect(menu.compareDocumentPosition(row.querySelector('.child')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});
