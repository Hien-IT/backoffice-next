// Backoffice (spec 016 D-230, DR 12 PR 28310, 28311): the Public policy page warns that its permissions reach
// unauthenticated users and asks before saving new or changed permissions on system collections.
import type { Permission } from '@directus/types';
import { isEmpty } from 'lodash-es';
import type { BoDisplayItem } from '../../../../interfaces/_system/system-permissions/use-bo-permissions.ts';
import { isSystemCollection } from '../../../../utils/get-item-route.ts';

export const PUBLIC_POLICY_ID = 'abf8a154-5b1c-4a46-ac9c-7300570f4f17';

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
