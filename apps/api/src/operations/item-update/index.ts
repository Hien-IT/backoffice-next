// Ported from DR: api/src/operations/item-update/index.ts
import { defineOperationApi } from '../define-operation-api.js';
import type { Accountability, Item, MutationOptions, PrimaryKey } from '@backoffice/types';
import { optionToObject, toArray } from '@backoffice/utils';
import { isEmpty } from 'lodash-es';
import { getAccountabilityForRole } from '../../utils/get-accountability-for-role.js';
import { sanitizeQuery } from '../../utils/sanitize-query.js';
import { getItemsService } from '../get-items-service.js';

type Options = {
	collection: string;
	key?: PrimaryKey | PrimaryKey[] | null;
	payload?: Record<string, any> | string | null;
	query?: Record<string, any> | string | null;
	emitEvents: boolean;
	permissions: string; // $public, $trigger, $full, or UUID of a role
};

export default defineOperationApi<Options>({
	id: 'item-update',

	handler: async (
		{ collection, key, payload, query, emitEvents, permissions },
		{ accountability, database, getSchema },
	) => {
		const schema = await getSchema({ database });
		let customAccountability: Accountability | null;

		if (!permissions || permissions === '$trigger') {
			customAccountability = accountability;
		} else if (permissions === '$full') {
			customAccountability = await getAccountabilityForRole('system', { database, schema, accountability });
		} else if (permissions === '$public') {
			customAccountability = await getAccountabilityForRole(null, { database, schema, accountability });
		} else {
			customAccountability = await getAccountabilityForRole(permissions, { database, schema, accountability });
		}

		const itemsService = getItemsService(collection, {
			schema: await getSchema({ database }),
			accountability: customAccountability,
			knex: database,
		});

		const payloadObject: Partial<Item> | Partial<Item>[] | null = optionToObject(payload) ?? null;

		const queryObject = query ? optionToObject(query) : {};
		const hasKey = Array.isArray(key) ? key.length > 0 : key === 0 || !!key;

		if (!payloadObject) {
			return null;
		}

		const opts: MutationOptions = { emitEvents: !!emitEvents };
		if (collection === 'directus_users') opts.sameEmailKeepsSessions = true;

		let result: PrimaryKey | PrimaryKey[] | null;

		if (Array.isArray(payloadObject)) {
			result = await itemsService.updateBatch(payloadObject, opts);
		} else if (!hasKey) {
			// Backoffice (D-263, DR 12 PR 27759): DR 11 updates every item when neither a key nor a query names one. A
			// singleton has one item, and no key to give.
			if (isEmpty(queryObject) && !schema.collections[collection]?.singleton) return null;

			const sanitizedQueryObject = await sanitizeQuery(queryObject, schema, customAccountability);
			result = await itemsService.updateByQuery(sanitizedQueryObject, payloadObject, opts);
		} else {
			const keys = toArray(key!);

			if (keys.length === 1) {
				result = await itemsService.updateOne(keys[0]!, payloadObject, opts);
			} else {
				result = await itemsService.updateMany(keys, payloadObject, opts);
			}
		}

		return result;
	},
});
