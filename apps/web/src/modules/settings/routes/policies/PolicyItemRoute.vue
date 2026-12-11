<!-- Ported from directus/app/src/modules/settings/routes/policies/item.vue -->
<script setup lang="ts">
// Backoffice (spec 016 US4-5, FR-055): the header actions are BoButtons (delete, save with the SaveOptions split
// button of recipe Q-8) and the confirmations BoDialogs; the unsaved-changes dialog puts "keep editing" first (D-76).
// The form is BoForm on use-item of 014; its `permissions` field renders `system-permissions` from the field meta.
// Errors open the error dialog (D-66).
import type { Policy, PrimaryKey } from '@directus/types';
import { computed, provide, ref, toRefs, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoForm from '../../../../components/form/BoForm.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import SaveOptions from '../../../../components/SaveOptions.vue';
import RevisionsSidebarDetail from '../../../../components/sidebar/RevisionsSidebarDetail.vue';
import { useEditsGuard } from '../../../../composables/use-edits-guard.ts';
import { useItem } from '../../../../composables/use-item/index.ts';
import { usePasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { useShortcut } from '../../../../composables/use-shortcut.ts';
import { showUnexpectedError } from '../../../../composables/use-notices.ts';
import {
	BO_PERMISSIONS,
	createBoPermissionsStaging,
} from '../../../../interfaces/_system/system-permissions/use-bo-permissions.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useUserStore } from '../../../../stores/user.ts';
import { displayCollectionKey } from '../../../../utils/display-collection-key.ts';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import { withoutStalePolicy, withPasswordPolicyField } from '../password-policies/field.ts';
import PolicyInfoSidebarDetail from './PolicyInfoSidebarDetail.vue';
import { getSystemPermissionChanges, groupByCollection, PUBLIC_POLICY_ID } from './public-policy.ts';

const props = defineProps<{
	primaryKey: string;
	permissionKey?: string;
}>();

const router = useRouter();

const userStore = useUserStore();
const { primaryKey } = toRefs(props);

const revisionsSidebarDetailRef = ref<InstanceType<typeof RevisionsSidebarDetail> | null>(null);

const {
	edits,
	hasEdits: hasItemEdits,
	item,
	saving,
	loading,
	save: saveItem,
	remove,
	deleting,
	validationErrors,
} = useItem<Policy>(ref('directus_policies'), primaryKey as unknown as Ref<PrimaryKey | null>);

// Backoffice (spec 025, FR-027, research R7): the import and export cells of the matrix are rows of
// backoffice_permissions, staged here and written after the policy itself is saved.
const boPermissions = createBoPermissionsStaging(primaryKey as unknown as Ref<string | null>);
provide(BO_PERMISSIONS, boPermissions);

const hasEdits = computed(() => hasItemEdits.value || boPermissions.hasEdits.value);

// Backoffice (spec 035, D-218.3): the password policy select right after Enforce TFA (hidden without the pages), and
// an assignment pointing to a deleted password policy shows empty.
const fieldsStore = useFieldsStore();
const { available: passwordPoliciesAvailable, items: passwordPolicies } = usePasswordPolicies();
const formFields = computed(() =>
	withPasswordPolicyField(
		fieldsStore.getFieldsForCollection('directus_policies'),
		'enforce_tfa',
		passwordPolicies.value,
		passwordPoliciesAvailable.value,
	),
);
const formInitialValues = computed(() => withoutStalePolicy(item.value, passwordPolicies.value));

async function save() {
	if (hasItemEdits.value) await saveItem();

	try {
		await boPermissions.flush(primaryKey.value);
	} catch (error) {
		// The staged rows stay, so a second save writes them.
		showUnexpectedError(error);
		throw error;
	}
}

const confirmDelete = ref(false);

// Backoffice (D-230, DR 12 PR 28310, 28311): the Public policy reaches unauthenticated users, so a save that adds or
// changes permissions on system collections (the staged import/export rows too) waits for a confirmation.
const isPublicPolicy = computed(() => primaryKey.value === PUBLIC_POLICY_ID);

const systemPermissionChanges = computed(() =>
	isPublicPolicy.value ? getSystemPermissionChanges(edits.value['permissions'], boPermissions.displayItems.value) : [],
);

const systemPermissionRows = computed(() => groupByCollection(systemPermissionChanges.value));
const hasUnfilteredRead = computed(() => systemPermissionChanges.value.some(({ unfilteredRead }) => unfilteredRead));

const pendingSave = ref<(() => Promise<void>) | null>(null);

const confirmSystemPermissions = computed({
	get: () => pendingSave.value !== null,
	set: (value) => {
		if (!value) pendingSave.value = null;
	},
});

function guardSave(saveFn: () => Promise<void>) {
	if (saving.value) return;

	if (systemPermissionChanges.value.length === 0) {
		saveFn();
		return;
	}

	pendingSave.value = saveFn;
}

async function confirmSave() {
	const saveFn = pendingSave.value;
	if (!saveFn || saving.value) return;

	await saveFn();
	pendingSave.value = null;
}

useShortcut('meta+s', () => {
	if (hasEdits.value) guardSave(saveAndStay);
});

useShortcut('meta+shift+s', () => {
	if (hasEdits.value) guardSave(saveAndAddNew);
});

const { confirmLeave, leaveTo } = useEditsGuard(hasEdits);

/**
 * @NOTE
 * The userStore contains the information about the role of the current user. We want to
 * update the userStore to make sure the role information is accurate with the latest changes
 * in case we're changing the current user's role
 */

async function saveAndStay() {
	try {
		await save();
		revisionsSidebarDetailRef.value?.refresh?.();
		await userStore.hydrate();
	} catch {
		// 'save' shows unexpected error dialog
	}
}

async function saveAndAddNew() {
	try {
		await save();
		await userStore.hydrate();
		router.push({ name: 'settings-add-new-policy' });
	} catch {
		// `save` shows unexpected error dialog
	}
}

async function saveAndQuit() {
	try {
		await save();
		await userStore.hydrate();
		router.push({ name: 'settings-policies-collection' });
	} catch {
		// `save` shows unexpected error dialog
	}
}

async function deleteAndQuit() {
	if (deleting.value) return;

	try {
		await remove();
		edits.value = {};
		router.replace({ name: 'settings-policies-collection' });
	} catch {
		// `remove` shows unexpected error dialog
	}
}

// The Q-2 table header look, as the permission matrix (PermissionsHeader.vue).
const TH =
	'bg-gray-50 px-3 py-2 text-start text-theme-xs font-medium text-gray-500 dark:bg-white/[0.03] dark:text-gray-400';

function discardAndLeave() {
	if (!leaveTo.value) return;
	edits.value = {};
	boPermissions.reset();
	confirmLeave.value = false;
	router.push(leaveTo.value);
}

function discardAndStay() {
	edits.value = {};
	boPermissions.reset();
	confirmLeave.value = false;
}
</script>

<template>
	<PrivateView
		:title="loading ? $t('loading') : $t('editing_policy', { policy: item && item.name })"
		back="/settings/policies"
		:breadcrumb="[{ name: $t('settings_permissions'), to: '/settings/policies' }]"
	>
		<template #actions>
			<BoButton
				variant="secondary"
				icon="delete"
				class="action-delete hover:bg-error-600 hover:text-white"
				:aria-label="$t('delete_label')"
				:title="$t('delete_label')"
				:disabled="item === null"
				@click="confirmDelete = true"
			/>

			<div class="flex items-center">
				<BoButton
					icon="check"
					:class="hasEdits ? 'rounded-e-none' : ''"
					:aria-label="$t('save')"
					:title="$t('save')"
					:loading="saving"
					:disabled="!hasEdits"
					@click="guardSave(saveAndQuit)"
				/>
				<SaveOptions
					v-if="hasEdits"
					:disabled-options="['save-as-copy']"
					@save-and-stay="guardSave(saveAndStay)"
					@save-and-add-new="guardSave(saveAndAddNew)"
					@discard-and-stay="discardAndStay"
				/>
			</div>
		</template>

		<template #navigation>
			<SettingsNavigation />
		</template>

		<div class="content flex max-w-5xl flex-col gap-6">
			<!-- Backoffice (D-230): DR links its security guide here; Backoffice links nowhere outside the app. -->
			<BoNotice v-if="isPublicPolicy" type="warning" class="public-policy-notice max-w-[47.375rem]">
				{{ $t('public_policy_warning') }}
			</BoNotice>

			<!-- Backoffice (spec 035, D-218.3): the fields of directus_policies with the password policy select. -->
			<BoForm
				v-model="edits"
				card
				:fields="formFields"
				:primary-key="primaryKey"
				:loading="loading"
				:initial-values="formInitialValues"
				:validation-errors="validationErrors"
			/>
		</div>

		<BoDialog v-model:open="confirmDelete" :title="$t('delete_are_you_sure')">
			<template #actions>
				<BoButton variant="secondary" @click="confirmDelete = false">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="deleting" @click="deleteAndQuit">{{ $t('delete_label') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog
			v-model:open="confirmSystemPermissions"
			:title="$t('public_policy_dialog_title')"
			:description="$t('public_policy_dialog_copy')"
		>
			<div class="system-permissions-confirm flex flex-col gap-4">
				<div class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
					<table class="w-full text-sm">
						<thead>
							<tr>
								<th scope="col" :class="TH">{{ $t('collection') }}</th>
								<th scope="col" :class="TH">{{ $t('actions') }}</th>
							</tr>
						</thead>
						<tbody>
							<tr
								v-for="{ collection, actions } in systemPermissionRows"
								:key="collection"
								class="border-t border-gray-100 first:border-t-0 dark:border-gray-800"
							>
								<td class="px-3 py-2 font-mono text-gray-800 dark:text-white/90">
									{{ displayCollectionKey(collection) }}
								</td>
								<td class="px-3 py-2 text-gray-500 dark:text-gray-400">
									{{ actions.map((action) => $t(action)).join(', ') }}
								</td>
							</tr>
						</tbody>
					</table>
				</div>

				<BoNotice v-if="hasUnfilteredRead" type="danger">
					{{ $t('public_policy_dialog_unfiltered_read') }}
				</BoNotice>
			</div>

			<template #actions>
				<BoButton variant="secondary" @click="confirmSystemPermissions = false">{{ $t('cancel') }}</BoButton>
				<BoButton :loading="saving" @click="confirmSave">{{ $t('save') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="confirmLeave" :title="$t('unsaved_changes')" :description="$t('unsaved_changes_copy')">
			<template #actions>
				<!-- Backoffice: the non-discarding button first, it gets the initial focus (D-76). -->
				<BoButton @click="confirmLeave = false">{{ $t('keep_editing') }}</BoButton>
				<BoButton variant="secondary" @click="discardAndLeave">{{ $t('discard_changes') }}</BoButton>
			</template>
		</BoDialog>

		<template #sidebar>
			<PolicyInfoSidebarDetail :policy="item" />
			<RevisionsSidebarDetail
				ref="revisionsSidebarDetailRef"
				collection="directus_policies"
				:primary-key="primaryKey"
			/>
		</template>
	</PrivateView>
</template>
