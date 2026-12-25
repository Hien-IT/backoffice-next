<script setup lang="ts">
// Backoffice (spec 032, D-214.1, contracts/web.md, recipe Q-49): Settings > Environment Sync. One screen compares and
// selects: connect form, the rows per group with a state filter, a confirm dialog, the result. Compare redesign trial:
// after a comparison the form gives way to one line with the source, groups without a row for the filter share one
// line, and a row opens what applying it changes under itself (no dialog). D-214.2: the header links
// to the export page (SyncExportRoute), whose file a target that cannot call this environment takes as its source. Hidden
// when the API is DR (the probe of useEnvironmentSync answers 404 there): the page shows the Settings not-found page.
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../components/BoButton.vue';
import BoIcon from '../../../../components/BoIcon.vue';
import BoInput from '../../../../components/BoInput.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import BoTabs from '../../../../components/BoTabs.vue';
import { useEnvironmentSync } from '../../../../composables/use-environment-sync.ts';
import { notify } from '../../../../composables/use-notices.ts';
import { translateAPIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { useCollectionsStore } from '../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useFlowsStore } from '../../../../stores/flows.ts';
import { usePermissionsStore } from '../../../../stores/permissions.ts';
import { useRelationsStore } from '../../../../stores/relations.ts';
import { useSettingsStore } from '../../../../stores/settings.ts';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import SyncConfirmDialog from './components/SyncConfirmDialog.vue';
import SyncConnectForm from './components/SyncConnectForm.vue';
import SyncGroup from './components/SyncGroup.vue';
import SyncResult from './components/SyncResult.vue';
import { GROUP_KEYS, type StateFilter } from './types.ts';
import { reasonMessage, useSync } from './use-sync.ts';

const { t } = useI18n();
const { available, ready } = useEnvironmentSync();
const probed = ref(false);
ready.then(() => (probed.value = true));

const sync = useSync();
const { url, token, mode, file, groups, phase, error, compared, rows, selected, selectedRows, result, filter, search } =
	sync;

const confirmOpen = ref(false);
const formOpen = ref(true);
const changeSource = useTemplateRef<{ $el: HTMLElement }>('changeSource');
const connectForm = useTemplateRef<{ $el: HTMLElement }>('connectForm');

const busy = computed(() => phase.value === 'comparing' || phase.value === 'applying');

const errorText = computed(() => {
	if (!error.value) return '';
	const reason = error.value.errors?.[0]?.extensions?.reason;
	const known = reasonMessage(reason);
	return known ? t(known.key, known.params ?? {}) : (reason ?? translateAPIError(error.value as never));
});

const stale = computed(
	() => error.value?.errors?.[0]?.extensions?.reason === 'The comparison is out of date, compare again',
);

const count = (state: StateFilter) =>
	rows.value.filter((r) => (state === 'all' ? true : state === 'changes' ? r.state !== 'same' : r.state === state))
		.length;

const tabs = computed(() =>
	(['changes', 'changed', 'source_only', 'target_only', 'all'] as StateFilter[]).map((value) => ({
		value,
		label: `${t(`sync_filter_${value}`)} (${count(value)})`,
	})),
);

const comparedGroups = computed(() => GROUP_KEYS.filter((g) => compared.value?.groups.includes(g)));
const visibleRows = (group: string) => rows.value.filter((r) => r.group === group && sync.visible(r));
const shownGroups = computed(() => comparedGroups.value.filter((g) => visibleRows(g).length > 0));
const emptyGroups = computed(() => comparedGroups.value.filter((g) => visibleRows(g).length === 0));

// D-214.3 (FR-052): with a file that holds a part of the data model, the collections that were compared.
const scopeNote = computed(() => {
	const scope = compared.value?.schema_scope;
	if (!scope) return undefined;
	const all = t('sync_schema_scope', { count: scope.length, names: scope.join(', ') });
	if (scope.length <= 10) return { text: all, title: all };
	const names = t('sync_schema_scope_more', { names: scope.slice(0, 10).join(', '), count: scope.length - 10 });
	return { text: t('sync_schema_scope', { count: scope.length, names }), title: all };
});

async function compare() {
	await sync.compare();
	if (phase.value !== 'compared' || error.value) return;

	// The form goes away with the button that had the focus: the focus moves to what brings the form back.
	formOpen.value = false;
	await nextTick();
	changeSource.value?.$el.focus();
}

// The button goes away with the line it is on: the focus moves into the form it opened.
async function openForm() {
	formOpen.value = true;
	await nextTick();
	connectForm.value?.$el.querySelector<HTMLElement>('input, button')?.focus();
}

async function confirm() {
	await sync.apply();
	confirmOpen.value = false;

	if (phase.value === 'done') {
		notify({ title: t('sync_applied'), type: 'success' });
		// The stores read what the apply changed, as after a manual edit.
		await Promise.allSettled([
			useCollectionsStore().hydrate(),
			useFieldsStore().hydrate(),
			useRelationsStore().hydrate(),
			useSettingsStore().hydrate(),
			usePermissionsStore().hydrate(),
			useFlowsStore().hydrate(),
		]);
	}
}
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView
		v-else
		:title="$t('settings_sync')"
		icon="sync_alt"
		:breadcrumb="[{ name: $t('settings'), to: '/settings' }]"
	>
		<template #navigation>
			<SettingsNavigation />
		</template>

		<template #actions>
			<BoButton variant="secondary" icon="download" to="/settings/sync/export">
				{{ t('sync_export') }}
			</BoButton>
			<BoButton
				v-if="phase === 'compared' || phase === 'applying'"
				icon="check"
				:disabled="selected.size === 0 || busy"
				@click="confirmOpen = true"
			>
				{{ t('sync_apply_count', { count: selected.size }) }}
			</BoButton>
		</template>

		<div class="flex max-w-6xl flex-col gap-6">
			<p class="m-0 text-sm text-gray-500 dark:text-gray-400">{{ t('sync_copy') }}</p>

			<SyncConnectForm
				v-if="formOpen || !compared"
				ref="connectForm"
				v-model:url="url"
				v-model:token="token"
				v-model:groups="groups"
				v-model:mode="mode"
				:file-name="file?.name"
				:busy="busy"
				@compare="compare()"
				@pick="sync.pickFile"
			/>

			<div
				v-else
				class="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 px-4 py-2.5 dark:border-gray-800"
				data-testid="sync-source-summary"
			>
				<BoIcon
					:name="mode === 'file' ? 'description' : 'link'"
					size="sm"
					class="shrink-0 text-gray-500 dark:text-gray-400"
				/>
				<p class="m-0 min-w-0 flex-1 text-sm wrap-anywhere text-gray-500 dark:text-gray-400">
					<span class="font-medium text-gray-800 dark:text-white/90" data-testid="sync-source-name">
						{{ mode === 'file' ? file?.name : url }}
					</span>
					·
					{{ t('sync_source_info', { version: compared.source.backoffice, vendor: compared.source.vendor }) }}
				</p>
				<BoButton ref="changeSource" variant="secondary" size="sm" :disabled="busy" @click="openForm()">
					{{ t('sync_change_source') }}
				</BoButton>
			</div>

			<BoNotice v-if="error" type="danger">
				<span>{{ errorText }}</span>
				<BoButton v-if="stale" class="ms-3" variant="secondary" size="sm" @click="compare()">
					{{ t('sync_compare_again') }}
				</BoButton>
			</BoNotice>

			<SyncResult v-if="phase === 'done' && result" :result="result" />

			<div v-if="phase === 'done'">
				<BoButton variant="secondary" icon="refresh" @click="compare()">{{ t('sync_compare_again') }}</BoButton>
			</div>

			<section v-if="compared && phase !== 'done'" :aria-busy="busy || undefined" class="flex flex-col gap-4">
				<p v-if="formOpen" class="m-0 text-sm text-gray-500 dark:text-gray-400">
					{{ t('sync_source_info', { version: compared.source.backoffice, vendor: compared.source.vendor }) }}
				</p>

				<BoTabs v-model="filter" :items="tabs" :label="t('sync_filter')">
					<template #content>
						<div class="flex flex-col gap-4 pt-4">
							<div class="max-w-xs">
								<BoInput
									v-model="search"
									type="search"
									:placeholder="t('sync_search')"
									:aria-label="t('sync_search')"
								/>
							</div>
							<SyncGroup
								v-for="group in shownGroups"
								:key="group"
								:group="group"
								:rows="visibleRows(group)"
								:all="rows.filter((r) => r.group === group)"
								:selected="selected"
								:state="sync.groupState(group)"
								:is-locked="sync.isLocked"
								:disabled="busy"
								:note="group === 'schema' ? scopeNote : undefined"
								@toggle="sync.toggle"
								@toggle-group="sync.toggleGroup(group, $event)"
							/>
							<p
								v-if="emptyGroups.length > 0"
								class="m-0 text-sm text-gray-500 dark:text-gray-400"
								data-testid="sync-empty-groups"
							>
								{{ t('sync_groups_no_rows', { groups: emptyGroups.map((g) => t(`sync_group_${g}`)).join(', ') }) }}
							</p>
							<p
								v-if="scopeNote && emptyGroups.includes('schema')"
								class="m-0 text-theme-xs wrap-anywhere text-gray-500 dark:text-gray-400"
								:title="scopeNote.title"
								data-testid="sync-scope"
							>
								{{ scopeNote.text }}
							</p>
						</div>
					</template>
				</BoTabs>
			</section>
		</div>

		<SyncConfirmDialog
			v-model:open="confirmOpen"
			:rows="selectedRows"
			:busy="phase === 'applying'"
			@confirm="confirm"
		/>
	</PrivateView>
</template>
