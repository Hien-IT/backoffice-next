// Backoffice (spec 032, D-214.3): the data model of a partial export. One function narrows the snapshot on the export
// side and on the target side, so both compare the same collections (FR-047, FR-049).

type Rows = { collection: string }[];
type Parts = { collections: Rows; fields: Rows; relations: Rows };

/** The collection rows, fields and relations whose `collection` is in the scope; the other keys as they are. */
export function narrowSnapshot<T extends Parts>(snapshot: T, scope: Iterable<string>): T {
	const names = new Set(scope);
	const inScope = (row: { collection: string }) => names.has(row.collection);

	return {
		...snapshot,
		collections: snapshot.collections.filter(inScope),
		fields: snapshot.fields.filter(inScope),
		relations: snapshot.relations.filter(inScope),
	};
}

/** Names of the scope with no row at all: a typo at export, or a file that would offer the whole collection for deletion. */
export function namesWithoutRows(snapshot: Parts, scope: readonly string[]): string[] {
	const used = new Set(
		[...snapshot.collections, ...snapshot.fields, ...snapshot.relations].map((row) => row.collection),
	);
	return scope.filter((name) => !used.has(name));
}

/** FR-054: every row belongs to the scope and every name of the scope has a row. */
export function fitsScope(snapshot: Parts, scope: readonly string[]): boolean {
	const narrowed = narrowSnapshot(snapshot, scope);

	return (
		namesWithoutRows(snapshot, scope).length === 0 &&
		(['collections', 'fields', 'relations'] as const).every((part) => narrowed[part].length === snapshot[part].length)
	);
}
