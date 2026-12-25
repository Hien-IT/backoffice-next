<script setup lang="ts">
// Backoffice (spec 032, D-214.2, recipe Q-49): Settings > Environment Sync > Export this environment. Saves the config of
// the ticked groups (the answer of GET /backoffice/sync/state) as a JSON file, which a target that cannot call this
// environment takes as its source. Hidden when the API is DR, like the sync page.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiFetch } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import { useEnvironmentSync } from '../../../../composables/use-environment-sync.ts';
import { translateAPIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { saveResponse } from '../../../../utils/save-response.ts';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import SyncCollectionPicker from './components/SyncCollectionPicker.vue';
import SyncGroupPicker from './components/SyncGroupPicker.vue';
import { GROUP_KEYS, type GroupKey } from './types.ts';

const { t } = useI18n();
const { available, ready } = useEnvironmentSync();
const probed = ref(false);
ready.then(() => (probed.value = true));

const groups = ref<GroupKey[]>([...GROUP_KEYS]);
/** D-214.3: the collections of the data model to export; null is every collection. */
const collections = ref<string[] | null>(null);
const some = computed(() => (groups.value.includes('schema') ? collections.value : null));
const names = computed(() => (some.value ?? []).map(encodeURIComponent).join(','));
// shortcut: the names travel in the query string and a proxy caps the request line (nginx: 8 KB by default, not
// measured here); past this length the page asks for fewer. Move the list to a request body if that is ever hit.
const tooMany = computed(() => names.value.length > 6000);
const blocked = computed(() => groups.value.length === 0 || some.value?.length === 0 || tooMany.value);
const busy = ref(false);
const error = ref('');

async function exportFile() {
	if (blocked.value || busy.value) return;
	busy.value = true;
	error.value = '';

	try {
		const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
		const scope = some.value ? `&collections=${names.value}` : '';
		const response = await apiFetch(`/backoffice/sync/state?groups=${groups.value.join(',')}${scope}`);
		await saveResponse(response, `environment-${stamp}.json`);
	} catch (e) {
		error.value = translateAPIError(e as never);
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="$t('sync_export')"
		icon="download"
		:breadcrumb="[
			{ name: $t('settings'), to: '/settings' },
			{ name: $t('settings_sync'), to: '/settings/sync' },
		]"
	>
		<template #navigation>
			<SettingsNavigation />
		</template>

		<form class="flex max-w-6xl flex-col gap-6" :aria-busy="busy || undefined" @submit.prevent="exportFile">
			<p class="m-0 text-sm text-gray-500 dark:text-gray-400">{{ t('sync_export_copy') }}</p>

			<SyncGroupPicker v-model="groups" :legend="t('sync_export_groups')" :disabled="busy" />

			<SyncCollectionPicker v-if="groups.includes('schema')" v-model="collections" :disabled="busy" />
			<BoNotice v-if="tooMany" type="danger">{{ t('sync_export_collections_too_many') }}</BoNotice>

			<BoNotice type="warning">{{ t('sync_export_warning') }}</BoNotice>
			<BoNotice v-if="error" type="danger">{{ error }}</BoNotice>

			<div>
				<BoButton type="submit" icon="download" :loading="busy" :disabled="blocked">
					{{ t('sync_export_download') }}
				</BoButton>
			</div>
		</form>
	</PrivateView>
</template>
