<script setup lang="ts">
// Backoffice (spec 032, compare redesign trial; FR-009, FR-010, FR-016, FR-018): one group as a card with its rows. The
// tick of the group selects creates and updates only (never a delete). The data model reads as a tree: the fields and
// relations of a collection sit under it, next to the settings of the collection itself, because each is a row of its
// own (ticking the collection does not take its changed fields along).
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import BoCheckbox from '../../../../../components/BoCheckbox.vue';
import BoIcon from '../../../../../components/BoIcon.vue';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import type { GroupKey, SyncRow } from '../types.ts';
import { groupTickable } from '../use-sync.ts';
import SyncRowItem from './SyncRowItem.vue';

const props = defineProps<{
	group: GroupKey;
	rows: SyncRow[];
	all: SyncRow[];
	selected: Set<string>;
	state: 'all' | 'some' | 'none';
	isLocked: (row: SyncRow) => boolean;
	disabled?: boolean;
	/** D-214.3 (FR-052): a line under the header, with the full text as its `title` (the collections compared). */
	note?: { text: string; title: string } | undefined;
}>();

const emit = defineEmits<{
	toggle: [row: SyncRow, checked: boolean];
	toggleGroup: [checked: boolean];
}>();

const { t } = useI18n();
const collectionsStore = useCollectionsStore();
const fieldsStore = useFieldsStore();
const id = useId();
const open = ref(true);

const summary = computed(() => {
	const changes = props.all.filter((r) => r.state !== 'same').length;
	const selected = props.all.filter((r) => props.selected.has(r.id)).length;
	return t('sync_group_summary', { changes, selected }, changes);
});

const hasGroupTick = computed(() => props.all.some(groupTickable));

interface Node {
	key: string;
	/** The collection row when the whole collection is created or deleted: it is the head of the node. */
	own?: SyncRow;
	children: SyncRow[];
}

const tree = computed<Node[] | null>(() => {
	if (props.group !== 'schema') return null;
	const nodes = new Map<string, Node>();

	for (const row of props.rows) {
		const key = row.kind === 'collection' ? row.key : row.key.split('.')[0]!;
		const node = nodes.get(key) ?? { key, children: [] };
		nodes.set(key, node);
		if (row.kind === 'collection' && (row.state === 'source_only' || row.state === 'target_only')) node.own = row;
		else node.children.push(row);
	}

	return [...nodes.values()];
});

const icon = (node: Node) =>
	((node.own?.source?.['meta'] as { icon?: string } | undefined)?.icon ??
		collectionsStore.getCollection(node.key)?.icon ??
		'box') as string;

function ownHint(row: SyncRow) {
	if (row.state === 'target_only') {
		const items = row.impact?.items;
		return [t('sync_deletes_here'), items ? t('sync_impact_items', { count: items }, items) : '']
			.filter(Boolean)
			.join(' · ');
	}

	const fields = ((row.source?.['fields'] as { field: string }[] | undefined) ?? []).map((f) => f.field);
	return fields.length > 0
		? t('sync_creates_with_fields', { count: fields.length, fields: fields.join(', ') }, fields.length)
		: '';
}

const childName = (row: SyncRow) =>
	row.kind === 'collection' ? t('sync_collection_settings') : row.key.slice(row.key.indexOf('.') + 1);

function nodeState(node: Node): 'all' | 'some' | 'none' {
	const list = node.children.filter(groupTickable);
	const ticked = list.filter((r) => props.selected.has(r.id)).length;
	return ticked === 0 ? 'none' : ticked === list.length ? 'all' : 'some';
}

function toggleNode(node: Node, checked: boolean) {
	for (const row of node.children) {
		if (groupTickable(row) && props.selected.has(row.id) !== checked) emit('toggle', row, checked);
	}
}
</script>

<template>
	<section
		class="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
		:aria-labelledby="`${id}-title`"
		data-testid="sync-group"
	>
		<div class="flex items-center gap-3 px-4 py-3">
			<span class="flex w-5 shrink-0">
				<BoCheckbox
					:model-value="state === 'all'"
					:indeterminate="state === 'some'"
					:disabled="disabled || !hasGroupTick"
					:aria-label="t('sync_select_group', { group: t(`sync_group_${group}`) })"
					@update:model-value="emit('toggleGroup', $event === true)"
				/>
			</span>
			<button
				type="button"
				class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400"
				:aria-expanded="open"
				:aria-controls="`${id}-rows`"
				@click="open = !open"
			>
				<h2 :id="`${id}-title`" class="m-0 flex-1 text-sm font-medium text-gray-800 dark:text-white/90">
					{{ t(`sync_group_${group}`) }}
				</h2>
				<span class="text-theme-xs text-gray-500 dark:text-gray-400">{{ summary }}</span>
				<BoIcon
					name="expand_more"
					class="shrink-0 text-gray-500 transition-transform dark:text-gray-400"
					:class="open ? 'rotate-180' : ''"
				/>
			</button>
		</div>

		<p
			v-if="note"
			class="m-0 px-4 pb-3 text-theme-xs wrap-anywhere text-gray-500 dark:text-gray-400"
			:title="note.title"
			data-testid="sync-scope"
		>
			{{ note.text }}
		</p>

		<ul v-if="open" :id="`${id}-rows`" class="m-0 list-none p-0">
			<template v-if="tree">
				<template v-for="node in tree" :key="node.key">
					<SyncRowItem
						v-if="node.own"
						:row="node.own"
						:selected="selected.has(node.own.id)"
						:locked="isLocked(node.own)"
						:disabled="disabled"
						:hint="ownHint(node.own)"
						strong
						@toggle="(row, checked) => emit('toggle', row, checked)"
					/>
					<li v-else class="border-t border-gray-200 dark:border-gray-800" data-testid="sync-collection">
						<div class="flex items-center gap-3 bg-gray-50 px-4 py-2 dark:bg-white/[0.03]">
							<span class="flex w-5 shrink-0">
								<BoCheckbox
									:model-value="nodeState(node) === 'all'"
									:indeterminate="nodeState(node) === 'some'"
									:disabled="disabled || !node.children.some(groupTickable)"
									:aria-label="t('sync_select_group', { group: node.key })"
									@update:model-value="toggleNode(node, $event === true)"
								/>
							</span>
							<BoIcon :name="icon(node)" size="sm" class="shrink-0 text-gray-500 dark:text-gray-400" />
							<span class="min-w-0 flex-1 text-sm wrap-anywhere">
								<span class="font-medium text-gray-800 dark:text-white/90">{{ node.key }}</span>
								<span class="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
									{{ t('sync_kind_collection') }}
								</span>
							</span>
						</div>
						<ul class="m-0 list-none p-0">
							<SyncRowItem
								v-for="row in node.children"
								:key="row.id"
								:row="row"
								:name="childName(row)"
								:mono="row.kind !== 'collection'"
								:hide-kind="row.kind === 'collection'"
								:selected="selected.has(row.id)"
								:locked="isLocked(row)"
								:disabled="disabled"
								indent
								@toggle="(r, checked) => emit('toggle', r, checked)"
							/>
						</ul>
					</li>
				</template>
			</template>

			<template v-else>
				<SyncRowItem
					v-for="row in rows"
					:key="row.id"
					:row="row"
					:name="group === 'settings' ? fieldsStore.getField('directus_settings', row.key)?.name : undefined"
					:hide-kind="group === 'settings'"
					:selected="selected.has(row.id)"
					:locked="isLocked(row)"
					:disabled="disabled"
					@toggle="(r, checked) => emit('toggle', r, checked)"
				/>
			</template>
		</ul>
	</section>
</template>
