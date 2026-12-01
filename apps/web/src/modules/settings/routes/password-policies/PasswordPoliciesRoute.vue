<script setup lang="ts">
// Backoffice (spec 035, D-218, contracts/web.md, recipe Q-53): Settings > Password Policies, the list. BoTable with
// clickable rows sorted by name, an off rule (null or 0) as ValueNull, the Q-26 blank state, a load error in a danger
// BoNotice. Hidden when the API has no password policies (DR 404, non-admin 403): the Settings not-found page.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoInfo from '../../../../components/BoInfo.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import BoTable, { type BoTableColumn } from '../../../../components/BoTable.vue';
import ValueNull from '../../../../components/render/ValueNull.vue';
import { usePasswordPolicies } from '../../../../composables/use-password-policies.ts';
import { translateAPIError, type APIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';

type Row = {
	id: string;
	name: string;
	min_length: number | null;
	expiry_days: number | null;
	history_count: number | null;
};

const { t } = useI18n();
const router = useRouter();
const { available, ready } = usePasswordPolicies();

const probed = ref(false);
const loading = ref(true);
const error = ref<APIError | null>(null);
const policies = ref<Row[]>([]);

const columns = ref<BoTableColumn[]>([
	{ label: t('name'), key: 'name', sortable: false, width: 240, align: 'left' },
	{ label: t('password_min_length'), key: 'min_length', sortable: false, width: 160, align: 'left' },
	{ label: t('password_expiry_days'), key: 'expiry_days', sortable: false, width: 160, align: 'left' },
	{ label: t('password_history_count'), key: 'history_count', sortable: false, width: 200, align: 'left' },
]);

const NUMBERS = ['min_length', 'expiry_days', 'history_count'] as const;
const CREATE = '/settings/password-policies/+';

ready.then((ok) => {
	probed.value = true;
	if (ok) load();
	else loading.value = false;
});

async function load() {
	loading.value = true;
	error.value = null;

	try {
		policies.value = await sdk.request<Row[]>(
			requestEndpoint('/backoffice/password-policies', {
				method: 'GET',
				params: { fields: ['id', 'name', ...NUMBERS], limit: -1, sort: 'name' },
			}),
		);
	} catch (err) {
		error.value = err as APIError;
	} finally {
		loading.value = false;
	}
}

function openPolicy({ item }: { item: Record<string, any> }) {
	router.push(`/settings/password-policies/${item['id']}`);
}
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="$t('settings_password_policies')"
		icon="password"
		:breadcrumb="[{ name: $t('settings'), to: '/settings' }]"
	>
		<template #actions>
			<BoButton
				icon="add"
				:to="CREATE"
				:aria-label="$t('create_password_policy')"
				:title="$t('create_password_policy')"
			/>
		</template>

		<template #navigation>
			<SettingsNavigation />
		</template>

		<div class="password-policies max-w-5xl">
			<BoNotice v-if="error" type="danger">{{ translateAPIError(error) }}</BoNotice>

			<BoInfo v-else-if="!loading && policies.length === 0" icon="password" :title="$t('no_password_policies')">
				<template #append>
					<BoButton :to="CREATE">{{ $t('create_password_policy') }}</BoButton>
				</template>
			</BoInfo>

			<BoTable
				v-else
				v-model:columns="columns"
				:rows="policies"
				row-key="id"
				:loading="loading"
				@click:row="openPolicy"
			>
				<template #[`item.name`]="{ item }">
					<span class="truncate text-gray-800 dark:text-white/90" :title="item.name">{{ item.name }}</span>
				</template>

				<template v-for="key in NUMBERS" :key="key" #[`item.${key}`]="{ item }">
					<template v-if="item[key]">{{ item[key] }}</template>
					<ValueNull v-else />
				</template>
			</BoTable>
		</div>
	</PrivateView>
</template>
