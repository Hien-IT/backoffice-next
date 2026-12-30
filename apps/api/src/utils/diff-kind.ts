import { InvalidPayloadError } from '@backoffice/errors';
import { DiffKind, type SnapshotDiff } from '@backoffice/types';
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

/** The columns the Backoffice migrations add to the tables of DR. parity schema.test.ts fails when one is missing. */
const BACKOFFICE_COLUMNS: Record<string, string[]> = {
	directus_collections: ['bo_show_search', 'bo_show_import', 'bo_show_export'],
	directus_policies: ['bo_password_policy'],
	directus_sessions: ['bo_passkey', 'bo_date_created', 'bo_last_used'],
	directus_settings: ['bo_password_policy', 'bo_default_save_action'],
	directus_users: ['bo_password_change_required', 'bo_locked_until'],
};

/**
 * Backoffice (D-267): a snapshot file that is older than a Backoffice migration does not know its column. Dropping the
 * column would break the login and more, and the migration would not add it again.
 */
export function dropsBackofficeColumn({ collection, field, diff }: SnapshotDiff['fields'][number]): boolean {
	return diffKind(diff) === DiffKind.DELETE && BACKOFFICE_COLUMNS[collection]?.includes(field) === true;
}

/**
 * Backoffice (D-267): a property the file does not have, as `bo_show_search` in an older one, is no change of the
 * collection. An update leaves out what is not there, so the same difference would come back for ever.
 */
export function withoutAbsentMeta(diff: Diff<any>[] | undefined): Diff<any>[] | undefined {
	const rest = diff?.filter(
		({ kind, path }) => !(kind === DiffKind.DELETE && path?.length === 2 && path[0] === 'meta'),
	);

	return rest?.length ? rest : undefined;
}

/** Backoffice (D-267): what a table is on the other side when it is a collection without a `schema` there, or the reverse. */
export function changesTo(diff: Diff<any>[] | undefined): 'folder' | 'table' | undefined {
	for (const change of diff ?? []) {
		const { path, lhs, rhs } = change as { path?: unknown[]; lhs?: unknown; rhs?: unknown };
		if (path?.length === 1 && path[0] === 'schema' && !lhs !== !rhs) return rhs ? 'table' : 'folder';
	}

	return undefined;
}

/**
 * Backoffice (D-267): no edit makes a folder out of a table. DR 11 drops the table with its items, and the next apply
 * makes the folder; the other way round it answers 400 too.
 */
export function assertNoTableToFolder({ collections }: SnapshotDiff): void {
	const converted = collections.find(({ diff }) => changesTo(diff));
	if (!converted) return;

	throw new InvalidPayloadError({
		reason: `Collection "${converted.collection}" is a table on one side and a folder on the other. Delete it first`,
	});
}
