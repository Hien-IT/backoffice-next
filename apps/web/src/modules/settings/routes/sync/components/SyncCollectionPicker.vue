<script setup lang="ts">
// Backoffice (spec 032 "Bổ sung 2026-12-25", D-214.3, FR-046, FR-051, recipe Q-65): which collections of the data model
// an export holds. `null` is every collection (the file as before); a list is those collections only. The API takes
// any name that has a row in the data model; this list offers the user collections and folders, then the system
// collections an admin added a field to.
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../../components/BoButton.vue';
import BoCheckbox from '../../../../../components/BoCheckbox.vue';
import BoIcon from '../../../../../components/BoIcon.vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoNotice from '../../../../../components/BoNotice.vue';
import BoRadio from '../../../../../components/BoRadio.vue';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { useRelationsStore } from '../../../../../stores/relations.ts';

const chosen = defineModel<string[] | null>({ required: true });
const { disabled = false } = defineProps<{ disabled?: boolean }>();

const { t } = useI18n();
const collectionsStore = useCollectionsStore();
const fieldsStore = useFieldsStore();
const relationsStore = useRelationsStore();

const id = useId();
const search = ref('');
/** The ticks, kept while "every collection" is the choice so that coming back finds them. */
const picked = ref<string[]>(chosen.value ?? []);
watch(chosen, (value) => value && (picked.value = value));

interface Entry {
	name: string;
	icon: string;
	/** The collections it is nested in, the closest first. */
	parents: string[];
	/** A folder of the Data Model: it has no table. */
	folder: boolean;
	/** A system collection: only the fields an admin added are in the data model. */
	custom: boolean;
}

const entries = computed<Entry[]>(() => {
	// The snapshot of the API holds the configured collections (with their folders), in the order of the Data Model.
	const own = collectionsStore.configuredCollections;
	const groupOf = new Map(own.map((c) => [c.collection, c.meta?.group ?? null]));

	const parents = (name: string) => {
		const seen = new Set<string>();
		for (let at = groupOf.get(name); at && !seen.has(at); at = groupOf.get(at)) seen.add(at);
		return [...seen];
	};

	// The data model holds a field of a system collection only when it has a row of its own (`meta`) that is not a
	// system one: the columns of the `backoffice_*` tables have none (measured 2026-12-25). Owner 2026-12-25: the
	// `bo_*` fields Backoffice adds are in every environment, so alone they do not list their collection; nor does
	// `$thumbnail`, which the fields store adds to `directus_files` and no data model holds.
	const system = new Set(
		fieldsStore.fields
			.filter((f) => /^(directus|backoffice)_/.test(f.collection) && f.meta && f.meta.system !== true)
			.filter((f) => !f.field.startsWith('bo_') && f.field !== '$thumbnail')
			.map((f) => f.collection),
	);

	return [
		...own.map((c) => ({
			name: c.collection,
			icon: c.icon ?? 'box',
			parents: parents(c.collection),
			folder: !c.schema,
			custom: false,
		})),
		...[...system].sort().map((name) => ({
			name,
			icon: collectionsStore.getCollection(name)?.icon ?? 'box',
			parents: [],
			folder: false,
			custom: true,
		})),
	];
});

const shown = computed(() => {
	const text = search.value.trim().toLowerCase();
	return entries.value.filter((entry) => entry.name.toLowerCase().includes(text));
});

/**
 * FR-051: what the ticked collections use and is not ticked: the other side of a relation, a junction, a folder; each
 * with the ticked ones that use it, which the list may have scrolled away (owner 2026-12-29).
 */
const related = computed(() => {
	const ticked = new Set(picked.value);
	const users = new Map<string, Set<string>>();

	const use = (name: string, by: string) => {
		if (ticked.has(by) && !ticked.has(name)) users.set(name, (users.get(name) ?? new Set()).add(by));
	};

	for (const relation of relationsStore.relations) {
		const others = [relation.related_collection, ...(relation.meta?.one_allowed_collections ?? [])].filter(
			(name): name is string => typeof name === 'string',
		);

		for (const other of others) {
			use(other, relation.collection);
			use(relation.collection, other);
		}
	}

	for (const name of ticked) {
		const group = collectionsStore.getCollection(name)?.meta?.group;
		if (group) use(group, name);
	}

	// A system collection is in every environment already (FR-050), whatever fields an admin added to it.
	return entries.value
		.filter((entry) => !entry.custom && users.has(entry.name))
		.map((entry) => ({ name: entry.name, by: [...users.get(entry.name)!] }));
});

const relatedNames = computed(() =>
	related.value
		.map(({ name, by }) => {
			const names = by.slice(0, 3).join(', ');
			const more = by.length - 3;
			return t('sync_export_related_by', {
				name,
				by: more > 0 ? t('sync_schema_scope_more', { names, count: more }) : names,
			});
		})
		.join(', '),
);

function set(names: Iterable<string>) {
	const next = new Set(names);
	picked.value = entries.value.filter((entry) => next.has(entry.name)).map((entry) => entry.name);
	chosen.value = picked.value;
}

/** A folder takes every collection inside it along, at every level (owner 2026-12-29). */
function toggle({ name, folder }: Entry, on: boolean | null) {
	const next = new Set(picked.value);
	const inside = folder ? entries.value.filter((entry) => entry.parents.includes(name)) : [];

	for (const row of [name, ...inside.map((entry) => entry.name)]) {
		if (on) next.add(row);
		else next.delete(row);
	}

	set(next);
}
</script>

<template>
	<div class="flex flex-col gap-3" data-testid="sync-collection-picker">
		<BoRadio
			:id="id"
			:model-value="chosen === null ? 'all' : 'some'"
			:label="t('sync_export_collections')"
			:items="[
				{ text: t('sync_export_collections_all'), value: 'all' },
				{ text: t('sync_export_collections_some'), value: 'some' },
			]"
			:columns="2"
			:disabled="disabled"
			@update:model-value="chosen = $event === 'all' ? null : picked"
		/>

		<template v-if="chosen !== null">
			<div
				role="group"
				:aria-labelledby="`${id}-label`"
				class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800"
			>
				<div class="flex flex-wrap items-center gap-3 border-b border-gray-200 px-3 py-2 dark:border-gray-800">
					<div class="w-full max-w-xs">
						<BoInput
							v-model="search"
							type="search"
							:placeholder="t('sync_export_collections_search')"
							:aria-label="t('sync_export_collections_search')"
						/>
					</div>
					<p class="m-0 text-theme-xs text-gray-500 dark:text-gray-400" aria-live="polite" data-testid="sync-picked">
						{{ t('sync_export_collections_count', { selected: picked.length, total: entries.length }) }}
					</p>
					<BoButton variant="ghost" size="sm" :disabled="disabled || picked.length === 0" @click="set([])">
						{{ t('deselect_all') }}
					</BoButton>
				</div>

				<ul class="custom-scrollbar m-0 max-h-80 list-none overflow-y-auto p-0 py-1">
					<li
						v-for="entry in shown"
						:key="entry.name"
						class="px-3 py-1.5"
						:style="{ paddingInlineStart: `${0.75 + entry.parents.length * 1.25}rem` }"
					>
						<BoCheckbox
							:model-value="picked.includes(entry.name)"
							:disabled="disabled"
							@update:model-value="toggle(entry, $event)"
						>
							<span class="inline-flex min-w-0 items-center gap-2">
								<BoIcon :name="entry.icon" size="sm" class="shrink-0 text-gray-500 dark:text-gray-400" />
								<span class="min-w-0 wrap-anywhere">
									<span class="font-mono text-xs">{{ entry.name }}</span>
									<!-- The space is real text: the two parts read as two words in the name of the checkbox. -->
									<span v-if="entry.custom" class="text-theme-xs text-gray-500 dark:text-gray-400">
										{{ ` ${t('sync_export_collections_custom_fields')}` }}
									</span>
								</span>
							</span>
						</BoCheckbox>
					</li>
					<li v-if="shown.length === 0" class="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
						{{ t('no_results') }}
					</li>
				</ul>
			</div>

			<BoNotice v-if="related.length > 0" type="info" data-testid="sync-related">
				<p class="m-0 wrap-anywhere">{{ t('sync_export_related', { names: relatedNames }) }}</p>
				<BoButton
					class="mt-2"
					variant="secondary"
					size="sm"
					:disabled="disabled"
					@click="set([...picked, ...related.map(({ name }) => name)])"
				>
					{{ t('sync_export_related_add', { count: related.length }, related.length) }}
				</BoButton>
			</BoNotice>
		</template>
	</div>
</template>
