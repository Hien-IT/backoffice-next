<script setup lang="ts">
// Backoffice (spec 035, D-218, contracts/web.md, recipe Q-53): create and edit a password policy. BoForm card with its
// own field list (like PresetItemRoute), save POST/PATCH then the list, server validation errors under their field
// and in the form notice; delete asks first and lists where the policy is assigned (System default, access policies).
// Hidden when the API has no password policies (DR 404, non-admin 403): the Settings not-found page.
import type { DeepPartial, Field, ValidationError } from '@directus/types';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import BoForm from '../../../../components/form/BoForm.vue';
import { useEditsGuard } from '../../../../composables/use-edits-guard.ts';
import { notify, showUnexpectedError } from '../../../../composables/use-notices.ts';
import { usePasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { useShortcut } from '../../../../composables/use-shortcut.ts';
import { VALIDATION_TYPES } from '../../../../constants.ts';
import { translateAPIError, type APIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { useSettingsStore } from '../../../../stores/settings.ts';
import { fetchAll } from '../../../../utils/fetch-all.ts';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import { PASSWORD_POLICY_FIELD } from './field.ts';

const props = defineProps<{ primaryKey: string }>();

const COLLECTION = 'backoffice_password_policies';
const ENDPOINT = '/backoffice/password-policies';
const LIST = '/settings/password-policies';

type ApiErrors = { errors?: { extensions?: Record<string, any> }[] };

const { t } = useI18n();
const router = useRouter();
const settingsStore = useSettingsStore();
const { available, ready, refresh } = usePasswordPolicies();

const isNew = computed(() => props.primaryKey === '+');

const probed = ref(false);
const loading = ref(false);
const item = ref<Record<string, any> | null>(null);
const edits = ref<Record<string, any>>({});
const hasEdits = computed(() => Object.keys(edits.value).length > 0);
const saving = ref(false);
const validationErrors = ref<ValidationError[]>([]);

ready.then((ok) => {
	probed.value = true;
	if (ok && !isNew.value) load();
});

const title = computed(() => {
	if (isNew.value) return t('create_password_policy');
	if (loading.value) return t('loading');
	return item.value?.['name'] ?? t('password_policy');
});

function number(field: string, name: string, max: number, meta: Record<string, unknown> = {}): DeepPartial<Field> {
	return {
		field,
		name: `$t:${name}`,
		type: 'integer',
		meta: { interface: 'input', options: { min: 0, max }, width: 'half', note: `$t:${name}_note`, ...meta },
	};
}

function toggle(field: string, name: string): DeepPartial<Field> {
	return {
		field,
		name: `$t:${name}`,
		type: 'boolean',
		meta: { interface: 'boolean', special: ['cast-boolean'], width: 'half', note: `$t:${name}_note` },
		schema: { default_value: false },
	};
}

// The order of the owner's mockup (Min Age Days after Expiry Days, checklist 2026-12-02).
const fields = (
	[
		{
			field: 'name',
			name: '$t:name',
			type: 'string',
			meta: { interface: 'input', required: true, width: 'half', note: '$t:password_policy_name_note' },
		},
		number('min_length', 'password_min_length', 128),
		toggle('require_uppercase', 'password_require_uppercase'),
		toggle('require_lowercase', 'password_require_lowercase'),
		toggle('require_number', 'password_require_number'),
		toggle('require_special', 'password_require_special'),
		number('expiry_days', 'password_expiry_days', 3650),
		number('min_age_days', 'password_min_age_days', 365),
		number('history_count', 'password_history_count', 10),
		{
			field: 'regex',
			name: '$t:password_regex',
			type: 'string',
			meta: { interface: 'input', options: { font: 'monospace' }, width: 'half', note: '$t:password_regex_note' },
		},
		// Backoffice (spec 038, D-222.3): the lockout rule, both or none (the API checks it), the two on the last row
		// (owner 2026-12-05: Regex stays next to Password History Count, above them).
		number('lockout_attempts', 'password_lockout_attempts', 100, { width: 'half-left' }),
		number('lockout_minutes', 'password_lockout_minutes', 1440, {
			width: 'half-right',
			note: '$t:password_lockout_note',
		}),
	] as DeepPartial<Field>[]
).map((field, sort) => ({
	...field,
	collection: COLLECTION,
	meta: { ...field.meta, collection: COLLECTION, field: field.field, sort: sort + 1 },
})) as Field[];

async function load() {
	loading.value = true;

	try {
		item.value = await sdk.request<Record<string, any>>(requestEndpoint(`${ENDPOINT}/${props.primaryKey}`));
	} catch (error) {
		showUnexpectedError(error);
	} finally {
		loading.value = false;
	}
}

useShortcut('meta+s', () => {
	if (hasEdits.value) save();
});

const { confirmLeave, leaveTo } = useEditsGuard(hasEdits);

async function save() {
	saving.value = true;
	validationErrors.value = [];

	try {
		await sdk.request(
			isNew.value
				? requestEndpoint(ENDPOINT, { method: 'POST', body: edits.value })
				: requestEndpoint(`${ENDPOINT}/${props.primaryKey}`, { method: 'PATCH', body: edits.value }),
		);

		notify({ title: t(isNew.value ? 'item_create_success' : 'item_update_success', 1) });
		edits.value = {};
		await refresh();
		router.push(LIST);
	} catch (error) {
		// As DR use-item saveErrorHandler: validation errors go to the form, the others to the error dialog.
		const errors = (error as ApiErrors)?.errors;
		if (!Array.isArray(errors)) return showUnexpectedError(error);

		const isValidation = (err: (typeof errors)[number]) => VALIDATION_TYPES.includes(err?.extensions?.['code']);
		// The API sets no collection on FAILED_VALIDATION; BoForm matches an error to a field by collection and field.
		validationErrors.value = errors
			.filter(isValidation)
			.map((err) => ({ ...err.extensions, collection: COLLECTION }) as ValidationError);
		errors.filter((err) => !isValidation(err)).forEach((err) => showUnexpectedError({ errors: [err] }));
	} finally {
		saving.value = false;
	}
}

const confirmDelete = ref(false);
const deleting = ref(false);
const deleteError = ref<APIError | null>(null);
const usage = ref<string[]>([]);

async function openDelete() {
	deleteError.value = null;

	try {
		const policies = await fetchAll<{ id: string; name: string }>('/policies', {
			params: { filter: { [PASSWORD_POLICY_FIELD]: { _eq: props.primaryKey } }, fields: ['id', 'name'] },
		});

		const isDefault =
			(settingsStore.settings as Record<string, any> | null)?.[PASSWORD_POLICY_FIELD] === props.primaryKey;
		usage.value = [...(isDefault ? [t('password_policy_system_default')] : []), ...policies.map((p) => p.name)];
	} catch (error) {
		usage.value = [];
		deleteError.value = error as APIError;
	}

	confirmDelete.value = true;
}

async function deleteAndQuit() {
	if (deleting.value) return;
	deleting.value = true;
	deleteError.value = null;

	try {
		await sdk.request(requestEndpoint(`${ENDPOINT}/${props.primaryKey}`, { method: 'DELETE' }));
		notify({ title: t('item_delete_success', 1) });
		edits.value = {};
		confirmDelete.value = false;
		// The API nulls the assignments: the selects and the Project value read again.
		await Promise.allSettled([refresh(), settingsStore.hydrate()]);
		router.replace(LIST);
	} catch (error) {
		deleteError.value = error as APIError;
	} finally {
		deleting.value = false;
	}
}

function discardAndLeave() {
	if (!leaveTo.value) return;
	edits.value = {};
	confirmLeave.value = false;
	router.push(leaveTo.value);
}
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="title"
		back="/settings/password-policies"
		:breadcrumb="[{ name: $t('settings_password_policies'), to: '/settings/password-policies' }]"
	>
		<template #navigation>
			<SettingsNavigation />
		</template>

		<template #actions>
			<BoButton
				v-if="!isNew"
				variant="secondary"
				icon="delete"
				class="action-delete hover:bg-error-600 hover:text-white"
				:aria-label="$t('delete_label')"
				:title="$t('delete_label')"
				:disabled="item === null"
				@click="openDelete"
			/>

			<BoButton
				icon="check"
				:aria-label="$t('save')"
				:title="$t('save')"
				:disabled="!hasEdits"
				:loading="saving"
				@click="save"
			/>
		</template>

		<div class="password-policy max-w-5xl">
			<BoForm
				v-model="edits"
				card
				:fields="fields"
				:loading="loading"
				:initial-values="item"
				:primary-key="primaryKey"
				:validation-errors="validationErrors"
			/>
		</div>

		<BoDialog v-model:open="confirmDelete" :title="$t('password_policy_delete_confirm')">
			<div class="flex flex-col gap-3 text-sm text-gray-700 dark:text-gray-300">
				<template v-if="usage.length > 0">
					<p class="m-0">{{ $t('password_policy_in_use') }}</p>
					<ul class="m-0 list-disc ps-5">
						<li v-for="name in usage" :key="name">{{ name }}</li>
					</ul>
				</template>
				<p v-else-if="!deleteError" class="m-0">{{ $t('password_policy_not_in_use') }}</p>

				<BoNotice v-if="deleteError" type="danger">{{ translateAPIError(deleteError) }}</BoNotice>
			</div>

			<template #actions>
				<BoButton variant="secondary" @click="confirmDelete = false">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="deleting" @click="deleteAndQuit">{{ $t('delete_label') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="confirmLeave" :title="$t('unsaved_changes')" :description="$t('unsaved_changes_copy')">
			<template #actions>
				<!-- Backoffice: the non-discarding button first, it gets the initial focus (D-76). -->
				<BoButton @click="confirmLeave = false">{{ $t('keep_editing') }}</BoButton>
				<BoButton variant="secondary" @click="discardAndLeave">{{ $t('discard_changes') }}</BoButton>
			</template>
		</BoDialog>
	</PrivateView>
</template>
