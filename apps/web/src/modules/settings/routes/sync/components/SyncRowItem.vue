<script setup lang="ts">
// Backoffice (spec 032, compare redesign trial): one compared row. The tick, the name as the button that opens what
// applying it changes here (under the row, no dialog), the state in words. One short change reads on the row itself.
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import BoCheckbox from '../../../../../components/BoCheckbox.vue';
import BoIcon from '../../../../../components/BoIcon.vue';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { inlineChange, propertyLabel, show } from '../changes.ts';
import type { SyncRow } from '../types.ts';
import { tickable } from '../use-sync.ts';
import SyncChanges from './SyncChanges.vue';

const props = defineProps<{
	row: SyncRow;
	selected: boolean;
	locked: boolean;
	disabled?: boolean | undefined;
	/** Shown instead of the row label (a field inside its collection). */
	name?: string | undefined;
	/** Shown instead of the changed properties (what creating or deleting a collection takes along). */
	hint?: string | undefined;
	mono?: boolean;
	strong?: boolean;
	indent?: boolean;
	/** The name already says the kind (the settings of a collection inside its collection). */
	hideKind?: boolean;
}>();

const emit = defineEmits<{ toggle: [row: SyncRow, checked: boolean] }>();

const { t } = useI18n();
const fieldsStore = useFieldsStore();
const id = useId();
const open = ref(false);

const label = (path: string) =>
	propertyLabel(props.row, path, (collection, field) => fieldsStore.getField(collection, field)?.name, t);

const inline = computed(() => inlineChange(props.row));
const expandable = computed(
	() =>
		props.row.state !== 'same' &&
		!inline.value &&
		!!(props.row.changes?.length || props.row.source || props.row.target),
);

const summary = computed(() => {
	if (props.hint) return props.hint;
	const labels = (props.row.changes ?? []).map((change) => label(change.path));
	return labels.length > 3 ? `${labels.slice(0, 3).join(', ')} +${labels.length - 3}` : labels.join(', ');
});

// FR-050: a row blocked by something this environment lacks names it ("collection customers").
const missing = computed(() =>
	(props.row.missing ?? [])
		.map((id) => {
			const kind = id.slice(id.indexOf('/') + 1, id.indexOf(':'));
			return `${t(`sync_kind_${kind}`).toLocaleLowerCase()} ${id.slice(id.indexOf(':') + 1)}`;
		})
		.join(', '),
);

const note = computed(() => {
	if (missing.value) return t('sync_needs_missing', { names: missing.value });
	return props.row.reason ? t(props.row.reason) : props.locked ? t('sync_deleted_with') : '';
});

// Badge "light" recipe; BoChip keeps its own gray under a color class, so the state colors were lost (measured).
const CHIP: Record<SyncRow['state'], string> = {
	same: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300',
	changed: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
	source_only: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
	target_only: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
};
</script>

<template>
	<li class="border-t border-gray-200 dark:border-gray-800" data-testid="sync-row">
		<div class="flex items-center gap-3 py-2.5 pe-4" :class="indent ? 'ps-11' : 'ps-4'">
			<span class="flex w-5 shrink-0">
				<BoCheckbox
					v-if="row.state !== 'same'"
					:model-value="selected"
					:disabled="disabled || !tickable(row) || locked"
					:aria-label="t('sync_select_row', { name: row.label })"
					@update:model-value="emit('toggle', row, $event === true)"
				/>
			</span>

			<component
				:is="expandable ? 'button' : 'div'"
				class="flex min-w-0 flex-1 items-center gap-2 rounded text-start text-sm"
				v-bind="
					expandable
						? {
								type: 'button',
								'aria-expanded': open,
								'aria-controls': id,
								class:
									'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400',
							}
						: {}
				"
				@click="expandable && (open = !open)"
			>
				<span class="min-w-0 flex-1 wrap-anywhere">
					<span
						class="text-gray-800 dark:text-white/90"
						:class="[mono ? 'font-mono text-xs' : '', strong ? 'font-medium' : '']"
					>
						{{ name ?? row.label }}
					</span>
					<span v-if="!hideKind" class="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
						{{ t(`sync_kind_${row.kind}`) }}
					</span>
					<span v-if="inline" class="ms-2 font-mono text-xs text-gray-500 dark:text-gray-400">
						<template v-if="row.group !== 'settings' && row.group !== 'translations'">
							{{ label(inline.path) }}:
						</template>
						<del v-if="inline.target !== null && inline.target !== ''">{{ show(inline.target) }}</del>
						<template v-else>—</template>
						<BoIcon name="arrow_forward" size="sm" class="mx-1 align-middle rtl:rotate-180" />
						<span class="sr-only">{{ t('sync_after_apply') }}</span>
						<span class="text-gray-800 dark:text-white/90">{{ show(inline.source) }}</span>
					</span>
					<span
						v-else-if="summary"
						class="ms-2 text-theme-xs"
						:class="
							row.state === 'target_only' ? 'text-error-700 dark:text-error-400' : 'text-gray-500 dark:text-gray-400'
						"
					>
						{{ summary }}
					</span>
					<span v-if="note" class="block text-theme-xs wrap-anywhere text-gray-500 dark:text-gray-400">{{ note }}</span>
				</span>
				<BoIcon
					v-if="expandable"
					name="expand_more"
					class="shrink-0 text-gray-500 transition-transform dark:text-gray-400"
					:class="open ? 'rotate-180' : ''"
				/>
			</component>

			<span
				class="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-theme-xs font-medium"
				:class="CHIP[row.state]"
			>
				{{ t(`sync_state_${row.state}`) }}
			</span>
		</div>

		<div
			v-if="expandable && open"
			:id="id"
			class="border-t border-gray-200 bg-gray-50 px-4 py-3 sm:ps-12 dark:border-gray-800 dark:bg-white/[0.03]"
		>
			<SyncChanges :row="row" />
		</div>
	</li>
</template>
