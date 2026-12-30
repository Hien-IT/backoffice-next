<!-- Ported from DR: app/src/modules/settings/routes/flows/overview.vue -->
<script setup lang="ts">
// Backoffice (spec 017 US1, FR-010 to FR-016, recipes Q-2 and Q-33): VTable is BoTable in a `fill` page (D-99: only the
// table body scrolls, so the header stays fixed as DR `fixed-header`), the status column is a Badge instead of
// the formatted-value display (same two labels), VMenu is BoMenu on a named `more_vert` button, VDialog is BoDialog,
// VInfo is BoInfo, the header button is BoButton. No breadcrumb (D-101). api goes through the SDK; errors open the error
// dialog (D-66). The list reads the flows store only: opening the page sends no request, as in DR (CHK021).
import type { Field, Filter, FlowRaw, Type } from '@directus/types';
import { sortBy } from 'lodash-es';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterView, useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoIcon from '../../../../components/BoIcon.vue';
import BoInfo from '../../../../components/BoInfo.vue';
import BoInput from '../../../../components/BoInput.vue';
import BoMenu from '../../../../components/BoMenu.vue';
import BoTable, { type BoTableColumn, type BoTableSort } from '../../../../components/BoTable.vue';
import SearchInput from '../../../../components/SearchInput.vue';
import { useCollectionPermissions } from '../../../../composables/use-permissions/index.ts';
import { notify, showUnexpectedError } from '../../../../composables/use-notices.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { useFlowsStore } from '../../../../stores/flows.ts';
import { useRelationsStore } from '../../../../stores/relations.ts';
import { filterItems } from '../../../../utils/filter-items.ts';
import { flowName } from '../../../../utils/flow-name.ts';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import FlowDrawer from './FlowDrawer.vue';
import { searchFlows } from './search-flows.ts';
import { getTriggers } from './triggers.ts';
import { useDuplicate } from './use-duplicate.ts';

const { t } = useI18n();

const router = useRouter();

const { createAllowed, updateAllowed } = useCollectionPermissions('directus_flows');
const { createAllowed: createOperationsAllowed } = useCollectionPermissions('directus_operations');

const confirmDelete = ref<FlowRaw | null>(null);
const deletingFlow = ref(false);
const editFlow = ref<string | undefined>();

const columns = ref<BoTableColumn[]>([
	{ label: '', key: 'icon', width: 42, sortable: false, align: 'left' },
	{ label: t('status'), key: 'status', width: 100, sortable: true, align: 'left' },
	{ label: t('name'), key: 'name', width: 240, sortable: true, align: 'left' },
	{ label: t('description'), key: 'description', width: 360, sortable: false, align: 'left' },
]);

const internalSort = ref<BoTableSort>({ by: 'name', desc: false });

const flowsStore = useFlowsStore();

// Backoffice (spec 045, D-251.1): from DR 12 PR 27472, the rows carry the name the user reads, so it is also what the
// list searches, filters and sorts by. Writes use the id only; the stored name stays in the store.
const namedFlows = computed(() => flowsStore.flows.map((flow) => ({ ...flow, name: flowName(flow.name) })));

const flows = computed<FlowRaw[]>(() => {
	const by = (internalSort.value.by ?? 'name') as keyof FlowRaw;
	const sortedFlows = sortBy(searchFlows(filteredFlows.value, search.value), (flow) => flow[by]);
	return internalSort.value.desc ? sortedFlows.reverse() : sortedFlows;
});

// Backoffice (spec 045, D-251, recipe Q-66; the idea is from DR 12 PR 28206): keyword and filter run on the flows of the
// store, so they send no request, and are kept nowhere: the page opens with every flow.
const search = ref<string | null>(null);
const filter = ref<Filter | null>(null);
const fieldsStore = useFieldsStore();
const relationsStore = useRelationsStore();

const filteredFlows = computed(() =>
	filterItems(namedFlows.value, filter.value, (field) => fieldsStore.getField('directus_flows', field)?.type),
);

// The fields with one value the store has: no relations, no trigger options (json).
const FILTER_TYPES: Type[] = [
	'string',
	'text',
	'integer',
	'bigInteger',
	'float',
	'decimal',
	'boolean',
	'date',
	'dateTime',
	'time',
	'timestamp',
	'uuid',
];

const fieldFilter = ({ collection, field, type }: Field) =>
	collection === 'directus_flows' &&
	FILTER_TYPES.includes(type) &&
	relationsStore.getRelationsForField(collection, field).length === 0;

// The names of the flow drawer; `/fields` declares no choices for these three.
const { triggers } = getTriggers();
const fieldChoices = computed(() => ({
	status: [
		{ text: t('active'), value: 'active' },
		{ text: t('inactive'), value: 'inactive' },
	],
	trigger: triggers.map(({ id }) => ({ text: t(`triggers.${id}.name`), value: id })),
	accountability: [
		{ text: t('flow_tracking_all'), value: 'all' },
		{ text: t('flow_tracking_activity'), value: 'activity' },
	],
}));

function clearFilters() {
	search.value = null;
	filter.value = null;
}

const shownStatus = computed(() => {
	if (!search.value?.trim() && !filter.value) return '';
	return flows.value.length === 0
		? t('no_results')
		: t('flows_shown', { count: flows.value.length }, flows.value.length);
});

function updateSort(sort: BoTableSort | null) {
	internalSort.value = sort ?? { by: 'name', desc: false };
}

function navigateToFlow({ item: flow, event }: { item: Record<string, any>; event: Event }) {
	const route = { name: 'settings-flows-item', params: { primaryKey: flow['id'] } };
	const mouse = event as MouseEvent;

	if (mouse.ctrlKey || mouse.metaKey || mouse.button === 1) {
		window.open(router.resolve(route).href, '_blank');
	} else {
		router.push(route);
	}
}

async function deleteFlow() {
	if (!confirmDelete.value || deletingFlow.value) return;

	deletingFlow.value = true;

	try {
		await sdk.request(requestEndpoint(`/flows/${confirmDelete.value.id}`, { method: 'DELETE' }));
		await flowsStore.hydrate();
		confirmDelete.value = null;
	} catch (error) {
		showUnexpectedError(error);
	} finally {
		deletingFlow.value = false;
	}
}

// Backoffice (spec 017 D-231, DR 12 PR 28321): rows can be selected and set active or inactive together through one
// PATCH /flows; the row menu keeps the DR 11 request PATCH /flows/:id (payload parity with the DR app).
const selectedKeys = ref<string[]>([]);
const selectedFlows = computed(() => flowsStore.flows.filter(({ id }) => selectedKeys.value.includes(id)));
const canActivateSelected = computed(() => selectedFlows.value.some(({ status }) => status !== 'active'));
const canDeactivateSelected = computed(() => selectedFlows.value.some(({ status }) => status === 'active'));
const updatingStatus = ref(false);

// Spec 045 (FR-017): only shown rows are selected. Another keyword or filter starts the selection again; a flow that
// leaves the list after a write leaves the selection.
watch([search, filter], () => (selectedKeys.value = []));
watch(flows, (shown) => {
	selectedKeys.value = selectedKeys.value.filter((key) => shown.some(({ id }) => id === key));
});

async function setFlowsStatus(keys: string[], status: 'active' | 'inactive', byId = false) {
	// Only the flows whose status changes
	const changedKeys = flowsStore.flows
		.filter((flow) => keys.includes(flow.id) && flow.status !== status)
		.map(({ id }) => id);

	if (changedKeys.length === 0 || updatingStatus.value) return;

	updatingStatus.value = true;

	try {
		await sdk.request(
			byId
				? requestEndpoint(`/flows/${changedKeys[0]}`, { method: 'PATCH', body: { status } })
				: requestEndpoint('/flows', { method: 'PATCH', body: { keys: changedKeys, data: { status } } }),
		);
		await flowsStore.hydrate();
	} catch (error) {
		showUnexpectedError(error);
	} finally {
		updatingStatus.value = false;
	}
}

// Backoffice (spec 045, D-251, recipe Q-66): from DR 12 PR 28206, a copy of a flow from its row menu.
const duplicateSource = ref<FlowRaw | null>(null);
const duplicateName = ref('');

const { duplicating, duplicate } = useDuplicate({
	source: duplicateSource,
	name: duplicateName,
	onSuccess: async (name) => {
		await flowsStore.hydrate();
		notify({ title: t('duplicate_flow_success', { flow: flowName(name) }), type: 'success' });
	},
});

function openDuplicate(flow: FlowRaw) {
	duplicateName.value = `${flow.name} (copy)`;
	// A new object each time, so a copy cancelled before does not go on in this dialog.
	duplicateSource.value = { ...flow };
}

const duplicateOpen = computed({
	get: () => !!duplicateSource.value,
	set: (open: boolean) => {
		if (!open) duplicateSource.value = null;
	},
});

function onFlowDrawerCompletion(id: string) {
	if (editFlow.value === '+') {
		router.push({ name: 'settings-flows-item', params: { primaryKey: id } });
	}

	editFlow.value = undefined;
}

function menuItems(flow: FlowRaw) {
	return [
		{
			text: t(flow.status === 'active' ? 'set_flow_inactive' : 'set_flow_active'),
			icon: flow.status === 'active' ? 'block' : 'check',
			disabled: updateAllowed.value !== true || updatingStatus.value,
			onSelect: () => setFlowsStatus([flow.id], flow.status === 'active' ? 'inactive' : 'active', true),
		},
		{ text: t('edit_flow'), icon: 'edit', onSelect: () => (editFlow.value = flow.id) },
		{
			text: t('duplicate_flow'),
			icon: 'content_copy',
			disabled: createAllowed.value !== true || createOperationsAllowed.value !== true,
			onSelect: () => openDuplicate(flow),
		},
		{ text: t('delete_flow'), icon: 'delete', danger: true, onSelect: () => (confirmDelete.value = flow) },
	];
}

const deleteOpen = computed({
	get: () => !!confirmDelete.value,
	set: (open: boolean) => {
		if (!open) confirmDelete.value = null;
	},
});

const BADGE = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-theme-xs font-medium';
const STATUS: Record<string, string> = {
	active: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
	inactive: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80',
};
const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
</script>

<template>
	<PrivateView :title="$t('flows')" icon="bolt" :breadcrumb="[{ name: $t('settings'), to: '/settings' }]" fill>
		<template #navigation>
			<SettingsNavigation />
		</template>

		<template #actions>
			<SearchInput
				v-model="search"
				v-model:filter="filter"
				collection="directus_flows"
				:placeholder="$t('search_flow')"
				:field-filter="fieldFilter"
				:field-choices="fieldChoices"
			/>
			<BoButton
				v-if="canActivateSelected"
				variant="secondary"
				icon="check"
				:aria-label="updateAllowed ? $t('set_flows_active') : $t('not_allowed')"
				:title="updateAllowed ? $t('set_flows_active') : $t('not_allowed')"
				:disabled="updateAllowed !== true || updatingStatus"
				@click="setFlowsStatus(selectedKeys, 'active')"
			/>
			<BoButton
				v-if="canDeactivateSelected"
				variant="secondary"
				icon="block"
				:aria-label="updateAllowed ? $t('set_flows_inactive') : $t('not_allowed')"
				:title="updateAllowed ? $t('set_flows_inactive') : $t('not_allowed')"
				:disabled="updateAllowed !== true || updatingStatus"
				@click="setFlowsStatus(selectedKeys, 'inactive')"
			/>
			<BoButton
				icon="add"
				:aria-label="createAllowed ? $t('create_flow') : $t('not_allowed')"
				:title="createAllowed ? $t('create_flow') : $t('not_allowed')"
				:disabled="createAllowed === false"
				@click="editFlow = '+'"
			/>
		</template>

		<p class="sr-only" role="status">{{ shownStatus }}</p>

		<BoInfo v-if="flowsStore.flows.length === 0" icon="bolt" :title="$t('no_flows')">
			{{ $t('no_flows_copy') }}

			<template v-if="createAllowed" #append>
				<BoButton @click="editFlow = '+'">{{ $t('create_flow') }}</BoButton>
			</template>
		</BoInfo>

		<BoInfo v-else-if="flows.length === 0" icon="search" :title="$t('no_results')">
			{{ $t('no_results_copy') }}

			<template #append>
				<BoButton @click="clearFilters">{{ $t('clear_filters') }}</BoButton>
			</template>
		</BoInfo>

		<BoTable
			v-else
			v-model:columns="columns"
			v-model="selectedKeys"
			:rows="flows"
			row-key="id"
			show-select="multiple"
			:sort="internalSort"
			show-resize
			fixed-header
			:append-width="48"
			@click:row="navigateToFlow"
			@update:sort="updateSort($event)"
		>
			<template #[`item.icon`]="{ item }">
				<BoIcon
					:name="item.icon ?? 'bolt'"
					size="sm"
					:class="{ 'text-brand-500 dark:text-brand-400': !item.color }"
					:style="item.color ? { color: item.color } : undefined"
				/>
			</template>

			<template #[`item.status`]="{ item }">
				<span :class="[BADGE, STATUS[item.status] ?? STATUS['inactive']]">{{ $t(item.status) }}</span>
			</template>

			<template #[`item.name`]="{ item }">
				<div class="truncate text-gray-800 dark:text-white/90" :title="item.name">{{ item.name }}</div>
			</template>

			<template #[`item.description`]="{ item }">
				<div v-if="item.description" class="truncate" :title="item.description">{{ item.description }}</div>
			</template>

			<template #item-append="{ item }">
				<BoMenu :items="menuItems(item as FlowRaw)" side="left" align="start">
					<template #trigger>
						<button
							type="button"
							class="ctx-toggle inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
							:class="FOCUS"
							:aria-label="$t('item_options', { item: item.name })"
						>
							<BoIcon name="more_vert" size="sm" />
						</button>
					</template>
				</BoMenu>
			</template>
		</BoTable>

		<BoDialog v-model:open="deleteOpen" :title="$t('flow_delete_confirm', { flow: confirmDelete?.name ?? '' })">
			<form id="delete-flow-form" @submit.prevent="deleteFlow" />

			<template #actions>
				<BoButton variant="secondary" autofocus @click="confirmDelete = null">{{ $t('cancel') }}</BoButton>
				<BoButton type="submit" form="delete-flow-form" variant="danger" :loading="deletingFlow">
					{{ $t('delete_label') }}
				</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="duplicateOpen" :title="$t('duplicate_flow')" :description="$t('duplicate_flow_note')">
			<form id="duplicate-flow-form" @submit.prevent="duplicate">
				<BoInput v-model="duplicateName" autofocus :label="$t('flow_name')" />
			</form>

			<template #actions>
				<BoButton variant="secondary" @click="duplicateOpen = false">{{ $t('cancel') }}</BoButton>
				<BoButton
					type="submit"
					form="duplicate-flow-form"
					:disabled="duplicateName.trim() === ''"
					:loading="duplicating"
				>
					{{ $t('duplicate') }}
				</BoButton>
			</template>
		</BoDialog>

		<FlowDrawer
			:active="editFlow !== undefined"
			:primary-key="editFlow ?? '+'"
			@cancel="editFlow = undefined"
			@done="onFlowDrawerCompletion"
		/>

		<RouterView name="add" />
	</PrivateView>
</template>
