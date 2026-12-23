// Spec 043 (T023, T030, T038): the Tree layout in chromium: keyboard, focus, live region, drag, select mode, axe.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { resetNotices, useNotices } from '../../composables/use-notices.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { usePresetsStore } from '../../stores/presets.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import '../../styles/index.css';
import { assertOnlyKnownRequests, calls, json, mockFixtureApi } from '../../test-utils/fetch.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import {
	animationsDone,
	clippedLayers,
	iconFontProblems,
	layerContrast,
	openLayers,
	seeThroughLayers,
} from '../../test-utils/ui-invariants.ts';
import { treeSnapshot } from './fixtures.ts';
import tree from './index.ts';

enableAutoUnmount(afterEach);

let fetch: ReturnType<typeof mockFixtureApi>;

async function hydrate(answers: Record<string, unknown> = {}, sortField: string | null = 'sort') {
	vi.unstubAllGlobals();
	await replaceQueue();
	resetNotices();
	setActivePinia(createPinia());
	fetch = mockFixtureApi(treeSnapshot({ sortField }), { answers } as any);
	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
	usePresetsStore().collectionPresets = [];
}

beforeEach(() => hydrate());

afterEach(() => {
	assertOnlyKnownRequests(calls(fetch));
	document.documentElement.classList.remove('dark');
});

async function mountTree(props: Record<string, unknown> = {}) {
	const selection = ref<(string | number)[]>([]);
	const Wrapper = createLayoutWrapper(tree);

	const Harness = defineComponent(
		() => () =>
			h(
				Wrapper,
				{
					collection: 'bo_tree',
					layoutOptions: { subtitle: '{{ id }}' },
					selection: selection.value,
					...props,
					'onUpdate:selection': (value: any) => (selection.value = value),
				} as any,
				{
					default: ({ layoutState }: { layoutState: Record<string, any> }) =>
						h('main', { class: 'p-6 bg-white dark:bg-gray-900' }, [h(tree.component as any, layoutState)]),
				},
			),
	);

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });
	const wrapper = mount(Harness, { global: { plugins: [router, i18n] }, attachTo: document.body });
	await vi.waitFor(() => expect(document.querySelector('.tree-title')).not.toBeNull(), { timeout: 5000 });
	return { wrapper, router, selection };
}

const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
const titles = () => [...document.querySelectorAll('.tree-title')].map((title) => title.textContent!.trim());
const rowOf = (name: string) =>
	[...document.querySelectorAll('.tree-title')].find((title) => title.textContent!.trim() === name)!.closest('li')!;
const live = () => document.querySelector('[data-layout="bo-tree"] > [aria-live]')!.textContent;
const focused = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim();
const patches = () =>
	fetch.mock.calls
		.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
		.map(([, init]) => JSON.parse((init as RequestInit).body as string));

/** Opens the row menu with Enter and runs an item with the arrow keys and Enter. */
async function choose(row: string, item: string) {
	byLabel(`Options for ${row}`)!.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());

	for (let i = 0; i < 10 && !document.activeElement?.textContent?.includes(item); i++) {
		await userEvent.keyboard('{ArrowDown}');
	}

	expect(document.activeElement?.textContent).toContain(item);
	await userEvent.keyboard('{Enter}');
}

async function expectNoViolations(root: Element) {
	await animationsDone();
	const { violations } = await axe.run(root);
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' ')}`)).toEqual([]);
}

test('Tab order of a row, expand with the keyboard, the loaded level is announced', async () => {
	await mountTree();
	expect(titles()).toEqual(['Root', 'Leaf', 'Many']);
	expect(byLabel('Expand Leaf')).toBeNull();

	byLabel('Select Root')!.focus();
	await userEvent.keyboard('{Tab}');
	expect(focused()).toBe('Root');
	await userEvent.keyboard('{Tab}');
	expect(focused()).toBe('Expand Root');
	await userEvent.keyboard('{Enter}');

	await vi.waitFor(() => expect(titles()).toEqual(['Root', 'Child A', 'Child B', 'Leaf', 'Many']));
	expect(live()).toBe('Loaded 2 items');
	expect(focused()).toBe('Collapse Root');
	expect(document.activeElement!.getAttribute('aria-expanded')).toBe('true');

	// The menu of the row comes before its children.
	await userEvent.keyboard('{Tab}');
	expect(focused()).toBe('Options for Root');
	await userEvent.keyboard('{Tab}');
	expect(focused()).toBe('Select Child A');
});

test('load more keeps the focus; the last page moves it to the first new item', async () => {
	await mountTree();
	byLabel('Expand Many')!.click();
	const more = await vi.waitFor(() => {
		const button = [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Load 50 more');
		expect(button).toBeDefined();
		return button!;
	});

	more.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(focused()).toBe('Item 101'), { timeout: 5000 });
	expect(live()).toBe('Loaded 50 items');
	expect(titles()).toHaveLength(153);
});

test('the menu moves a row into the one above, out again and to the root; focus and announcement follow', async () => {
	await mountTree();
	await choose('Leaf', 'Indent');
	await vi.waitFor(() => expect(live()).toBe('Moved under Root'));
	// Root was closed: only the parent is saved, then it opens.
	expect(patches()).toEqual([[{ id: 5, parent: 1 }]]);
	expect(rowOf('Root').contains(rowOf('Leaf'))).toBe(true);
	await vi.waitFor(() => expect(focused()).toBe('Options for Leaf'));

	await choose('Leaf', 'Outdent');
	await vi.waitFor(() => expect(live()).toBe('Moved to the root'));
	// Its number, 2, is right again: only the parent changes.
	expect(patches().at(-1)).toEqual([{ id: 5, parent: null }]);
	expect(titles().filter((title) => ['Root', 'Leaf', 'Many'].includes(title))).toEqual(['Root', 'Leaf', 'Many']);
	await vi.waitFor(() => expect(focused()).toBe('Options for Leaf'));

	await choose('Child A', 'Move to Root');
	await vi.waitFor(() => expect(patches().at(-1)).toEqual([{ id: 2, parent: null, sort: 4 }]));
	await vi.waitFor(() => expect(focused()).toBe('Options for Child A'));

	await choose('Many', 'Move up');
	await vi.waitFor(() => expect(patches()).toHaveLength(4));
	await vi.waitFor(() => expect(focused()).toBe('Options for Many'));
});

test('Move into… opens the item drawer; a descendant is refused, an item is the new parent', async () => {
	await mountTree();

	const pick = async (name: string) => {
		const box = await vi.waitFor(
			() => {
				const found = [...document.querySelectorAll('[role="dialog"] tbody tr')]
					.find((tr) => tr.textContent!.includes(name))
					?.querySelector<HTMLElement>('[role="checkbox"]');
				expect(found).toBeTruthy();
				return found!;
			},
			{ timeout: 5000 },
		);
		box.click();
		const save = document.querySelector<HTMLButtonElement>('[role="dialog"] header button[aria-label="Save"]')!;
		await vi.waitFor(() => expect(save.disabled).toBe(false));
		save.click();
	};

	await choose('Root', 'Move into…');
	await pick('Grandchild');
	await vi.waitFor(() => expect(useNotices().queue.value[0]?.title).toContain('cannot be moved there'), {
		timeout: 5000,
	});
	expect(patches()).toEqual([]);
	await vi.waitFor(() => expect(focused()).toBe('Options for Root'));

	await choose('Leaf', 'Move into…');
	await pick('Root');
	await vi.waitFor(() => expect(patches()).toEqual([[{ id: 5, parent: 1 }]]), { timeout: 5000 });
	await vi.waitFor(() => expect(live()).toBe('Moved under Root'));
	await vi.waitFor(() => expect(focused()).toBe('Options for Leaf'));
});

test('a refused move puts the row back and shows the error', async () => {
	await hydrate({
		'PATCH /items/bo_tree': () => json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403),
	});
	await mountTree();
	await choose('Leaf', 'Indent');
	await vi.waitFor(() => expect(useNotices().dialogs.value).toHaveLength(1));
	expect(titles()).toEqual(['Root', 'Leaf', 'Many']);
});

/** Sortable's fallback drag to a point read once: the rows slide (150 ms) under the pointer, which does not follow them. */
async function drag(handle: Element, end: { x: number; y: number }) {
	const start = handle.getBoundingClientRect();
	const from = { x: start.left + start.width / 2, y: start.top + start.height / 2 };
	const init = (p: { x: number; y: number }) => ({ bubbles: true, cancelable: true, clientX: p.x, clientY: p.y });
	const move = (p: { x: number; y: number }) => document.dispatchEvent(new PointerEvent('pointermove', init(p)));
	const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
	handle.dispatchEvent(new PointerEvent('pointerdown', { ...init(from), button: 0 }));

	for (let step = 1; step <= 15; step++) {
		move({ x: from.x + ((end.x - from.x) * step) / 15, y: from.y + ((end.y - from.y) * step) / 15 });
		await pause(30);
	}

	await pause(200);
	move(end);
	await pause(200);
	document.dispatchEvent(new MouseEvent('mouseup', init(end)));
}

test('drag into an open item and into an item without children', async () => {
	await mountTree();
	byLabel('Expand Root')!.click();
	await vi.waitFor(() => expect(titles()).toContain('Child A'));

	const childA = rowOf('Child A').getBoundingClientRect();
	await drag(rowOf('Leaf').querySelector('.drag-handle')!, { x: childA.left + 60, y: childA.top + 6 });
	await vi.waitFor(() => expect(patches()).toHaveLength(1));
	expect(patches()[0][0]).toMatchObject({ id: 5, parent: 1 });
	expect(rowOf('Root').contains(rowOf('Leaf'))).toBe(true);

	await vi.waitFor(() => expect(live()).toBe('Moved under Root'));
	await animationsDone();
	const leaf = rowOf('Leaf').getBoundingClientRect();
	await drag(rowOf('Child B').querySelector('.drag-handle')!, { x: leaf.left + 80, y: leaf.bottom - 5 });
	await vi.waitFor(() => expect(patches()).toHaveLength(2));
	expect(patches()[1][0]).toMatchObject({ id: 4, parent: 5 });
	expect(rowOf('Leaf').contains(rowOf('Child B'))).toBe(true);
});

test('select mode: a click selects, no handle and no menu, levels still open', async () => {
	const { selection } = await mountTree({ selectMode: true, showSelect: 'one' });
	expect(document.querySelector('.drag-handle, .row-menu')).toBeNull();

	(rowOf('Leaf').querySelector('.tree-title') as HTMLElement).click();
	expect(selection.value).toEqual([5]);
	byLabel('Expand Root')!.click();
	await vi.waitFor(() => expect(titles()).toContain('Child A'));
});

test('a search shows the flat list with a notice without a role', async () => {
	await mountTree({ search: 'Item 1' });
	expect(titles()).toHaveLength(25);
	const notice = [...document.querySelectorAll('div')].find((el) =>
		el.textContent!.trim().endsWith('filter is active.'),
	)!;
	expect(notice.closest('[role]')).toBeNull();
	expect(document.querySelector('[aria-expanded="false"][aria-label^="Expand"], .row-menu')).toBeNull();
	expect(document.querySelector('nav[aria-label]')).not.toBeNull();
});

test('notices without a parent field', async () => {
	const { wrapper } = await mountTree();
	await wrapper.unmount();
	const Wrapper = createLayoutWrapper(tree);
	mount(Wrapper, {
		props: { collection: 'bo_content' } as any,
		slots: { default: ({ layoutState }: any) => h(tree.component as any, layoutState) },
		global: {
			plugins: [createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] }), i18n],
		},
		attachTo: document.body,
	});
	await vi.waitFor(() => expect(document.body.textContent).toContain('needs a many-to-one field'));
});

test.each(['light', 'dark'])('axe: open tree and flat list, %s', async (theme) => {
	document.documentElement.classList.toggle('dark', theme === 'dark');
	const { wrapper } = await mountTree();
	byLabel('Expand Root')!.click();
	byLabel('Expand Many')!.click();
	await vi.waitFor(() => expect(titles()).toContain('Item 1'));
	await expectNoViolations(document.querySelector('main')!);
	wrapper.unmount();

	await mountTree({ search: 'Item 1' });
	await expectNoViolations(document.querySelector('main')!);
});

// The checks of ui-invariants.browser.test.ts, whose sweep only covers form fields.
test.each(['light', 'dark'])('the row menu keeps the UI invariants, %s', async (theme) => {
	document.documentElement.classList.toggle('dark', theme === 'dark');
	await mountTree();
	byLabel('Options for Leaf')!.focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(openLayers()).not.toHaveLength(0));
	await document.fonts.ready;
	await animationsDone();
	expect([
		...clippedLayers(),
		...openLayers().flatMap((layer) => iconFontProblems(layer)),
		...seeThroughLayers(),
		...(await layerContrast(openLayers())),
	]).toEqual([]);
	await userEvent.keyboard('{Escape}');
	await vi.waitFor(() => expect(openLayers()).toHaveLength(0));
});

test('no sideways page scroll at 768 px', async () => {
	await mountTree();
	const main = document.querySelector<HTMLElement>('main')!;
	main.style.width = '768px';
	expect(main.scrollWidth).toBeLessThanOrEqual(768);
});
