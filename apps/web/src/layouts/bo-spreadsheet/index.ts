// Backoffice (spec 043, D-239, recipe Q-63; no DR counterpart): the tabular layout with cells that are edited in place.
// The state of the tabular layout runs under the preset key of this layout. Changes stay on the page until Save sends
// them: the new rows in one POST, then the changed fields of the existing items in one PATCH. Each request is written
// whole or not at all by the API.
import type { Field, Item, PrimaryKey } from '@directus/types';
import { getEndpoint } from '@directus/utils';
import { useEventListener } from '@vueuse/core';
import { isNil } from 'lodash-es';
import { computed, defineAsyncComponent, type Ref, ref, toRefs, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { requestEndpoint, sdk } from '../../api/sdk.ts';
import { getDefaultValuesFromFields } from '../../components/form/utils/get-default-values-from-fields.ts';
import { validateItem } from '../../components/form/utils/validate-item.ts';
import { notify } from '../../composables/use-notices.ts';
import { useCollectionPermissions } from '../../composables/use-permissions/index.ts';
import { isFieldAllowed } from '../../composables/use-permissions/utils/is-field-allowed.ts';
import { translateAPIError } from '../../lang/index.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useUserStore } from '../../stores/user.ts';
import tabular from '../tabular/index.ts';
import type { LayoutOptions, LayoutQuery } from '../tabular/types.ts';
import { defineLayout } from '../types.ts';
import { isEditable, isSameValue } from './editable.ts';
import { type Editing, type Edits, type Errors, type NewRow, ROW, type SaveNotice } from './types.ts';

/** The part of the tabular state this layout uses. */
type TabularState = {
	items: Ref<Item[]>;
	itemCount: Ref<number | null>;
	error: Ref<unknown>;
	primaryKeyField: Ref<Field | null>;
	fieldsInCollection: Ref<Field[]>;
	activeFields: Ref<(Field & { key: string })[]>;
	tableRowHeight: Ref<number>;
	clearCountCache: () => void;
	refresh: () => void;
};

type APIErrors = { extensions?: { code?: string; field?: string; value?: unknown } & Record<string, unknown> }[];

const isBlank = (value: unknown) => isNil(value) || value === '';

export default defineLayout<LayoutOptions, LayoutQuery>({
	id: 'bo-spreadsheet',
	name: '$t:layout-bo-spreadsheet',
	icon: 'table_view',
	component: defineAsyncComponent(() => import('./Spreadsheet.vue')),
	slots: {
		options: defineAsyncComponent(() => import('./SpreadsheetOptions.vue')),
		sidebar: () => undefined,
		actions: tabular.slots.actions,
	},
	headerShadow: false,
	setup(props, context) {
		const { t, te } = useI18n();
		const permissionsStore = usePermissionsStore();
		const userStore = useUserStore();

		const { collection } = toRefs(props);
		const { createAllowed } = useCollectionPermissions(collection as Ref<string>);

		const state = tabular.setup(props, context);
		const { items, itemCount, error, primaryKeyField, fieldsInCollection, activeFields, tableRowHeight, ...table } =
			state as unknown as TabularState;

		const edits = ref<Edits>({});
		// The item of each changed row as it was read: the row stays shown when a refresh no longer returns it (FR-045).
		const originals = ref<Record<string, Item>>({});
		const created = ref<NewRow[]>([]);
		const errors = ref<Errors>({});
		const editing = ref<Editing | null>(null);
		const saving = ref(false);
		const notice = ref<SaveNotice | null>(null);
		/** No answer to a save: Save opens again once the grid was read again (FR-039b). */
		const needsReload = ref(false);

		const pk = computed(() => primaryKeyField.value?.field ?? 'id');

		/* -------------------------------------------------------------- what can be edited */

		/** False in the item drawer and in a preview: the layout is then the tabular one (FR-008a). */
		const gridMode = computed(() => !props.selectMode && !props.readonly);

		const editableFields = (action: 'create' | 'update') =>
			computed(() => {
				if (!gridMode.value || !collection.value) return new Set<string>();
				const permission = permissionsStore.getPermission(collection.value, action);

				return new Set(
					activeFields.value
						.filter((field) => field.key === field.field && isEditable(field))
						.filter(({ field }) => userStore.isAdmin || (!!permission && isFieldAllowed(permission, field)))
						.map(({ field }) => field),
				);
			});

		const createFields = editableFields('create');
		const updateFields = editableFields('update');

		const newRowsAllowed = computed(() => createAllowed.value && createFields.value.size > 0);

		const canEdit = (key: PrimaryKey, field: string) =>
			!saving.value && (isNewRow(key) ? createFields.value : updateFields.value).has(field);

		/* -------------------------------------------------------------- rows */

		let lastKey = 0;
		const emptyRowKey = ref(nextKey());

		function nextKey() {
			return `$new-${++lastKey}`;
		}

		const isEmptyRow = (key: PrimaryKey) => key === emptyRowKey.value;
		const isNewRow = (key: PrimaryKey) => isEmptyRow(key) || created.value.some((row) => row.key === key);

		const keysOnPage = computed(() => new Set(items.value.map((item) => String(item[pk.value]))));
		/** A changed row the last read no longer returned. */
		const isOffPage = (key: PrimaryKey) => !isNewRow(key) && !keysOnPage.value.has(String(key));

		const rows = computed<Item[]>(() => {
			if (!gridMode.value) return items.value;

			const shown = items.value.map((item) => {
				const changes = edits.value[item[pk.value]];
				return changes ? { ...item, ...changes } : item;
			});

			const offPage = Object.keys(edits.value)
				.filter((key) => !keysOnPage.value.has(key))
				.map((key) => ({ ...originals.value[key], ...edits.value[key] }));

			const all = [...shown, ...offPage, ...created.value.map(({ key, values }) => ({ ...values, [pk.value]: key }))];

			// No empty row before the first answer, and not in place of "no results".
			const noResults = all.length === 0 && !!(props.filterUser || props.search);
			if (newRowsAllowed.value && itemCount.value !== null && !noResults) all.push({ [pk.value]: emptyRowKey.value });

			return all;
		});

		/* -------------------------------------------------------------- changes */

		const newRowsToSave = computed(() => created.value.filter(({ values }) => !Object.values(values).every(isBlank)));

		const changeCount = computed(
			() =>
				Object.values(edits.value).reduce((sum, changes) => sum + Object.keys(changes).length, 0) +
				newRowsToSave.value.length,
		);

		const hasEdits = computed(() => changeCount.value > 0 || !!editing.value?.touched);

		const isChanged = (key: PrimaryKey, field: string) =>
			isNewRow(key)
				? !isBlank(created.value.find((row) => row.key === key)?.values[field])
				: field in (edits.value[key] ?? {});

		function setCell(key: PrimaryKey, field: string, value: unknown) {
			delete errors.value[key]?.[field];

			if (isNewRow(key)) {
				const row = created.value.find((row) => row.key === key);

				if (row) {
					// Emptied: the API sets its default value.
					if (isNil(value)) delete row.values[field];
					else row.values[field] = value;
				} else if (!isBlank(value)) {
					created.value.push({ key: String(key), values: { [field]: value } });
					emptyRowKey.value = nextKey();
				}

				return;
			}

			const original = items.value.find((item) => item[pk.value] === key) ?? originals.value[key];
			if (!original) return;

			const type = fieldsInCollection.value.find((existing) => existing.field === field)!.type;
			const { [field]: _, ...others } = edits.value[key] ?? {};

			if (!isSameValue(type, original[field], value)) {
				edits.value[key] = { ...others, [field]: value };
				originals.value[key] = original;
			} else if (Object.keys(others).length > 0) {
				edits.value[key] = others;
			} else {
				delete edits.value[key];
				delete originals.value[key];
			}
		}

		function removeNewRow(key: PrimaryKey) {
			created.value = created.value.filter((row) => row.key !== key);
			delete errors.value[key];
		}

		function startEdit(key: PrimaryKey, field: string): boolean {
			if (!canEdit(key, field)) return false;
			const value = rows.value.find((row) => row[pk.value] === key)?.[field];
			editing.value = { key, field, value, touched: false };
			return true;
		}

		function acceptEdit() {
			const edit = editing.value;
			editing.value = null;
			if (edit?.touched) setCell(edit.key, edit.field, edit.value);
		}

		function discardEdits() {
			edits.value = {};
			originals.value = {};
			created.value = [];
			errors.value = {};
			editing.value = null;
			notice.value = null;
			needsReload.value = false;
		}

		watch(collection, discardEdits);

		// useNavigationGuard listens on the document, which gets no `beforeunload`.
		useEventListener(window, 'beforeunload', (event) => {
			if (hasEdits.value) event.preventDefault();
		});

		/* -------------------------------------------------------------- ask before the changes are lost (FR-042) */

		const confirmOpen = ref(false);
		let answer: ((discarded: boolean) => void) | null = null;

		/** Resolves to true when there is nothing to lose or the user discarded the changes. */
		function confirmDiscard(): Promise<boolean> {
			if (!hasEdits.value) return Promise.resolve(true);
			if (saving.value) return Promise.resolve(false);
			answer?.(false);
			confirmOpen.value = true;
			return new Promise((resolve) => (answer = resolve));
		}

		function answerDiscard(discard: boolean) {
			confirmOpen.value = false;
			if (discard) discardEdits();
			answer?.(discard);
			answer = null;
		}

		/* -------------------------------------------------------------- save (contracts/web.md §4) */

		async function save(): Promise<boolean> {
			if (saving.value || needsReload.value) return false;
			acceptEdit();
			errors.value = {};
			notice.value = null;

			const newRows = newRowsToSave.value;
			const changedKeys = Object.keys(edits.value);
			if (newRows.length === 0 && changedKeys.length === 0) return false;

			if (!validate(newRows, changedKeys)) {
				const rowMessages = Object.values(errors.value).flatMap((row) => row[ROW] ?? []);
				notice.value = { kind: 'failed', messages: [t('spreadsheet_save_failed'), ...rowMessages] };
				return false;
			}

			const endpoint = getEndpoint(collection.value!);
			saving.value = true;

			try {
				if (newRows.length > 0) {
					const body = newRows.map(({ values }) => values);
					await sdk.request(requestEndpoint(endpoint, { method: 'POST', body }));
					created.value = [];
					table.clearCountCache();
				}
			} catch (err) {
				fail(err, newRows);
				saving.value = false;
				return false;
			}

			try {
				if (changedKeys.length > 0) {
					const body = changedKeys.map((key) => ({ [pk.value]: originals.value[key]![pk.value], ...edits.value[key] }));
					await sdk.request(requestEndpoint(endpoint, { method: 'PATCH', body }));

					// The saved values show until the grid is read again.
					items.value = items.value.map((item) => ({ ...item, ...edits.value[item[pk.value]] }));
				}
			} catch (err) {
				fail(
					err,
					changedKeys.map((key) => ({ key, values: edits.value[key]! })),
					newRows.length,
				);

				saving.value = false;
				if (newRows.length > 0) table.refresh();
				return false;
			}

			discardEdits();
			saving.value = false;
			table.refresh();
			if (newRows.length > 0) notify({ title: t('spreadsheet_created', newRows.length) });
			return true;
		}

		// A read that answered is what the user compares with after a save without an answer.
		watch(items, () => {
			if (!needsReload.value || saving.value) return;
			needsReload.value = false;
			notice.value = null;
		});

		function setError(key: PrimaryKey, field: string, message: string) {
			errors.value[key] = { ...errors.value[key], [field]: message };
		}

		/** The checks of the item page, before anything is sent. */
		function validate(newRows: NewRow[], changedKeys: string[]): boolean {
			const fields = fieldsInCollection.value;

			// Values the API sets itself are not missing.
			const fieldsOfNew = fields.filter(
				({ meta, schema }) =>
					!schema?.has_auto_increment &&
					!meta?.special?.some((special) => ['uuid', 'date-created', 'user-created'].includes(special)),
			);

			const presets = permissionsStore.getPermission(collection.value!, 'create')?.presets;
			const defaults = { ...getDefaultValuesFromFields(fields).value, ...presets };

			for (const { key, values } of newRows) {
				for (const error of validateItem({ ...defaults, ...values }, fieldsOfNew, true, true)) {
					const field = fields.find((existing) => existing.field === error.field);

					if (createFields.value.has(error.field)) {
						setError(key, error.field, messageOf({ ...error }, field));
					} else {
						const message = t('spreadsheet_required_missing', { field: field?.name ?? error.field });
						const others = errors.value[key]?.[ROW];
						if (!others?.includes(message)) setError(key, ROW, others ? `${others} ${message}` : message);
					}
				}
			}

			for (const key of changedKeys) {
				const changes = edits.value[key]!;
				const changed = fields.filter(({ field }) => field in changes);

				for (const error of validateItem({ ...originals.value[key], ...changes }, changed, false, true)) {
					const field = changed.find((existing) => existing.field === error.field);
					if (field) setError(key, field.field, messageOf({ ...error }, field));
				}
			}

			return Object.keys(errors.value).length === 0;
		}

		/** The text of a field error, as the form shows it. */
		function messageOf(error: Record<string, unknown>, field: Field | undefined): string {
			const required = field?.meta?.required && error['type'] === 'nnull';
			if (field?.meta?.validation_message && !required && !error['code']) return field.meta.validation_message;
			const key = `validationError.${required || error['type'] === 'submitted' ? 'required' : error['type']}`;
			return te(key) ? t(key, error) : t('invalid_input');
		}

		/** The answer to a request that was refused, or had no answer (research R6.5). */
		function fail(err: unknown, sent: NewRow[], createdCount = 0) {
			const { errors: answered, response } = (err ?? {}) as { errors?: unknown; response?: { status?: number } };
			// `errors` of an answer that is not JSON is no list: a proxy answered in place of the API.
			const list = Array.isArray(answered) ? (answered as APIErrors) : undefined;
			const messages: string[] = [];
			if (createdCount > 0) messages.push(t('spreadsheet_save_failed_after_create', createdCount));

			const status = response?.status ?? 0;
			const refused = !!list?.length || (status >= 400 && status < 500);

			if (!refused) {
				needsReload.value = true;
				notice.value = { kind: 'unknown', messages: [...messages, t('spreadsheet_save_unknown')] };
				return;
			}

			let marked = false;
			let rowUnknown = false;

			for (const { extensions } of list ?? []) {
				const { code, field, value } = extensions ?? {};
				const inGrid = !!field && activeFields.value.some((active) => active.key === field);
				let rows = inGrid ? sent.filter(({ values }) => field in values) : [];

				if (code === 'RECORD_NOT_UNIQUE') {
					// The database keeps the text of the value in its message, not always the value itself.
					const same = rows.filter(({ values }) => String(values[field!]) === String(value));
					if (same.length > 0) rows = same;
				}

				if (rows.length === 0) {
					messages.push(translateAPIError(err as Parameters<typeof translateAPIError>[0]));
					continue;
				}

				const definition = fieldsInCollection.value.find((existing) => existing.field === field);

				const text =
					code === 'FAILED_VALIDATION'
						? messageOf(extensions!, definition)
						: code === 'RECORD_NOT_UNIQUE'
							? t('validationError.unique')
							: translateAPIError(code as string);

				for (const { key } of rows) setError(key, field!, text);
				marked = true;
				rowUnknown ||= rows.length > 1;
			}

			if (!list?.length) messages.push(translateAPIError(null));
			if (createdCount === 0) messages.unshift(t(marked ? 'spreadsheet_save_failed' : 'spreadsheet_nothing_saved'));
			if (rowUnknown) messages.push(t('spreadsheet_error_row_unknown'));
			notice.value = { kind: 'failed', messages: [...new Set(messages)] };
		}

		return {
			...state,
			// The smallest row of this layout is `cozy` (Q-63 question 2).
			tableRowHeight: computed(() => Math.max(43, tableRowHeight.value)),
			gridMode,
			rows,
			edits,
			created,
			errors,
			editing,
			saving,
			notice,
			needsReload,
			changeCount,
			hasEdits,
			confirmOpen,
			loadFailed: computed(() => !!error.value),
			canEdit,
			isNewRow,
			isEmptyRow,
			isOffPage,
			isChanged,
			setCell,
			removeNewRow,
			startEdit,
			acceptEdit,
			save,
			discardEdits,
			confirmDiscard,
			answerDiscard,
		};
	},
});
