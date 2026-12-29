// Backoffice (D-260 of spec 010, D-261 of spec 008): DR 11 checks the item of a share or a comment when the row is made,
// not when an update points the row at another item.
import { InvalidPayloadError } from '@backoffice/errors';
import type { Accountability, Item, MutationOptions, PermissionsAction, PrimaryKey } from '@backoffice/types';
import type { Knex } from 'knex';
import { groupBy, isEmpty, keyBy, pick, uniq } from 'lodash-es';
import { validateKeys } from '../../utils/validate-keys.js';
import { validateAccess } from '../modules/validate-access/validate-access.js';
import type { Context } from '../types.js';

export interface PrepareTargetCheckOptions {
	accountability: Accountability | null;
	action: PermissionsAction;
	table: 'directus_shares' | 'directus_comments';
	keys: PrimaryKey[];
	data: Partial<Item>;
}

const FIELDS = ['collection', 'item', 'user_created'];

/**
 * The checks of an update of `keys`: no row gets another author, and the caller has `action` on every item a row is
 * moved to. A value that is sent back unchanged is fine (the DR app always sends the item of a share). They run before
 * the write, and again on the written rows: two updates at once could each move half of the target.
 */
export async function prepareTargetCheck(
	{ accountability, action, table, keys, data }: PrepareTargetCheckOptions,
	context: Context,
): Promise<Pick<MutationOptions, 'preMutationError' | 'onUpdated'>> {
	const values = pick(data, FIELDS);
	if (isEmpty(values)) return {};

	// A key of the wrong type would be a database error (500), here and below
	validateKeys(context.schema, table, 'id', keys);

	const read = (knex: Knex): Promise<Item[]> =>
		knex
			.select('id', ...FIELDS)
			.from(table)
			.whereIn('id', keys);

	const before = await read(context.knex);
	const stored = keyBy(before, 'id');

	const check = async (rows: Item[], knex: Knex) => {
		const changed = (row: Item, ...fields: string[]) =>
			fields.some((field) => String(row[field]) !== String(stored[row['id']]?.[field]));

		if (rows.some((row) => changed(row, 'user_created'))) {
			throw new InvalidPayloadError({ reason: `"user_created" can't be changed` });
		}

		if (!accountability || accountability.admin) return;

		const moved = groupBy(
			rows.filter((row) => changed(row, 'collection', 'item')),
			'collection',
		);

		for (const [collection, items] of Object.entries(moved)) {
			const primaryKeys = uniq(items.map(({ item }) => item));
			validateKeys(context.schema, collection, context.schema.collections[collection]?.primary ?? '', primaryKeys);
			await validateAccess({ accountability, action, collection, primaryKeys }, { ...context, knex });
		}
	};

	const onUpdated = async (knex: Knex) => check(await read(knex), knex);

	try {
		await check(
			before.map((row) => ({ ...row, ...values })),
			context.knex,
		);
	} catch (preMutationError: any) {
		// Defer the error to be thrown until after permission checks
		return { preMutationError, onUpdated };
	}

	return { onUpdated };
}
