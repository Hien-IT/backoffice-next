<script setup lang="ts">
// Backoffice (spec 042, D-237, contracts/web.md, recipe Q-60): Settings > Custom APIs, the list. BoTable with clickable
// rows sorted by path, the method as a neutral chip, the path with its /api prefix, the status as a Badge with its word,
// the Q-26 blank state, a load error in a danger BoNotice. 503 (unsupported database): only the reason. Hidden when the
// probe says no (DR or flag off 404, non-admin 403): the Settings not-found page.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoChip from '../../../../components/BoChip.vue';
import BoInfo from '../../../../components/BoInfo.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import BoTable, { type BoTableColumn } from '../../../../components/BoTable.vue';
import { useCustomApis } from '../../../../composables/use-custom-apis.ts';
import { translateAPIError, type APIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import { STATUS_BADGE } from './custom-api.ts';

type Row = { id: string; name: string; method: string; path: string; status: 'active' | 'inactive' };

const { t } = useI18n();
const router = useRouter();
const { available, unsupported, ready } = useCustomApis();

const probed = ref(false);
const loading = ref(true);
const error = ref<APIError | null>(null);
const endpoints = ref<Row[]>([]);

const columns = ref<BoTableColumn[]>([
	{ label: t('custom_api_name'), key: 'name', sortable: false, width: 240, align: 'left' },
	{ label: t('custom_api_method'), key: 'method', sortable: false, width: 120, align: 'left' },
	{ label: t('custom_api_path'), key: 'path', sortable: false, width: 320, align: 'left' },
	{ label: t('custom_api_status'), key: 'status', sortable: false, width: 140, align: 'left' },
]);

const CREATE = '/settings/custom-apis/+';

ready.then((ok) => {
	probed.value = true;
	if (ok && !unsupported.value) load();
	else loading.value = false;
});

async function load() {
	loading.value = true;
	error.value = null;

	try {
		endpoints.value = await sdk.request<Row[]>(
			requestEndpoint('/backoffice/custom-apis', {
				method: 'GET',
				params: { fields: ['id', 'name', 'method', 'path', 'status'], limit: -1, sort: 'path' },
			}),
		);
	} catch (err) {
		error.value = err as APIError;
	} finally {
		loading.value = false;
	}
}

function openEndpoint({ item }: { item: Record<string, any> }) {
	router.push(`/settings/custom-apis/${item['id']}`);
}
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="$t('settings_custom_apis')"
		icon="api"
		:breadcrumb="[{ name: $t('settings'), to: '/settings' }]"
	>
		<template #actions>
			<BoButton
				v-if="!unsupported"
				icon="add"
				:to="CREATE"
				:aria-label="$t('custom_api_create')"
				:title="$t('custom_api_create')"
			/>
		</template>

		<template #navigation>
			<SettingsNavigation />
		</template>

		<div class="custom-apis max-w-5xl">
			<BoInfo v-if="unsupported" icon="block" :title="$t('custom_api_unsupported')" />

			<BoNotice v-else-if="error" type="danger">{{ translateAPIError(error) }}</BoNotice>

			<BoInfo v-else-if="!loading && endpoints.length === 0" icon="api" :title="$t('custom_api_none')">
				<template #append>
					<BoButton :to="CREATE">{{ $t('custom_api_create') }}</BoButton>
				</template>
			</BoInfo>

			<BoTable
				v-else
				v-model:columns="columns"
				:rows="endpoints"
				row-key="id"
				:loading="loading"
				@click:row="openEndpoint"
			>
				<template #[`item.name`]="{ item }">
					<span class="truncate text-gray-800 dark:text-white/90" :title="item.name">{{ item.name }}</span>
				</template>
				<template #[`item.method`]="{ item }">
					<BoChip size="sm" class="font-mono" :text="item.method" />
				</template>
				<template #[`item.path`]="{ item }">
					<code class="truncate text-theme-xs text-gray-800 dark:text-white/90" :title="`/api${item.path}`">
						/api{{ item.path }}
					</code>
				</template>
				<template #[`item.status`]="{ item }">
					<span :class="STATUS_BADGE[item.status as Row['status']]">
						{{ $t(item.status === 'active' ? 'custom_api_status_active' : 'custom_api_status_inactive') }}
					</span>
				</template>
			</BoTable>
		</div>
	</PrivateView>
</template>
