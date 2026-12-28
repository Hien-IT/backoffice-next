import { DiffKind } from '@backoffice/types';
import type { Diff } from 'deep-diff';

/**
 * Backoffice (D-267, DR 12 PR 27880): what a snapshot diff does to the collection, field or relation as a whole. An `N`
 * or `D` with a path adds or removes one property of something both sides have. DR 11 reads the bare kind, so a
 * snapshot file without a column directus_collections has here (`bo_show_search`), or a translation that lost its
 * `singular`, dropped the collection with its items.
 */
export function diffKind(diff: Diff<any>[] | undefined): Diff<any>['kind'] | undefined {
	const first = diff?.[0];

	return first?.path?.length && first.kind !== DiffKind.ARRAY ? DiffKind.EDIT : first?.kind;
}
