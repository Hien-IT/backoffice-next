// Spec 041 (D-234, FR-024..FR-027, research R6, M1, D2): which indexes a type change deletes for good. Measured in wave 1
// (branch 1 on the three vendors): the database keeps every index through the ALTER, except an index the target type
// cannot hold, which makes the database refuse the ALTER (Postgres `json`; MySQL `text`, `json`); dropping it in the same
// PATCH is not enough, so it goes by its own request first. A trigram index is of no use on a type that is not a string
// and goes too (D2). Nothing is created again after a successful change; only after a failed one.
import type { Field, Type } from '@directus/types';
import { getSimpleHash } from '@directus/utils';
import type { CollectionIndex } from '../../../../../../composables/use-collection-indexes.ts';
import type { DeepPartial } from '../store/types.ts';
import { isTypeChangeVendor, type TypeChangeVendor } from './pairs.ts';

/** Target types on which the database refuses the ALTER of a column that has an index (M1). */
export const UNINDEXABLE: Record<TypeChangeVendor, Type[]> = {
	postgres: ['json'],
	mysql: ['text', 'json'],
	sqlite: [],
};

export interface IndexPlan {
	/** Indexes of spec 030 (Indexes card) deleted before the PATCH. */
	indexes: CollectionIndex[];
	/** The unique and the plain index of the field itself (`is_unique`, `is_indexed`), dropped by a PATCH of its own. */
	unique: boolean;
	indexed: boolean;
	/** The names the confirm dialog lists, in the order of the requests. */
	names: string[];
}

/** The name /fields gives the unique and the index of a field (the rule of apps/api/src/utils/get-default-index-name.ts). */
export function defaultIndexName(type: 'unique' | 'index', collection: string, field: string): string {
	const indexName = `${collection.replace(/\.|-/g, '_')}_${field}_${type}`.toLowerCase();
	if (indexName.length <= 60) return indexName;
	const suffix = `__${getSimpleHash(indexName)}_${type}`;
	return `${indexName.substring(0, 60 - suffix.length)}${suffix}`;
}

export function indexPlan(
	vendor: string | null,
	collection: string,
	original: DeepPartial<Field>,
	to: Type,
	collectionIndexes: CollectionIndex[],
): IndexPlan {
	const field = original.field ?? '';
	const none: IndexPlan = { indexes: [], unique: false, indexed: false, names: [] };
	if (!isTypeChangeVendor(vendor) || to === original.type) return none;

	const unindexable = UNINDEXABLE[vendor].includes(to);
	const textTarget = to === 'string' || to === 'text';

	const indexes = collectionIndexes.filter(
		(row) => row.fields.includes(field) && (row.type === 'trigram' ? !textTarget : unindexable),
	);

	// The schema flags also read an index of spec 030 (a one-column one; MySQL: a plain one that starts with the column,
	// T066): those are deleted above and are not the field's own.
	// shortcut: on MySQL a field with both its own index and a composite one that starts with it keeps its own one, so
	// the database refuses the change (shown in the drawer, the deleted indexes are created again). Upgrade when the API
	// answers the index names of a column: the flag alone cannot tell the two apart.
	const explainsIndexed = (row: CollectionIndex) =>
		row.type === 'btree' && !row.unique && row.fields[0] === field && (vendor === 'mysql' || row.fields.length === 1);
	const explainsUnique = (row: CollectionIndex) => row.type === 'btree' && row.unique && row.fields.length === 1;

	const unique =
		unindexable && !!original.schema?.is_unique && !original.schema?.is_primary_key && !indexes.some(explainsUnique);
	const indexed = unindexable && !!original.schema?.is_indexed && !indexes.some(explainsIndexed);

	return {
		indexes,
		unique,
		indexed,
		names: [
			...indexes.map((row) => row.name),
			...(unique ? [defaultIndexName('unique', collection, field)] : []),
			...(indexed ? [defaultIndexName('index', collection, field)] : []),
		],
	};
}
