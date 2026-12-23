<script setup lang="ts">
// Backoffice (spec 043, D-239, recipe Q-63; no DR counterpart): the tabular layout in grid mode: cells edited in place,
// a Save bar above the grid, new rows at its end. In the item drawer and in a preview it is the tabular layout.
import type { Field, Item, PrimaryKey } from '@directus/types';
import { partition } from 'lodash-es';
import { computed, nextTick, onMounted, onUpdated, useAttrs, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import BoButton from '../../components/BoButton.vue';
import BoDialog from '../../components/BoDialog.vue';
import BoIcon from '../../components/BoIcon.vue';
import BoNotice from '../../components/BoNotice.vue';
import type { BoTableGrid } from '../../components/BoTable.vue';
import type { FormField } from '../../components/form/types.ts';
import RenderDisplay from '../../components/render/RenderDisplay.vue';
import type { ManualSortData } from '../../composables/use-items.ts';
import { getItemRoute } from '../../utils/get-item-route.ts';
import Tabular from '../tabular/Tabular.vue';
import type { HeaderRaw, Sort } from '../tabular/types.ts';
import SpreadsheetEditor from './SpreadsheetEditor.vue';
import { isTyped } from './editable.ts';
import { type Editing, type Errors, ROW, type SaveNotice } from './types.ts';
import { useGridKeys } from './use-grid-keys.ts';

// The rest of the layout state goes to the tabular component.
defineOptions({ name: 'LayoutBoSpreadsheet', inheritAttrs: false });

const props = defineProps<{
	collection: string;
	primaryKeyField?: Field | null | undefined;
	fieldsInCollection: Field[];
	tableHeaders: HeaderRaw[];
	fields: string[];
	sortField?: string | null | undefined;
	gridMode: boolean;
	rows: Item[];
	errors: Errors;
	editing: Editing | null;
	saving: boolean;
	notice: SaveNotice | null;
	needsReload: boolean;
	changeCount: number;
	hasEdits: boolean;
	confirmOpen: boolean;
	canEdit: (key: PrimaryKey, field: string) => boolean;
	isNewRow: (key: PrimaryKey) => boolean;
	isEmptyRow: (key: PrimaryKey) => boolean;
	isOffPage: (key: PrimaryKey) => boolean;
	isChanged: (key: PrimaryKey, field: string) => boolean;
	startEdit: (key: PrimaryKey, field: string) => boolean;
	acceptEdit: () => void;
	removeNewRow: (key: PrimaryKey) => void;
	save: () => Promise<boolean>;
	refresh: () => void;
	confirmDiscard: () => Promise<boolean>;
	answerDiscard: (discard: boolean) => void;
	toPage: (page: number) => void;
	onSortChange: (sort: Sort | null) => void;
	changeManualSort: (data: ManualSortData) => Promise<void>;
	resetPresetAndRefresh: () => Promise<void>;
}>();

const emit = defineEmits<{
	'update:editing': [value: Editing | null];
	'update:limit': [value: number];
	'update:fields': [value: string[]];
	'update:tableHeaders': [value: HeaderRaw[]];
}>();

const attrs = useAttrs();
const { t } = useI18n();
const id = useId();

const gridElement = useTemplateRef<HTMLElement>('gridElement');
const noticeElement = useTemplateRef<InstanceType<typeof BoNotice>>('noticeElement');

const keyOf = (row: Item): PrimaryKey => row[props.primaryKeyField?.field ?? 'id'];

/* ------------------------------------------------------------------ cells */

/** The columns as Tabular.vue shows them: the pinned ones first (D-241). */
const shownFields = computed(() =>
	partition(props.tableHeaders, 'pinned')
		.flat()
		.map(({ value }) => value),
);

const { onKeydown, onFocusin, syncTabStop, currentCell, nextEditable } = useGridKeys(gridElement, edit, (cell) => {
	const row = rowOf(cell);
	return !!row && props.isNewRow(keyOf(row));
});

onMounted(syncTabStop);

onUpdated(() => {
	syncTabStop();
	// The rows read after a save replace the cell that had the focus.
	if (refocus && document.activeElement === document.body) currentCell()?.focus();
});

let refocus = false;

function cellOf(key: PrimaryKey, field: string) {
	const index = props.rows.findIndex((row) => keyOf(row) === key);
	const row = gridElement.value?.querySelector('tbody')?.rows[index];
	return row?.querySelector<HTMLElement>(`[data-grid-col="${CSS.escape(field)}"]`) ?? null;
}

function rowOf(element: HTMLElement): Item | undefined {
	const row = element.closest<HTMLTableRowElement>('tbody tr');
	return row ? props.rows[row.sectionRowIndex] : undefined;
}

function edit(cell: HTMLElement): boolean {
	const row = rowOf(cell);
	if (!row) return false;
	const key = keyOf(row);
	return props.startEdit(key, cell.dataset['gridCol']!) || (props.isEmptyRow(key) && editFirst(key));
}

const editFirst = (key: PrimaryKey) => !!firstField.value && props.startEdit(key, firstField.value);

function onDblclick(event: MouseEvent) {
	const target = event.target as HTMLElement;
	const cell = target.closest<HTMLElement>('td[data-grid-col]');
	if (cell && !target.closest('[data-grid-editor]')) edit(cell);
}

/** The row that was edited when the mouse button went down: its editor is closed again by the time of the click. */
let editedOnPress: PrimaryKey | undefined;

/** One click edits a cell of a new row; the empty row is one button ("Add Item") that opens its first cell. */
function onClick(event: MouseEvent) {
	const target = event.target as HTMLElement;
	const row = rowOf(target);
	if (!row || target.closest('[data-grid-editor], button')) return;

	const cell = target.closest<HTMLElement>('td[data-grid-col]');
	if (props.isEmptyRow(keyOf(row)) && editedOnPress !== keyOf(row)) editFirst(keyOf(row));
	else if (cell && props.isNewRow(keyOf(row))) props.startEdit(keyOf(row), cell.dataset['gridCol']!);
}

async function closeEditor(accept: boolean, focus: 'cell' | 'next' | 'previous' | null) {
	if (!props.editing) return;
	const { key, field } = props.editing;
	if (accept) props.acceptEdit();
	else emit('update:editing', null);
	await nextTick();

	const cell = cellOf(key, field);
	if (!focus || !cell) return;
	const next = focus === 'cell' ? undefined : nextEditable(cell, focus === 'next' ? 1 : -1);
	if (next && edit(next)) return;
	cell.focus();
}

const isEditing = (row: Item, field: string) => props.editing?.field === field && props.editing.key === keyOf(row);

const editedField = computed(
	() => props.fieldsInCollection.find(({ field }) => field === props.editing?.field) as FormField,
);

/** The error of a cell; the first cell also shows the error of its row (FR-044b). */
function errorOf(row: Item, field: string): string | undefined {
	const rowErrors = props.errors[keyOf(row)];
	if (!rowErrors) return undefined;
	const messages = [rowErrors[field], field === shownFields.value[0] ? rowErrors[ROW] : undefined];
	return messages.filter(Boolean).join(' ') || undefined;
}

const errorId = (row: Item, field: string) => `${id}-${keyOf(row)}-${field}`;

/** The cell the empty row opens: a text or number box if there is one, so that typing works at once. */
const firstField = computed(() => {
	const last = props.rows.at(-1);
	if (!last || !props.isEmptyRow(keyOf(last))) return undefined;
	const editable = shownFields.value.filter((field) => props.canEdit(keyOf(last), field));
	return editable.find((name) => isTyped(props.fieldsInCollection.find(({ field }) => field === name)!)) ?? editable[0];
});

/** "Add Item" of the empty row, away while the row is edited. */
const isAddRow = (row: Item) => props.isEmptyRow(keyOf(row)) && props.editing?.key !== keyOf(row);
const isLabelCell = (row: Item, field: string) => isAddRow(row) && field === shownFields.value[0];

// relative: the editor, the mark and the sr-only texts are placed in the cell, not in the page. scroll-mt: a focused
// cell is not left under the sticky header.
const CELL =
	'relative scroll-mt-12 focus:outline-2 focus:-outline-offset-2 focus:outline-brand-500 dark:focus:outline-brand-400';
// after: the edge line of the last pinned column.
const CELL_INVALID = 'after:hidden shadow-[inset_0_0_0_1px] shadow-error-600 dark:shadow-error-400';

const grid = computed<BoTableGrid | undefined>(() => {
	if (!props.gridMode) return undefined;

	return {
		attrs: { 'aria-describedby': `${id}-hint` },
		isDataRow: (row) => !props.isNewRow(keyOf(row)),
		cell(row, field) {
			const error = errorOf(row, field);

			return {
				tabindex: -1,
				'data-grid-col': field,
				// Enter on the "Add Item" cell opens the row, also when its own field cannot be edited.
				'aria-readonly': props.canEdit(keyOf(row), field) ? 'false' : isLabelCell(row, field) ? undefined : 'true',
				'aria-invalid': error ? 'true' : undefined,
				'aria-describedby': error ? errorId(row, field) : undefined,
				class: [CELL, error ? CELL_INVALID : ''],
			};
		},
	};
});

/* ------------------------------------------------------------------ the tabular layout */

/** Asks first when the action would lose the changes (FR-042). */
async function guarded(action: () => void) {
	if (!props.hasEdits || (await props.confirmDiscard())) action();
}

function tabularProps(): any {
	const { collection, primaryKeyField, tableHeaders, fields, sortField, toPage, onSortChange } = props;

	const shared = {
		...attrs,
		collection,
		primaryKeyField,
		tableHeaders,
		fields,
		items: props.rows,
		changeManualSort: props.changeManualSort,
		resetPresetAndRefresh: props.resetPresetAndRefresh,
		sortField,
		toPage,
		onSortChange,
		'onUpdate:limit': (value: number) => emit('update:limit', value),
		'onUpdate:fields': (value: string[]) => emit('update:fields', value),
		'onUpdate:tableHeaders': (value: HeaderRaw[]) => emit('update:tableHeaders', value),
	};

	if (!props.gridMode) return shared;

	return {
		...shared,
		grid: grid.value,
		// No sorting by drag while there are changes (FR-042a); a row dropped after the new rows goes to the last item.
		sortField: props.hasEdits ? undefined : sortField,
		changeManualSort: ({ item, to }: ManualSortData) => {
			const last = props.rows.filter((row) => !props.isNewRow(keyOf(row))).at(-1);
			return props.changeManualSort({ item, to: props.isNewRow(to) && last ? keyOf(last) : to });
		},
		toPage: (page: number) => guarded(() => toPage(page)),
		onSortChange: (sort: Sort | null) => guarded(() => onSortChange(sort)),
		'onUpdate:limit': (value: number) => guarded(() => emit('update:limit', value)),
		'onUpdate:fields': (value: string[]) => {
			const removed = fields.filter((field) => !value.includes(field));
			const losesChanges = props.rows.some((row) => removed.some((field) => props.isChanged(keyOf(row), field)));
			if (losesChanges) guarded(() => emit('update:fields', value));
			else emit('update:fields', value);
		},
	};
}

/* ------------------------------------------------------------------ save, discard, new rows */

async function onSave() {
	const saved = await props.save();
	await nextTick();

	if (saved || !props.notice) {
		refocus = true;
		currentCell()?.focus();
	} else {
		(noticeElement.value?.$el as HTMLElement | undefined)?.focus();
	}
}

function goToError() {
	gridElement.value?.querySelector<HTMLElement>('td[aria-invalid="true"]')?.focus();
}

async function onRemoveNewRow(row: Item) {
	const index = props.rows.indexOf(row);
	props.removeNewRow(keyOf(row));
	await nextTick();
	// The row that took its place.
	gridElement.value?.querySelector('tbody')?.rows[index]?.querySelector<HTMLElement>('td[data-grid-col]')?.focus();
}

// The row is drawn by the table: one tint over all its cells, the checkbox and the last column included. Opaque in dark
// too: pinned cells (D-241) take the color of the row.
const ADD_ROW =
	'[&_tr:has([data-add-row])]:cursor-pointer [&_tr:has([data-add-row]):hover]:bg-brand-50 dark:[&_tr:has([data-add-row]):hover]:bg-[color-mix(in_srgb,var(--color-brand-500)_10%,var(--color-gray-dark))]';

const ROW_BTN =
	'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
</script>

<template>
	<div data-layout="bo-spreadsheet" class="flex h-full min-h-0 flex-col">
		<template v-if="gridMode">
			<!-- The status stays in the DOM, so that a screen reader announces the count (FR-049b). -->
			<div
				:class="
					changeCount > 0
						? 'sticky top-(--bo-sticky-top,0px) z-3 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2 dark:border-gray-800 dark:bg-gray-900'
						: 'sr-only'
				"
			>
				<span role="status" class="text-sm font-medium text-gray-800 dark:text-white/90">
					{{ $t('spreadsheet_unsaved_count', changeCount) }}
				</span>
				<template v-if="changeCount > 0">
					<span class="text-theme-sm text-gray-500 dark:text-gray-400">{{ $t('spreadsheet_batch_blocked') }}</span>
					<div class="ms-auto flex items-center gap-3">
						<BoButton variant="secondary" :disabled="saving" @click="confirmDiscard">
							{{ $t('spreadsheet_cancel') }}
						</BoButton>
						<BoButton icon="check" :loading="saving" :disabled="needsReload" @click="onSave">
							{{ $t('spreadsheet_save') }}
						</BoButton>
					</div>
				</template>
			</div>

			<BoNotice v-if="notice" ref="noticeElement" type="danger" tabindex="-1" class="mb-4 shrink-0 outline-hidden">
				<p v-for="message in notice.messages" :key="message" class="m-0">{{ message }}</p>
				<div v-if="notice.kind === 'unknown' || Object.keys(errors).length > 0" class="mt-3">
					<BoButton v-if="notice.kind === 'unknown'" variant="secondary" @click="refresh">
						{{ $t('spreadsheet_reload') }}
					</BoButton>
					<BoButton v-else variant="secondary" @click="goToError">{{ $t('spreadsheet_go_to_error') }}</BoButton>
				</div>
			</BoNotice>

			<span :id="`${id}-hint`" class="sr-only">{{ $t('spreadsheet_edit_hint') }}</span>
		</template>

		<!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- keys and clicks of the cells -->
		<div
			ref="gridElement"
			class="min-h-0 flex-1"
			:class="ADD_ROW"
			@keydown.capture="gridMode && onKeydown($event)"
			@focusin="gridMode && ((refocus = false), onFocusin($event))"
			@mousedown.capture="editedOnPress = editing?.key"
			@click.capture="gridMode && onClick($event)"
			@dblclick="gridMode && onDblclick($event)"
		>
			<Tabular v-bind="tabularProps()">
				<template v-if="gridMode" #cell="{ item, column, display }">
					<!-- "Add Item" runs over the empty cells after it. -->
					<div :class="isEmptyRow(keyOf(item)) ? 'whitespace-nowrap' : 'truncate'">
						<!-- FR-049b: a cell is read with its column, a new row with its name. -->
						<span class="sr-only">
							{{ isNewRow(keyOf(item)) ? `${t('spreadsheet_new_row')}, ` : '' }}{{ column.label }}:
						</span>
						<span
							v-if="errorOf(item, column.key)"
							class="text-error-600 dark:text-error-400"
							:title="errorOf(item, column.key)!"
						>
							<BoIcon name="error" size="sm" class="me-1 align-middle" />
							<span :id="errorId(item, column.key)" class="sr-only">{{ errorOf(item, column.key) }}</span>
						</span>
						<template v-if="isEmptyRow(keyOf(item))">
							<span
								v-if="isLabelCell(item, column.key)"
								data-add-row
								class="font-medium text-brand-600 dark:text-brand-400"
							>
								{{ t('spreadsheet_add_item') }}
							</span>
						</template>
						<!-- The temporary key of a new row is not a value. -->
						<RenderDisplay
							v-else-if="!isNewRow(keyOf(item)) || (column.key in item && column.key !== primaryKeyField?.field)"
							v-bind="display as any"
						/>
					</div>
					<template v-if="isChanged(keyOf(item), column.key)">
						<span
							aria-hidden="true"
							data-changed
							class="absolute end-0 top-0 border-s-8 border-t-8 border-s-transparent border-t-brand-500 dark:border-t-brand-400"
						/>
						<span class="sr-only">{{ t('spreadsheet_cell_changed') }}</span>
					</template>
					<SpreadsheetEditor
						v-if="isEditing(item, column.key)"
						:field="editedField"
						:model-value="editing!.value"
						:label="column.label"
						:error="errorOf(item, column.key)"
						:primary-key="isNewRow(keyOf(item)) ? '+' : keyOf(item)"
						@update:model-value="emit('update:editing', { ...editing!, value: $event, touched: true })"
						@accept="closeEditor(true, $event)"
						@cancel="closeEditor(false, 'cell')"
					/>
				</template>

				<template v-if="gridMode" #item-select="{ item }">
					<span
						class="-mx-2 flex items-center justify-center text-theme-xs font-medium text-brand-600 dark:text-brand-400"
					>
						<BoIcon v-if="isEmptyRow(keyOf(item))" name="add" />
						<template v-else>{{ t('spreadsheet_new') }}</template>
					</span>
				</template>

				<template v-if="gridMode" #append="{ item }">
					<button
						v-if="isNewRow(keyOf(item)) && !isEmptyRow(keyOf(item))"
						type="button"
						tabindex="-1"
						data-grid-col="$open"
						:class="ROW_BTN"
						:disabled="saving"
						:aria-label="t('spreadsheet_remove_new_row')"
						:title="t('spreadsheet_remove_new_row')"
						@click="onRemoveNewRow(item)"
					>
						<BoIcon name="close" size="sm" />
					</button>
					<template v-else-if="!isNewRow(keyOf(item))">
						<span
							v-if="isOffPage(keyOf(item))"
							class="inline-flex h-7 w-7 items-center justify-center text-warning-700 dark:text-warning-400"
							:title="t('spreadsheet_row_off_page')"
						>
							<BoIcon name="visibility_off" size="sm" :label="t('spreadsheet_row_off_page')" />
						</span>
						<RouterLink
							:to="getItemRoute(collection, keyOf(item))"
							tabindex="-1"
							data-grid-col="$open"
							:class="ROW_BTN"
							:aria-label="t('navigate_to_item')"
							:title="t('navigate_to_item')"
						>
							<BoIcon name="launch" size="sm" />
						</RouterLink>
					</template>
				</template>

				<template v-if="$slots['error']" #error="scope"><slot name="error" v-bind="scope" /></template>
				<template v-if="$slots['no-results']" #no-results><slot name="no-results" /></template>
				<template v-if="$slots['no-items']" #no-items><slot name="no-items" /></template>
			</Tabular>
		</div>

		<BoDialog
			:open="confirmOpen"
			:title="$t('unsaved_changes')"
			:description="$t('unsaved_changes_copy')"
			:fallback-focus="currentCell()"
			@update:open="!$event && answerDiscard(false)"
		>
			<template #actions>
				<BoButton variant="secondary" @click="answerDiscard(true)">{{ $t('discard_changes') }}</BoButton>
				<BoButton @click="answerDiscard(false)">{{ $t('keep_editing') }}</BoButton>
			</template>
		</BoDialog>
	</div>
</template>
