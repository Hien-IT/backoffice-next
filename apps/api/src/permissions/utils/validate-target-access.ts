// Backoffice (D-260 of spec 010, D-261 of spec 008): DR 11 checks the item of a share or a comment when the row is made,
// not when an update points the row at another item.
import { InvalidPayloadError } from '@backoffice/errors';
import type { Accountability, Item, PermissionsAction, PrimaryKey } from '@backoffice/types';
import { groupBy, uniq } from 'lodash-es';
import { validateKeys } from '../../utils/validate-keys.js';
import { validateAccess } from '../modules/validate-access/validate-access.js';
import type { Context } from '../types.js';

export interface ValidateTargetAccessOptions {
	accountability: Accountability | null;
	action: PermissionsAction;
	table: 'directus_shares' | 'directus_comments';
	keys: PrimaryKey[];
	data: Partial<Item>;
}

/** An update of `keys` may not change the author, and needs `action` on every item the rows point at after it. */
export async function validateTargetAccess(options: ValidateTargetAccessOptions, context: Context): Promise<void> {
	const { accountability, action, table, keys, data } = options;

	if ('user_created' in data) throw new InvalidPayloadError({ reason: `"user_created" can't be changed` });
	if (!accountability || accountability.admin || !('collection' in data || 'item' in data)) return;

	const rows: Partial<Item>[] =
		'collection' in data && 'item' in data
			? [data]
			: await context.knex.select('collection', 'item').from(table).whereIn('id', keys);

	const targets = groupBy(
		rows.map((row) => ({ ...row, ...data })),
		'collection',
	);

	for (const [collection, items] of Object.entries(targets)) {
		const primaryKeys = uniq(items.map(({ item }) => item));
		// A key of the wrong type would be a database error (500)
		validateKeys(context.schema, collection, context.schema.collections[collection]?.primary ?? '', primaryKeys);
		await validateAccess({ accountability, action, collection, primaryKeys }, context);
	}
}
