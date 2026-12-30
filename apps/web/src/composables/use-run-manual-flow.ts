// Ported from DR: app/src/composables/use-flows.ts
// Backoffice: the result is a toast (notify) or the error dialog (showUnexpectedError) like DR (owner 2026-12-21; an
// inline BoNotice under the page before, from D-45). useInjectRunManualFlow builds this
// composable as a default when no screen provided one (FR-057, R10), so `header` and `presentation-links` run flows
// on their own; DR falls back to a no-op there.
import formatTitle from '@directus/format-title';
import type { FlowRaw, Item, PrimaryKey } from '@directus/types';
import { computed, inject, provide, type Ref, ref, unref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiFetch } from '../api/sdk.ts';
import { useFlowsStore } from '../stores/flows.ts';
import { useNotificationsStore } from '../stores/notifications.ts';
import { flowName } from '../utils/flow-name.ts';
import { translate } from '../utils/translate-object-values.ts';
import { useCollection } from './use-collection.ts';
import { notify, showUnexpectedError } from './use-notices.ts';

interface UseFlowsOptions {
	collection: Ref<string>;
	primaryKey?: Ref<PrimaryKey | null>;
	selection?: Ref<Item[]>;
	location: 'collection' | 'item';
	hasEdits?: Ref<boolean>;
	onRefreshCallback: () => void;
}

export type ManualFlow = FlowRaw & {
	tooltip: string;
	isFlowDisabled: boolean;
};

export interface FlowDialogsContext {
	confirmButtonCTA: string;
	confirmDialogDetails: { description: any; fields: any } | null;
	confirmUnsavedChanges: (flowId: string) => void;
	confirmCustomDialog: (flowId: string) => void;
	confirmValues: Record<string, any> | null;
	currentFlowId: string | null;
	displayCustomConfirmDialog: boolean;
	displayUnsavedChangesDialog: boolean;
	isConfirmButtonDisabled: boolean;
	resetConfirm: () => void;
	updateFieldValues: (event: Record<string, any>) => void;
}

export interface RunManualFlowContext {
	runManualFlow: (flowId: string) => void;
	runningFlows: Ref<string[]>;
	isActiveFlow: (flowId: string) => boolean | undefined;
}

const runManualFlowSymbol = 'runManualFlow';

export function useFlows(options: UseFlowsOptions) {
	const { collection, hasEdits = ref(false), location, onRefreshCallback, primaryKey, selection = ref([]) } = options;

	const { t } = useI18n();
	const { primaryKeyField } = useCollection(collection);
	const flowsStore = useFlowsStore();
	const notificationStore = useNotificationsStore();

	const runningFlows = ref<string[]>([]);
	const confirmValues = ref<Record<string, any> | null>(null);
	const confirmedUnsavedChanges = ref<boolean>(false);
	const confirmedCustomDialog = ref<boolean>(false);
	const currentFlowId = ref<string | null>(null);

	const currentFlow = computed(() => {
		if (!currentFlowId.value) return null;

		return manualFlows.value.find((flow) => flow.id === currentFlowId.value);
	});

	const currentFlowConfirmations = computed(() => {
		if (!currentFlow.value) return null;

		return {
			isUnsavedChangesConfirmationRequired: hasEdits.value,
			isUnsavedChangesConfirmed: confirmedUnsavedChanges.value,
			isCustomDialogConfirmationRequired: currentFlow.value.options?.['requireConfirmation'],
			isCustomDialogConfirmed: confirmedCustomDialog.value,
		};
	});

	const flowDialogsContext = computed<FlowDialogsContext>(() => ({
		confirmButtonCTA: confirmButtonCTA.value,
		confirmDialogDetails: confirmDialogDetails.value,
		confirmUnsavedChanges,
		confirmCustomDialog,
		confirmValues: confirmValues.value,
		currentFlowId: currentFlowId.value,
		displayCustomConfirmDialog: displayCustomConfirmDialog.value,
		displayUnsavedChangesDialog: displayUnsavedChangesDialog.value,
		isConfirmButtonDisabled: isConfirmButtonDisabled.value,
		resetConfirm,
		updateFieldValues,
	}));

	const confirmButtonCTA = computed(() => {
		if (displayUnsavedChangesDialog.value) return t('run_flow_anyway');
		if (location === 'item') return t('run_flow_on_current');
		if (selection.value.length === 0) return t('run_flow');
		return t('run_flow_on_selected', selection.value.length);
	});

	const confirmDialogDetails = computed(() => {
		if (!currentFlow.value) return null;

		if (!currentFlow.value.options?.['requireConfirmation']) return null;

		return {
			description: currentFlow.value.options['confirmationDescription'],
			fields: (currentFlow.value.options['fields'] ?? []).map((field: Record<string, any>) => ({
				...field,
				name: !field['name'] && field['field'] ? formatTitle(field['field']) : field['name'],
			})),
		};
	});

	const displayCustomConfirmDialog = computed(
		() =>
			!!currentFlowId.value &&
			!!confirmDialogDetails.value &&
			!!currentFlowConfirmations.value?.isCustomDialogConfirmationRequired &&
			!currentFlowConfirmations.value?.isCustomDialogConfirmed &&
			!displayUnsavedChangesDialog.value,
	);

	const displayUnsavedChangesDialog = computed(
		() =>
			!!currentFlowId.value &&
			!!currentFlowConfirmations.value?.isUnsavedChangesConfirmationRequired &&
			!currentFlowConfirmations.value?.isUnsavedChangesConfirmed,
	);

	const isConfirmButtonDisabled = computed(() => {
		if (!currentFlowId.value) return true;

		for (const field of confirmDialogDetails.value?.fields || []) {
			if (
				field.meta?.required &&
				(!confirmValues.value ||
					confirmValues.value[field.field] === null ||
					confirmValues.value[field.field] === undefined)
			) {
				return true;
			}
		}

		return false;
	});

	const manualFlows = computed<ManualFlow[]>(() => {
		const manualFlows = flowsStore
			.getManualFlowsForCollection(collection.value)
			.filter(
				(flow) =>
					!flow.options?.['location'] ||
					flow.options?.['location'] === 'both' ||
					flow.options?.['location'] === location,
			)
			.map((flow) => ({
				...flow,
				// Backoffice (spec 045, D-251.1): from DR 12 PR 27472
				name: flowName(flow.name),
				options: flow.options ? translate(flow.options) : null,
				tooltip: getFlowTooltip(flow),
				isFlowDisabled: checkFlowDisabled(flow),
			}));

		function getFlowTooltip(manualFlow: FlowRaw) {
			if (location === 'item') return t('run_flow_on_current');

			if (manualFlow.options?.['requireSelection'] === false && selection.value.length === 0) {
				return t('run_flow_on_current_collection');
			}

			return t('run_flow_on_selected', selection.value.length || 0);
		}

		function checkFlowDisabled(manualFlow: FlowRaw) {
			if (location === 'item' || manualFlow.options?.['requireSelection'] === false) return false;
			return !unref(primaryKey) && selection.value.length === 0;
		}

		return manualFlows;
	});

	function isActiveFlow(flowId: string) {
		const flow = manualFlows.value.find((flow) => flow.id === flowId);

		return flow && flow.status === 'active';
	}

	function resetConfirm() {
		currentFlowId.value = null;
		confirmValues.value = null;
		confirmedUnsavedChanges.value = false;
		confirmedCustomDialog.value = false;
	}

	function confirmUnsavedChanges(flowId: string) {
		confirmedUnsavedChanges.value = true;

		if (!confirmDialogDetails.value) {
			runManualFlow(flowId);
		}
	}

	function confirmCustomDialog(flowId: string) {
		if (isConfirmButtonDisabled.value) return;

		confirmedCustomDialog.value = true;

		runManualFlow(flowId);
	}

	function provideRunManualFlow() {
		provide<RunManualFlowContext>(runManualFlowSymbol, {
			runManualFlow,
			runningFlows,
			isActiveFlow,
		});
	}

	function updateFieldValues(event: Record<string, any>) {
		confirmValues.value = event;
	}

	async function runManualFlow(flowId: string) {
		currentFlowId.value = flowId;

		if (!currentFlowId.value || !currentFlow.value || !currentFlowConfirmations.value) return;

		const {
			isUnsavedChangesConfirmationRequired,
			isUnsavedChangesConfirmed,
			isCustomDialogConfirmationRequired,
			isCustomDialogConfirmed,
		} = currentFlowConfirmations.value;

		if (
			(isUnsavedChangesConfirmationRequired && !isUnsavedChangesConfirmed) ||
			(isCustomDialogConfirmationRequired && !isCustomDialogConfirmed)
		) {
			return;
		}

		if (!primaryKeyField.value) return;

		runningFlows.value = [...runningFlows.value, flowId];

		try {
			// Backoffice: api.post → apiFetch (contracts/api-calls.md #48), not sdk.request: a flow answers any JSON (its
			// last value: a string, a number, null), and the SDK throws reading one (`'errors' in "…"`) on a 200.
			const trigger = async (body: Record<string, unknown>) => {
				const response = await apiFetch(`/flows/trigger/${flowId}`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body),
				});

				if (!response.ok) {
					throw Object.assign(
						new Error(`Flow trigger failed with status ${response.status}`),
						await response.json().catch(() => ({})),
					);
				}
			};

			if (
				location === 'collection' &&
				currentFlow.value.options?.['requireSelection'] === false &&
				selection.value.length === 0
			) {
				await trigger({ ...(confirmValues.value ?? {}), collection: collection.value });
			} else {
				const pk = unref(primaryKey);
				const keys = pk ? [pk] : selection.value || [];

				await trigger({ ...confirmValues.value, collection: collection.value, keys });
			}

			selection.value = [];
			onRefreshCallback();

			notify({ title: t('trigger_flow_success', { flow: currentFlow.value.name }) });

			await notificationStore.refreshUnreadCount();
		} catch (error) {
			showUnexpectedError(error);
		} finally {
			resetConfirm();
			runningFlows.value = runningFlows.value.filter((runningFlow) => runningFlow !== flowId);
		}
	}

	return {
		flowDialogsContext,
		manualFlows,
		provideRunManualFlow,
		runManualFlow,
		runningFlows,
		isActiveFlow,
	};
}

/**
 * In order to invoke useInjectRunManualFlow within a component, a parent component must first invoke `provideRunManualFlow()`.
 *
 * This parent component must also render the <flow-dialogs> component or the confirmation dialogs will not be reachable.
 *
 * Backoffice: with `fallback` and no provider, the component gets its own useFlows (location `item`) and must render
 * FlowDialogs with the returned `flowDialogsContext` (null when a parent provided the flows).
 */
export function useInjectRunManualFlow(fallback?: Omit<UseFlowsOptions, 'location'>) {
	const injected = inject<RunManualFlowContext | null>(runManualFlowSymbol, null);

	if (injected) return { ...injected, flowDialogsContext: null };

	if (fallback) {
		const { runManualFlow, runningFlows, isActiveFlow, flowDialogsContext } = useFlows({
			...fallback,
			location: 'item',
		});

		return { runManualFlow, runningFlows, isActiveFlow, flowDialogsContext };
	}

	return {
		runManualFlow: (_flowId: string) => {},
		runningFlows: ref<string[]>([]),
		isActiveFlow: (_flowId: string): boolean | undefined => false,
		flowDialogsContext: null,
	};
}
