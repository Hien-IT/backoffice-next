<!-- Ported from DR: app/src/modules/settings/routes/project/project.vue -->
<script setup lang="ts">
// Backoffice (spec 016 US5-1, US5-2): PrivateView with the breadcrumb, a BoButton save, BoForm `directus_settings`
// without the theming, AI and MCP groups (D-93 for the last two), the unsaved changes dialog with Keep Editing first
// (D-76). DR calls serverStore.hydrate({ isLanguageUpdated }), an argument its hydrate does not take: the
// server store reloads the same way here.
import type { Field } from '@directus/types';
import { clone } from 'lodash-es';
import { computed, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoForm from '../../../../components/form/BoForm.vue';
import { useCollection } from '../../../../composables/use-collection.ts';
import { useEditsGuard } from '../../../../composables/use-edits-guard.ts';
import { usePasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { useShortcut } from '../../../../composables/use-shortcut.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { useServerStore } from '../../../../stores/server.ts';
import { useSettingsStore } from '../../../../stores/settings.ts';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import { withoutStalePolicy, withPasswordPolicyField } from '../password-policies/field.ts';

const router = useRouter();
const { t } = useI18n();

const settingsStore = useSettingsStore();
const serverStore = useServerStore();

const { fields: allFields } = useCollection('directus_settings');

const EXCLUDED_GROUPS = ['theming_group', 'ai_group', 'mcp_group'] as const;

// Owner 2026-10-28: no Reporting nor Collaborative Editing section; the values stay in the database for the DR app.
const HIDDEN_FIELDS = [
	'reporting_divider',
	'report_feature_url',
	'report_bug_url',
	'report_error_url',
	'collaborative_editing_divider',
	'collaborative_editing_enabled',
];

// Backoffice (spec 035, D-218.3): the default password policy is a select in the place of Auth Password Policy.
const { available: passwordPoliciesAvailable, items: passwordPolicies } = usePasswordPolicies();

// Backoffice (spec 046, D-252, Q-67): the row of `bo_default_save_action` is not a system field, so BoForm would show it
// last, after a divider. A copy placed among the system fields puts it after Default Language, where DR 12 has its own.
// The note comes from the app: directus_fields.note has no translations.
function withDefaultSaveAction(list: Field[]): Field[] {
	const anchor = list.find((field) => field.field === 'default_language');

	return list.map((field) =>
		field.field === 'bo_default_save_action' && field.meta && anchor
			? {
					...field,
					meta: {
						...field.meta,
						system: true,
						group: anchor.meta?.group ?? null,
						sort: Number(anchor.meta?.sort ?? 0) + 0.5,
						note: t('default_save_action_note'),
					},
				}
			: field,
	);
}

const fields = computed(() => {
	// Backoffice (owner 2026-12-02, D-219): with the password policies, no DR Auth Password Policy select; the value stays
	// in the database for the DR app, which alone checks it (D-219.1). Against a DR API (no password policies) it is shown.
	const hidden = passwordPoliciesAvailable.value ? [...HIDDEN_FIELDS, 'auth_password_policy'] : HIDDEN_FIELDS;

	return withPasswordPolicyField(
		withDefaultSaveAction(allFields.value),
		'auth_password_policy',
		passwordPolicies.value,
		passwordPoliciesAvailable.value,
	).filter((field) => {
		if (hidden.includes(field.field)) return false;

		if (field.meta?.group) {
			return (EXCLUDED_GROUPS as readonly string[]).includes(field.meta?.group) === false;
		}

		return (EXCLUDED_GROUPS as readonly string[]).includes(field.field) === false;
	});
});

const initialValues = ref(clone(settingsStore.settings));
// Backoffice (spec 035, D-218.3): a default pointing to a deleted password policy shows empty.
const formInitialValues = computed(() => withoutStalePolicy(initialValues.value, passwordPolicies.value));

const edits = ref<{ [key: string]: any } | null>(null);

const hasEdits = computed(() => edits.value !== null && Object.keys(edits.value).length > 0);

const saving = ref(false);

const form = useTemplateRef<InstanceType<typeof BoForm>>('form');

useShortcut(
	'meta+s',
	() => {
		if (hasEdits.value) save();
	},
	form as never,
);

const { confirmLeave, leaveTo } = useEditsGuard(hasEdits);

async function save() {
	if (edits.value === null) return;
	saving.value = true;
	await settingsStore.updateSettings(edits.value);
	await serverStore.hydrate();
	edits.value = null;
	saving.value = false;
	initialValues.value = clone(settingsStore.settings);
}

function discardAndLeave() {
	if (!leaveTo.value) return;
	edits.value = {};
	confirmLeave.value = false;
	router.push(leaveTo.value);
}
</script>

<template>
	<PrivateView :title="$t('settings_project')" icon="tune" :breadcrumb="[{ name: $t('settings'), to: '/settings' }]">
		<template #actions>
			<BoButton
				icon="check"
				:aria-label="$t('save')"
				:title="$t('save')"
				:disabled="!hasEdits"
				:loading="saving"
				@click="save"
			/>
		</template>

		<template #navigation>
			<SettingsNavigation />
		</template>

		<div class="settings max-w-5xl">
			<BoForm
				ref="form"
				card
				:model-value="edits ?? {}"
				:initial-values="formInitialValues"
				:fields="fields"
				:primary-key="1"
				@update:model-value="edits = $event"
			/>
		</div>

		<BoDialog v-model:open="confirmLeave" :title="$t('unsaved_changes')" :description="$t('unsaved_changes_copy')">
			<template #actions>
				<!-- Backoffice: the non-discarding button first, it gets the initial focus (D-76). -->
				<BoButton @click="confirmLeave = false">{{ $t('keep_editing') }}</BoButton>
				<BoButton variant="secondary" @click="discardAndLeave">{{ $t('discard_changes') }}</BoButton>
			</template>
		</BoDialog>
	</PrivateView>
</template>
