<script setup lang="ts">
// Backoffice (spec 032, compare redesign trial): what applying one row changes here, under the row itself. A changed row
// reads from "here now" to "after apply"; two objects show as one line diff; a row on one side only lists what it holds.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { jsonLines, propertyLabel, show, sideEntries } from '../changes.ts';
import type { SyncRow } from '../types.ts';

const props = defineProps<{ row: SyncRow }>();

const { t } = useI18n();
const fieldsStore = useFieldsStore();
const fieldName = (collection: string, field: string) => fieldsStore.getField(collection, field)?.name;
const label = (path: string) => propertyLabel(props.row, path, fieldName, t);

const changes = computed(() =>
	(props.row.changes ?? []).map((change) => ({ ...change, label: label(change.path), lines: jsonLines(change) })),
);

const side = computed(() =>
	changes.value.length > 0 ? [] : sideEntries(props.row).map((entry) => ({ ...entry, label: label(entry.path) })),
);

const TH = 'py-1.5 pe-4 text-theme-xs font-medium text-gray-500 dark:text-gray-400';
const VALUE = 'm-0 font-mono text-xs whitespace-pre-wrap wrap-anywhere';
const LINE = {
	'+': 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
	'-': 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
	' ': 'text-gray-700 dark:text-gray-300',
};
</script>

<template>
	<table v-if="changes.length > 0" class="w-full table-fixed border-collapse text-start text-sm">
		<caption class="sr-only">{{ row.label }}</caption>
		<thead>
			<tr>
				<th scope="col" class="w-1/4 text-start" :class="TH">{{ t('sync_property') }}</th>
				<th scope="col" class="text-start" :class="TH">{{ t('sync_here_now') }}</th>
				<th scope="col" class="text-start" :class="TH">{{ t('sync_after_apply') }}</th>
			</tr>
		</thead>
		<tbody>
			<tr
				v-for="change in changes"
				:key="change.path"
				class="border-t border-gray-200 align-top dark:border-gray-800"
				data-testid="sync-change"
			>
				<th
					scope="row"
					class="py-2 pe-4 text-start text-sm font-normal wrap-anywhere text-gray-800 dark:text-white/90"
					:title="change.path"
				>
					{{ change.label }}
				</th>
				<td v-if="change.lines" colspan="2" class="py-2">
					<pre
						:class="VALUE"
					><span v-for="(line, n) in change.lines" :key="n" class="block px-1" :class="LINE[line.sign]">{{ line.sign }} {{ line.text }}</span></pre>
				</td>
				<template v-else>
					<td class="py-2 pe-4">
						<pre
							:class="VALUE"
							class="text-gray-500 dark:text-gray-400"
						><del v-if="change.target !== null && change.target !== ''">{{ show(change.target) }}</del><template v-else>—</template></pre>
					</td>
					<td class="py-2">
						<pre :class="VALUE" class="text-gray-800 dark:text-white/90">{{ show(change.source) }}</pre>
					</td>
				</template>
			</tr>
		</tbody>
	</table>

	<div v-else-if="side.length > 0">
		<p
			class="m-0 mb-2 text-sm"
			:class="row.state === 'target_only' ? 'text-error-700 dark:text-error-400' : 'text-gray-500 dark:text-gray-400'"
		>
			{{ t(row.state === 'target_only' ? 'sync_only_target_note' : 'sync_only_source_note') }}
		</p>
		<table class="w-full table-fixed border-collapse text-start text-sm">
			<caption class="sr-only">{{ row.label }}</caption>
			<thead>
				<tr>
					<th scope="col" class="w-1/4 text-start" :class="TH">{{ t('sync_property') }}</th>
					<th scope="col" class="text-start" :class="TH">{{ t('value') }}</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="entry in side" :key="entry.path" class="border-t border-gray-200 align-top dark:border-gray-800">
					<th
						scope="row"
						class="py-2 pe-4 text-start text-sm font-normal wrap-anywhere text-gray-800 dark:text-white/90"
						:title="entry.path"
					>
						{{ entry.label }}
					</th>
					<td class="py-2">
						<pre :class="VALUE" class="text-gray-800 dark:text-white/90">{{ show(entry.value) }}</pre>
					</td>
				</tr>
			</tbody>
		</table>
	</div>
</template>
