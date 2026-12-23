<script setup lang="ts">
// Backoffice (spec 043, recipe Q-61): checkbox, title (opens or selects the item), second line, expand button.
import type { Item } from '@directus/types';
import { computed, inject } from 'vue';
import BoCheckbox from '../../components/BoCheckbox.vue';
import BoIcon from '../../components/BoIcon.vue';
import RenderTemplate from '../../components/render/RenderTemplate.vue';
import { TREE } from './types.ts';

const props = defineProps<{ item: Item }>();

const tree = inject(TREE)!;

const id = computed(() => tree.pkOf(props.item));
const label = computed(() => tree.labelOf(props.item));
const isOpen = computed(() => tree.isOpen(id.value));

const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
const ICON_BTN = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300 ${FOCUS}`;
</script>

<template>
	<div class="flex min-h-9 items-center gap-3">
		<BoCheckbox
			v-if="tree.showSelect() !== 'none' && !tree.readonly()"
			:model-value="tree.isSelected(id)"
			:aria-label="$t('select_item_key', { item: label })"
			@update:model-value="tree.select(id, $event)"
		/>
		<div class="min-w-0 flex-1">
			<component
				:is="tree.readonly() ? 'span' : 'button'"
				:type="tree.readonly() ? undefined : 'button'"
				class="block w-full truncate rounded text-start text-sm text-gray-800 dark:text-white/90"
				:class="tree.readonly() ? '' : ['tree-title cursor-pointer', FOCUS]"
				@click="tree.onClick(item, $event)"
			>
				<RenderTemplate :collection="tree.collection()" :item="item" :template="tree.template()" />
			</component>
			<div v-if="tree.subtitle()" class="truncate text-theme-xs text-gray-500 dark:text-gray-400">
				<RenderTemplate :collection="tree.collection()" :item="item" :template="tree.subtitle()!" />
			</div>
		</div>
		<button
			v-if="tree.hasChildren(id)"
			type="button"
			:class="ICON_BTN"
			:aria-expanded="isOpen"
			:aria-label="$t(isOpen ? 'tree_collapse' : 'tree_expand', { item: label })"
			@click="tree.toggle(item)"
		>
			<BoIcon :name="isOpen ? 'unfold_less' : 'unfold_more'" size="sm" />
		</button>
	</div>
</template>
