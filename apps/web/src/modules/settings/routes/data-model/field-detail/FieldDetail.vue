<!-- Ported from DR: app/src/modules/settings/routes/data-model/field-detail/field-detail.vue; Ported from DR: app/src/modules/settings/routes/data-model/field-detail/field-detail-advanced/field-detail-advanced-actions.vue -->
<script setup lang="ts">
// Backoffice (recipe Q-22, spec 016 US3): BoDrawer (wide) with the simple mode (interface cards, a search in the header)
// or the advanced mode (tabs, a save icon button in the header: field-detail-advanced-actions.vue). D-97: a field that
// does not exist or a `?type=` that is not a local type shows the error dialog and goes back to the collection page
// (DR breaks on them).
// Spec 041 (D-234, recipe Q-59): a type or length change of an existing field asks first (TypeChangeDialog) and shows
// a failed save at the top of the drawer, which stays open (FR-029, FR-031).
import formatTitle from '@directus/format-title';
import type { LocalType } from '@directus/types';
import { storeToRefs } from 'pinia';
import { computed, ref, toRefs, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import BoButton from '../../../../../components/BoButton.vue';
import BoNotice from '../../../../../components/BoNotice.vue';
import BoDrawer from '../../../../../components/drawers/BoDrawer.vue';
import SearchInput from '../../../../../components/SearchInput.vue';
import { useCollectionIndexes } from '../../../../../composables/use-collection-indexes.ts';
import { useDialogRoute } from '../../../../../composables/use-dialog-route.ts';
import { showUnexpectedError as unexpectedError } from '../../../../../composables/use-notices.ts';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import FieldDetailAdvanced from './advanced/FieldDetailAdvanced.vue';
import FieldDetailSimple from './simple/FieldDetailSimple.vue';
import { useFieldDetailStore } from './store/index.ts';
import TypeChangeDialog from './type-change/TypeChangeDialog.vue';

/** LOCAL_TYPES of @directus/constants (not a dependency of apps/web). */
const LOCAL_TYPES = ['standard', 'file', 'files', 'm2o', 'o2m', 'm2m', 'm2a', 'presentation', 'translations', 'group'];

const props = withDefaults(
	defineProps<{
		collection: string;
		field: string;
		type?: LocalType | null | undefined;
	}>(),
	{
		type: null,
	},
);

const { collection, field, type } = toRefs(props);

const search = ref<string | null>(null);

const isOpen = useDialogRoute();

const fieldDetail = useFieldDetailStore();

const { editing, saving, readyToSave, pendingTypeChange, typeChangeError } = storeToRefs(fieldDetail);

const collectionsStore = useCollectionsStore();
const fieldsStore = useFieldsStore();
const router = useRouter();
const { t } = useI18n();

watch(
	field,
	() => {
		const missingField = field.value !== '+' && !fieldsStore.getField(collection.value, field.value);
		const badType = !!type.value && !LOCAL_TYPES.includes(type.value);

		if (missingField || badType) {
			unexpectedError(
				new Error(missingField ? `Field "${field.value}" not found` : `Unknown field type "${type.value}"`),
			);
			router.replace({ name: 'settings-fields', params: { collection: collection.value } });
			return;
		}

		fieldDetail.startEditing(collection.value, field.value, type.value ?? undefined);
	},
	{ immediate: true },
);

const collectionInfo = computed(() => {
	return collectionsStore.getCollection(collection.value);
});

const simple = ref(props.type === null);

const title = computed(() => {
	const existingField = fieldsStore.getField(props.collection, props.field);
	const fieldName = formatTitle(existingField?.field || fieldDetail.field.field || '');

	if (props.field === '+' && fieldName === '') {
		return t('creating_new_field', { collection: collectionInfo.value?.collection });
	} else {
		return t('field_in_collection', { field: fieldName, collection: collectionInfo.value?.collection });
	}
});

const currentTab = ref('schema');

const showAdvanced = computed(() => {
	return editing.value !== '+' || !simple.value;
});

async function cancel() {
	await router.push({ name: 'settings-fields', params: { collection: props.collection } });
	fieldDetail.$reset();
}

async function save() {
	// Backoffice (spec 041, D-234): a type or length change is confirmed first (FR-019); other saves as before (FR-023).
	if (pendingTypeChange.value) {
		typeChangeOpen.value = true;
		return;
	}

	try {
		await fieldDetail.save();
	} catch (error) {
		unexpectedError(error);
		return;
	}

	// Backoffice: awaited (DR does not): a reset before the route change showed the simple mode, which loads every preview.
	await router.push({ name: 'settings-fields', params: { collection: props.collection } });
	fieldDetail.$reset();
}

// Backoffice (spec 041, D-234): the confirm dialog, the indexes it names (FR-026) and the error of a failed change.
const typeChangeOpen = ref(false);
const indexes = useCollectionIndexes(() => props.collection);

watch(
	() => pendingTypeChange.value !== null,
	(pending) => {
		if (pending) void indexes.loadOnce();
	},
);

async function confirmTypeChange() {
	try {
		await fieldDetail.save();
	} catch {
		// The store keeps the error (typeChangeError), shown at the top of the drawer; the drawer stays open.
		typeChangeOpen.value = false;
		return;
	}

	typeChangeOpen.value = false;
	await router.push({ name: 'settings-fields', params: { collection: props.collection } });
	fieldDetail.$reset();
}

const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
</script>

<template>
	<BoDrawer
		:model-value="isOpen"
		:title="title"
		icon="add"
		wide
		:flush="showAdvanced"
		persistent
		@cancel="cancel"
		@apply="save"
		@update:model-value="!$event && cancel()"
	>
		<template v-if="showAdvanced" #actions>
			<BoButton
				icon="check"
				:aria-label="$t('save')"
				:title="$t('save')"
				:disabled="readyToSave === false"
				:loading="saving"
				@click="save"
			/>
		</template>
		<template v-else #actions>
			<SearchInput v-model="search" :show-filter="false" autofocus :placeholder="$t('search_field')" />
		</template>

		<FieldDetailSimple
			v-if="!showAdvanced && collectionInfo"
			:collection="collectionInfo"
			:search="search"
			@save="save"
			@toggle-advanced="simple = false"
		/>

		<!-- Backoffice (spec 041, D-234, Q-59 question 4): the error of a failed type change, above every tab. -->
		<div v-if="typeChangeError" class="shrink-0 px-6 pt-6" data-testid="type-change-error">
			<BoNotice type="danger">
				<template #title>{{ $t(`type_change_${typeChangeError.kind}`) }}</template>
				<div
					v-if="typeChangeError.message"
					role="region"
					tabindex="0"
					:aria-label="$t('type_change_database_message')"
					class="mt-2 max-h-32 overflow-y-auto rounded-md font-mono text-theme-xs wrap-anywhere whitespace-pre-wrap"
					:class="FOCUS"
					v-text="typeChangeError.message"
				/>
			</BoNotice>
		</div>

		<FieldDetailAdvanced v-if="showAdvanced" v-model:current-tab="currentTab" />

		<TypeChangeDialog
			v-if="pendingTypeChange"
			v-model:open="typeChangeOpen"
			:field="field"
			:pending="pendingTypeChange"
			:saving="saving"
			@confirm="confirmTypeChange"
		/>
	</BoDrawer>
</template>
