// Backoffice (spec 045, D-251): from DR 12 PR 28206 (app/src/modules/flows/use-duplicate.ts), the copied fields and the
// inactive status. Different here (research R1, R2): the flow is read again when the user confirms, and flow, operations
// and links are one POST /flows, so the API writes all or nothing and there is no half copy to clean up.
import type { FlowRaw } from '@directus/types';
import { pick } from 'lodash-es';
import { type Ref, ref } from 'vue';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import { showUnexpectedError } from '../../../../composables/use-notices.ts';

const FLOW_FIELDS = ['icon', 'color', 'description', 'accountability', 'trigger', 'options'];
const OPERATION_FIELDS = ['name', 'key', 'type', 'position_x', 'position_y', 'options'];

type Operation = FlowRaw['operations'][number];

/** A UUID v4 as system collections have; `crypto.randomUUID` is missing on an HTTP page that is not localhost. */
const uuid = () =>
	'10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (digit) =>
		(Number(digit) ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (Number(digit) / 4)))).toString(16),
	);

/** The body of `POST /flows` for a copy of `flow`, which holds all its operations (contracts/duplicate.md §2). */
export function duplicateBody(flow: FlowRaw, name: string): Record<string, unknown> {
	const operations = new Map((flow.operations ?? []).map((operation) => [operation.id, operation]));
	const ids = new Map([...operations.keys()].map((id) => [id, uuid()]));
	const create: Record<string, unknown>[] = [];
	const seen = new Set<string>();

	// The children first: the API saves the list in order and refuses a link to an operation that does not exist yet.
	for (const operation of operations.values()) add(operation);

	return {
		name,
		// A copy of an active flow would start to run at once
		status: 'inactive',
		...pick(flow, FLOW_FIELDS),
		operation: ids.get(flow.operation ?? '') ?? null,
		operations: { create, update: [], delete: [] },
	};

	function add(operation: Operation) {
		if (seen.has(operation.id)) return;
		seen.add(operation.id);

		const links = { resolve: link(operation.resolve), reject: link(operation.reject) };
		create.push({ id: ids.get(operation.id), ...pick(operation, OPERATION_FIELDS), ...links });
	}

	function link(id: string | null | undefined): string | null {
		if (!id) return null;

		const target = operations.get(id);
		// Better no copy than one with a link that leads nowhere.
		if (!target) throw new Error(`Operation "${id}" is missing in the flow that was read`);

		add(target);
		return ids.get(id)!;
	}
}

export interface UseDuplicateOptions {
	/** The flow the dialog is open for; null: closed. */
	source: Ref<{ id: string } | null>;
	name: Ref<string>;
	onSuccess: (name: string) => void | Promise<void>;
}

export function useDuplicate({ source, name, onSuccess }: UseDuplicateOptions) {
	const duplicating = ref(false);

	return { duplicating, duplicate };

	async function duplicate() {
		const asked = source.value;
		const newName = name.value.trim();

		if (!asked || !newName || duplicating.value) return;

		duplicating.value = true;

		try {
			const flow = await sdk.request<FlowRaw & { operations_count: number | string }>(
				requestEndpoint(`/flows/${asked.id}`, {
					// Both APIs give only 100 operations of a flow by default
					params: { fields: ['*', 'operations.*', 'count(operations)'], deep: { operations: { _limit: -1 } } },
				}),
			);

			// Cancel or Escape while the flow was read: nothing is written.
			if (source.value !== asked) return;

			// `QUERY_LIMIT_MAX` cuts the list also with `_limit: -1`: better no copy than a part of the flow.
			if (Number(flow.operations_count) !== flow.operations.length) {
				throw new Error(`Only ${flow.operations.length} of ${flow.operations_count} operations were read`);
			}

			await sdk.request(
				requestEndpoint('/flows', { method: 'POST', body: duplicateBody(flow, newName), params: { fields: ['id'] } }),
			);

			// Not a dialog that was opened for another copy meanwhile.
			if (source.value === asked) source.value = null;
			await onSuccess(newName);
		} catch (error) {
			showUnexpectedError(error);
		} finally {
			duplicating.value = false;
		}
	}
}
