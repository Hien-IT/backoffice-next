<script setup lang="ts">
// Backoffice (D-230, DR 12 PR 28310, 28311, 28348): a save that adds or changes permissions on system collections
// for unauthenticated users waits for a confirmation. Shared by the policy page and the Public role page.
import { computed, ref } from 'vue';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import { displayCollectionKey } from '../../../../utils/display-collection-key.ts';
import { groupByCollection, type SystemPermissionChange } from './public-policy.ts';

const props = defineProps<{ changes: SystemPermissionChange[]; saving: boolean }>();

const rows = computed(() => groupByCollection(props.changes));
const hasUnfilteredRead = computed(() => props.changes.some(({ unfilteredRead }) => unfilteredRead));

const pendingSave = ref<(() => Promise<void>) | null>(null);

const open = computed({
	get: () => pendingSave.value !== null,
	set: (value) => {
		if (!value) pendingSave.value = null;
	},
});

function guardSave(saveFn: () => Promise<void>) {
	if (props.saving) return;

	if (props.changes.length === 0) {
		saveFn();
		return;
	}

	pendingSave.value = saveFn;
}

async function confirmSave() {
	const saveFn = pendingSave.value;
	if (!saveFn || props.saving) return;

	await saveFn();
	pendingSave.value = null;
}

defineExpose({ guardSave });

// The Q-2 table header look, as the permission matrix (PermissionsHeader.vue).
const TH =
	'bg-gray-50 px-3 py-2 text-start text-theme-xs font-medium text-gray-500 dark:bg-white/[0.03] dark:text-gray-400';
</script>

<template>
	<BoDialog
		v-model:open="open"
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
							v-for="{ collection, actions } in rows"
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
			<BoButton variant="secondary" @click="open = false">{{ $t('cancel') }}</BoButton>
			<BoButton :loading="saving" @click="confirmSave">{{ $t('save') }}</BoButton>
		</template>
	</BoDialog>
</template>
