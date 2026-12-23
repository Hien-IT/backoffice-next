<script setup lang="ts">
// Backoffice (spec 043, recipe Q-61, layout-patterns §12): the children of one item (null = the root items) in a
// BoSortableList of the shared group, each row with its own TreeLevel under it. A closed item keeps an empty list
// without layout height, so a row can be dropped into it; the dashed frame shows while a row is dragged.
import type { Item, PrimaryKey } from '@directus/types';
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import type { BoMenuItem } from '../../components/BoMenu.vue';
import BoSortableList from '../../components/BoSortableList.vue';
import TreeRow from './TreeRow.vue';
import { TREE } from './types.ts';

const props = defineProps<{ parent: PrimaryKey | null }>();

const { t, n } = useI18n();
const tree = inject(TREE)!;

const isOpen = computed(() => props.parent === null || tree.isOpen(props.parent));
const items = computed(() => (isOpen.value ? tree.levelItems(props.parent) : []));
const remaining = computed(() => tree.remaining(props.parent));

function moveActions(item: Item): BoMenuItem[] {
	if (!tree.canMove()) return [];

	return [
		{
			text: t('tree_move_to_root'),
			icon: 'first_page',
			disabled: props.parent === null,
			onSelect: () => tree.moveTo(item, null),
		},
		{ text: t('tree_move_into'), icon: 'drive_file_move', onSelect: () => tree.openMoveInto(item) },
	];
}
</script>

<template>
	<div
		v-if="isOpen || tree.canMove()"
		:class="
			parent === null
				? ''
				: isOpen
					? 'mt-2 ms-2 border-s border-gray-100 ps-4 dark:border-gray-800'
					: 'ms-2 h-0 ps-4 has-[li]:h-auto'
		"
		:aria-busy="tree.isLoading(parent) || undefined"
	>
		<BoSortableList
			:model-value="items"
			:item-key="tree.pkOf"
			:group="tree.canMove() ? 'bo-tree' : undefined"
			:disabled="!tree.canMove() && !tree.canReorder(parent)"
			:locked="tree.saving()"
			:reorder="tree.canReorder(parent)"
			:tree="tree.canMove()"
			:nested="parent !== null"
			:item-label="tree.labelOf"
			:move-actions="moveActions"
			:list-class="
				!isOpen && tree.dragging()
					? 'rounded-lg border border-dashed border-gray-300 dark:border-gray-700'
					: 'space-y-2'
			"
			@update:model-value="tree.reorder(parent, $event)"
			@change="
				'added' in $event && tree.moveTo($event.added.element, parent, isOpen ? $event.added.newIndex : undefined)
			"
			@drag="tree.setDragging"
			@indent="tree.indent(parent, $event)"
			@outdent="tree.outdent(parent, $event)"
		>
			<template #item="{ element }">
				<TreeRow :item="element" />
			</template>
			<template #children="{ element }">
				<TreeLevel :parent="tree.pkOf(element)" />
			</template>
		</BoSortableList>

		<template v-if="isOpen">
			<div v-if="tree.isLoading(parent) && items.length === 0" class="space-y-2 py-2" aria-hidden="true">
				<div
					v-for="row in 3"
					:key="row"
					class="h-4 animate-pulse rounded bg-gray-200 motion-reduce:animate-none dark:bg-gray-800"
				/>
			</div>
			<button
				v-else-if="remaining > 0"
				type="button"
				:aria-disabled="tree.isLoading(parent) || undefined"
				class="mt-3 inline-flex items-center gap-1 rounded text-theme-sm font-medium text-brand-500 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:text-brand-400 dark:focus-visible:outline-brand-400"
				@click="tree.loadMore(parent)"
			>
				{{ $t('tree_load_more', { count: n(remaining) }) }}
			</button>
		</template>
	</div>
</template>
