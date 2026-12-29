// Ported from DR: api/src/utils/versioning/handle-version.ts
import { ForbiddenError } from '@backoffice/errors';
import type { Accountability, Item, MutationOptions, PrimaryKey, Query, QueryOptions } from '@backoffice/types';
import { deepMapWithSchema } from '@backoffice/utils';
import type { Knex } from 'knex';
import type { ItemsService as ItemsServiceType } from '../../services/index.js';
import { writeProvisionally } from '../after-commit.js';
import { transaction } from '../transaction.js';
import { splitRecursive } from './split-recursive.js';

export async function handleVersion(self: ItemsServiceType, key: PrimaryKey, queryWithKey: Query, opts?: QueryOptions) {
	const { VersionsService } = await import('../../services/versions.service.js');
	const { ItemsService } = await import('../../services/items.service.js');

	if (queryWithKey.versionRaw) {
		const originalData = await self.readByQuery(queryWithKey, opts);

		if (originalData.length === 0) {
			throw new ForbiddenError();
		}

		const versionsService = new VersionsService({
			schema: self.schema,
			accountability: self.accountability,
			knex: self.knex,
		});

		const version = await versionsService.getVersionSave(queryWithKey.version!, self.collection, key as string);

		return Object.assign(originalData[0]!, version?.delta);
	}

	let result: Item | undefined;

	const versionsService = new VersionsService({
		schema: self.schema,
		accountability: self.accountability,
		knex: self.knex,
	});

	const createdIDs: Record<string, PrimaryKey[]> = {};
	const version = await versionsService.getVersionSave(queryWithKey.version!, self.collection, key as string, false);

	if (!version) {
		throw new ForbiddenError();
	}

	const { delta } = version;

	const undo = new Error('The delta of a version is applied for reading only');

	const readWithDelta = async (trx: Knex.Transaction) => {
		const itemsServiceAdmin = new ItemsService<Item>(self.collection, {
			schema: self.schema,
			accountability: {
				admin: true,
			} as Accountability,
			knex: trx,
		});

		if (delta) {
			const { rawDelta, defaultOverwrites } = splitRecursive(delta);

			const deltaOptions: MutationOptions = {
				emitEvents: false,
				autoPurgeCache: false,
				skipTracking: true,
				overwriteDefaults: defaultOverwrites as any,
				onItemCreate: (collection, pk) => {
					if (collection in createdIDs === false) createdIDs[collection] = [];

					createdIDs[collection]!.push(pk);
				},
			};

			// Backoffice (D-264, spec 009): DR deletes the stored file when the delta that is only read drops a file
			await writeProvisionally(() => itemsServiceAdmin.updateOne(key, rawDelta, deltaOptions));
		}

		const itemsServiceUser = new ItemsService<Item>(self.collection, {
			schema: self.schema,
			accountability: self.accountability,
			knex: trx,
		});

		result = (await itemsServiceUser.readByQuery(queryWithKey, opts))[0];

		throw undo;
	};

	// Backoffice: nested in a transaction of the caller. DR rolls that one back, and a blocking flow that reads a version
	// loses the item it runs for.
	// shortcut: on Oracle knex commits the outer transaction after a nested one, a SAVEPOINT of our own when it matters
	await (self.knex.isTransaction ? self.knex.transaction(readWithDelta) : transaction(self.knex, readWithDelta)).catch(
		(error) => {
			if (error !== undo) throw error;
		},
	);

	if (!result) {
		throw new ForbiddenError();
	}

	return deepMapWithSchema(
		result,
		([key, value], context) => {
			if (context.relationType === 'm2o' || context.relationType === 'a2o') {
				const ids = createdIDs[context.relation!.related_collection!];
				const match = ids?.find((id) => String(id) === String(value));

				if (match) {
					return [key, null];
				}
			} else if (context.relationType === 'o2m' && Array.isArray(value)) {
				const ids = createdIDs[context.relation!.collection];
				return [
					key,
					value.map((val) => {
						const match = ids?.find((id) => String(id) === String(val));

						if (match) {
							return null;
						}

						return val;
					}),
				];
			}

			if (context.field.field === context.collection.primary) {
				const ids = createdIDs[context.collection.collection];
				const match = ids?.find((id) => String(id) === String(value));

				if (match) {
					return [key, null];
				}
			}

			return [key, value];
		},
		{ collection: self.collection, schema: self.schema },
	);
}
