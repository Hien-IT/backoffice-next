<script setup lang="ts">
// Backoffice (spec 043, D-239, recipe Q-61): the tree, or the flat list of matches while a search or filter is active.
// It announces moves and loaded levels, and puts the focus back on a moved row (the row leaves its list, so
// BoSortableList cannot). Moves by mouse and by the row menu end in the same `move`.
import type { Field, Filter, Item, PrimaryKey } from '@directus/types';
import { computed, defineAsyncComponent, nextTick, provide, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BoInfo from '../../components/BoInfo.vue';
import BoNotice from '../../components/BoNotice.vue';
import BoPagination from '../../components/BoPagination.vue';
import BoSelect from '../../components/BoSelect.vue';
import { notify, showUnexpectedError } from '../../composables/use-notices.ts';
import { usePageSize } from '../../composables/use-page-size.ts';
import type { ShowSelect } from '../types.ts';
import TreeLevelList from './TreeLevel.vue';
import TreeRow from './TreeRow.vue';
import { TREE, type LevelKey, type MoveInto, type TreeLevel } from './types.ts';

defineOptions({ name: 'LayoutBoTree', inheritAttrs: false });

// The drawer renders this layout too: a static import would be a cycle.
const DrawerCollection = defineAsyncComponent(() => import('../../components/drawers/DrawerCollection.vue'));

const props = withDefaults(
	defineProps<{
		collection: string;
		selection?: PrimaryKey[];
		readonly: boolean;
		showSelect?: ShowSelect;
		info?: { name: string; icon?: string } | null | undefined;
		filterUser?: Filter | null | undefined;
		search?: string | null | undefined;
		parentFields: Field[];
		parentField?: string | undefined;
		template: string;
		subtitle?: string | undefined;
		flat: boolean;
		items: Item[];
		page: number;
		limit: number;
		totalPages: number;
		loading: boolean;
		error?: any;
		itemCount: number | null;
		levels: Record<LevelKey, TreeLevel>;
		counts: Record<LevelKey, number>;
		open: Record<LevelKey, boolean>;
		saving: boolean;
		canMove: boolean;
		pkOf: (item: Item) => PrimaryKey;
		labelOf: (item: Item) => string;
		levelItems: (parent: PrimaryKey | null) => Item[];
		remaining: (parent: PrimaryKey | null) => number;
		canReorder: (parent: PrimaryKey | null) => boolean;
		parentOf: (id: PrimaryKey) => Item | null;
		toggle: (id: PrimaryKey) => Promise<number>;
		expand: (id: PrimaryKey) => Promise<number>;
		loadMore: (parent: PrimaryKey | null) => Promise<number>;
		move: (id: PrimaryKey, to: PrimaryKey | null, index?: number) => Promise<boolean>;
		moveInto: (id: PrimaryKey, to: PrimaryKey) => Promise<MoveInto>;
		reorder: (parent: PrimaryKey | null, items: Item[]) => Promise<boolean>;
		onClick: (options: { item: Item; event: MouseEvent }) => void;
		toPage: (page: number) => void;
		resetPresetAndRefresh: () => Promise<void>;
	}>(),
	{
		selection: () => [],
		showSelect: 'multiple',
		info: undefined,
		filterUser: undefined,
		search: undefined,
		parentField: undefined,
		subtitle: undefined,
		error: null,
	},
);

const emit = defineEmits<{ 'update:selection': [value: PrimaryKey[]]; 'update:limit': [value: number] }>();

const { t, n } = useI18n();

const root = ref<HTMLElement>();
const announcement = ref('');
const dragging = ref(false);

const { sizes: pageSizes } = usePageSize<{ text: string; value: string }>(
	[25, 50, 100, 250, 500, 1000],
	(value) => ({ text: String(value), value: String(value) }),
	props.limit,
);

const rootItems = computed(() => props.levelItems(null));

/** The row chosen for "Move into…" while the item drawer is open. */
const moving = ref<Item | null>(null);
const drawerActive = ref(false);

provide(TREE, {
	collection: () => props.collection,
	template: () => props.template,
	subtitle: () => props.subtitle,
	showSelect: () => props.showSelect,
	readonly: () => props.readonly,
	isSelected: (id) => props.selection.includes(id),
	select,
	onClick: (item, event) => props.onClick({ item, event }),
	pkOf: (item) => props.pkOf(item),
	labelOf: (item) => props.labelOf(item),
	levelItems: (parent) => props.levelItems(parent),
	isLoading: (parent) => props.levels[parent === null ? '' : String(parent)]?.loading === true,
	remaining: (parent) => props.remaining(parent),
	isOpen: (id) => !props.flat && props.open[String(id)] === true,
	hasChildren: (id) => !props.flat && (props.counts[String(id)] ?? 0) > 0,
	canMove: () => props.canMove,
	canReorder: (parent) => props.canReorder(parent),
	saving: () => props.saving,
	dragging: () => dragging.value,
	setDragging: (active) => (dragging.value = active),
	toggle: async (item) => {
		await run(async () => announceLoaded(await props.toggle(props.pkOf(item))));
	},
	loadMore: loadNext,
	reorder: (parent, items) => void run(() => props.reorder(parent, items)),
	moveTo,
	indent: (parent, index) => {
		const items = props.levelItems(parent);
		void moveTo(items[index]!, props.pkOf(items[index - 1]!));
	},
	outdent: (parent, index) => {
		const item = props.levelItems(parent)[index]!;
		const above = props.parentOf(parent!);
		const aboveId = above ? props.pkOf(above) : null;
		const place = props.levelItems(aboveId).findIndex((row) => props.pkOf(row) === parent);
		void moveTo(item, aboveId, place + 1);
	},
	openMoveInto: (item) => {
		moving.value = item;
		drawerActive.value = true;
	},
});

function select(id: PrimaryKey, selected: boolean) {
	const others = props.showSelect === 'one' ? [] : props.selection.filter((key) => key !== id);
	emit('update:selection', selected ? [...others, id] : others);
}

/** Runs an action and shows its error; undefined after an error. */
async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
	try {
		return await action();
	} catch (error) {
		showUnexpectedError(error);
		return undefined;
	}
}

function announceLoaded(count: number) {
	if (count > 0) announcement.value = t('tree_level_loaded', { count: n(count) }, count);
}

async function loadNext(parent: PrimaryKey | null) {
	const before = props.levelItems(parent).length;
	const count = await run(() => props.loadMore(parent));
	if (!count) return;

	announceLoaded(count);
	if (props.remaining(parent) > 0) return;

	// The button is gone: the focus goes to the first new row (FR-014).
	const first = props.levelItems(parent)[before];
	await nextTick();
	if (first) row(props.pkOf(first))?.querySelector<HTMLElement>('.tree-title')?.focus();
}

function row(id: PrimaryKey): HTMLElement | null {
	return root.value?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(String(id))}"]`) ?? null;
}

/** The menu button of a moved row; the tree itself when the row is now under an item that is not on the page. */
async function focusRow(id: PrimaryKey) {
	await nextTick();
	(row(id)?.querySelector<HTMLElement>('.row-menu') ?? root.value)?.focus();
}

async function moveTo(item: Item, to: PrimaryKey | null, index?: number) {
	const id = props.pkOf(item);
	const saved = props.move(id, to, index);
	await focusRow(id);

	try {
		if (await saved) await onMoved(id, to);
	} catch (error) {
		// The row is back in its old place.
		await focusRow(id);
		showUnexpectedError(error);
	}
}

async function onMoved(id: PrimaryKey, to: PrimaryKey | null, name?: string) {
	const target = to === null ? undefined : findItem(to);
	if (target && !props.open[String(to)]) await run(() => props.expand(to!));

	announcement.value =
		to === null
			? t('tree_moved_to_root')
			: t('tree_moved_under', { parent: name ?? (target ? props.labelOf(target) : String(to)) });

	// The menu closes and the level re-renders: take the focus back only when nothing else has it.
	await nextTick();
	if (!document.activeElement || document.activeElement === document.body || document.activeElement === root.value) {
		await focusRow(id);
	}
}

function findItem(id: PrimaryKey): Item | undefined {
	return Object.values(props.levels)
		.flatMap((level) => level.items)
		.find((item) => String(props.pkOf(item)) === String(id));
}

async function onTargetChosen(keys: PrimaryKey[] | null) {
	const id = moving.value ? props.pkOf(moving.value) : undefined;
	const to = keys?.[0];
	if (id === undefined || to === undefined) return;

	const result = await run(() => props.moveInto(id, to));
	if (result === 'refused')
		notify({ title: t('tree_move_into_refused'), type: 'error', persist: true, closeable: true });
	if (result === 'moved') await onMoved(id, to);
}

/** The drawer was opened from a menu item that is gone: its focus return finds nothing. */
async function onDrawerActive(active: boolean) {
	drawerActive.value = active;
	if (!active && moving.value) await focusRow(props.pkOf(moving.value));
}
</script>

<template>
	<div ref="root" data-layout="bo-tree" tabindex="-1" class="outline-hidden" :aria-busy="loading || undefined">
		<BoInfo v-if="parentFields.length === 0" :title="$t('layout-bo-tree')" icon="account_tree">
			{{ $t('tree_no_parent_field') }}
		</BoInfo>

		<BoInfo v-else-if="!parentField && !flat" :title="$t('layout-bo-tree')" icon="account_tree">
			{{ $t('tree_choose_parent_field') }}
		</BoInfo>

		<slot v-else-if="error" name="error" :error="error" :reset="resetPresetAndRefresh" />

		<template v-else-if="flat">
			<BoNotice class="mb-4" :role="undefined">{{ $t('tree_flat_notice') }}</BoNotice>

			<div v-if="loading" class="space-y-2" aria-hidden="true">
				<div
					v-for="line in 3"
					:key="line"
					class="h-4 animate-pulse rounded bg-gray-200 motion-reduce:animate-none dark:bg-gray-800"
				/>
			</div>

			<slot v-else-if="items.length === 0" name="no-results" />

			<template v-else>
				<ul class="space-y-2">
					<li
						v-for="item in items"
						:key="pkOf(item)"
						class="rounded-lg border border-gray-200 bg-white px-3 py-2 dark:border-gray-800 dark:bg-white/[0.03]"
					>
						<TreeRow :item="item" />
					</li>
				</ul>

				<div class="flex flex-wrap items-center justify-between gap-4 pt-6">
					<BoPagination
						v-if="totalPages > 1"
						:length="totalPages"
						:label="info?.name ?? collection"
						:model-value="page"
						@update:model-value="toPage"
					/>
					<BoSelect
						v-if="items.length >= 25 || limit < 25"
						class="ms-auto flex items-center gap-2 text-theme-sm text-gray-500 dark:text-gray-400 [&>button]:w-24 [&>label]:mb-0"
						:label="$t('per_page')"
						:model-value="`${limit}`"
						:items="pageSizes"
						@update:model-value="emit('update:limit', +$event)"
					/>
				</div>
			</template>
		</template>

		<div v-else-if="loading" class="space-y-2" aria-hidden="true">
			<div
				v-for="line in 3"
				:key="line"
				class="h-4 animate-pulse rounded bg-gray-200 motion-reduce:animate-none dark:bg-gray-800"
			/>
		</div>

		<slot v-else-if="itemCount === 0" name="no-items" />

		<!-- Items exist, but the parent of each one is set or cannot be read. -->
		<BoInfo v-else-if="itemCount !== null && rootItems.length === 0" :title="$t('layout-bo-tree')" icon="account_tree">
			{{ $t('tree_no_root_items') }}
		</BoInfo>

		<TreeLevelList v-else-if="itemCount !== null" :parent="null" />

		<div class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</div>

		<DrawerCollection
			v-if="moving"
			:active="drawerActive"
			:collection="collection"
			@update:active="onDrawerActive"
			@input="onTargetChosen"
		/>
	</div>
</template>
