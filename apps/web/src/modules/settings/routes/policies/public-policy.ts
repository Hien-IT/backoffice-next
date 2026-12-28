// Backoffice (spec 016 D-230, DR 12 PR 28310, 28311, 28348): the page of a policy of the Public role warns that its
// permissions reach unauthenticated users and asks before saving new or changed permissions on system collections;
// the Public role page asks too, for the policies created or edited in it.
import type { Permission } from '@directus/types';
import { isEmpty } from 'lodash-es';
import { ref, watch, type Ref } from 'vue';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import type { BoDisplayItem } from '../../../../interfaces/_system/system-permissions/use-bo-permissions.ts';
import { isSystemCollection } from '../../../../utils/get-item-route.ts';

/**
 * DR 12 PR 28348: every policy attached to the Public role (an access row with no role and no user) reaches
 * unauthenticated users, not only the default Public policy. null while not known (loading, or the request failed).
 */
export function useIsPublicPolicy(policy: Ref<string>) {
	const isPublic = ref<boolean | null>(null);

	watch(
		policy,
		async (id) => {
			isPublic.value = null;

			const rows = await sdk
				.request<{ id: string }[]>(
					requestEndpoint('/access', {
						params: {
							filter: { _and: [{ policy: { _eq: id } }, { role: { _null: true } }, { user: { _null: true } }] },
							fields: ['id'],
							limit: 1,
						},
					}),
				)
				.catch(() => null);

			if (policy.value === id && rows) isPublic.value = rows.length > 0;
		},
		{ immediate: true },
	);

	return isPublic;
}

export type SystemPermissionChange = { collection: string; action: string; unfilteredRead: boolean };

type Alterations = { create?: Partial<Permission>[]; update?: Partial<Permission>[] };

/**
 * The created or updated permissions on system collections: the `permissions` edits of the policy form (DR
 * alterations) and, at Backoffice, the staged import/export rows. Deletions only take access away.
 */
export function getSystemPermissionChanges(
	permissions: unknown,
	staged: BoDisplayItem[] = [],
): SystemPermissionChange[] {
	const alterations = permissions && !Array.isArray(permissions) ? (permissions as Alterations) : {};

	return [
		...(alterations.create ?? []),
		...(alterations.update ?? []),
		...staged.filter((row) => row.$type !== undefined),
	]
		.filter((row) => !!row.collection && !!row.action && isSystemCollection(row.collection))
		.map(({ collection, action, permissions: filter }) => ({
			collection: collection!,
			action: action!,
			unfilteredRead: action === 'read' && isEmpty(filter),
		}));
}

/** One row per collection with its actions, in the order they were changed. */
export function groupByCollection(changes: SystemPermissionChange[]) {
	const groups = new Map<string, string[]>();

	for (const { collection, action } of changes) {
		const actions = groups.get(collection) ?? [];
		if (!actions.includes(action)) actions.push(action);
		groups.set(collection, actions);
	}

	return [...groups].map(([collection, actions]) => ({ collection, actions }));
}
