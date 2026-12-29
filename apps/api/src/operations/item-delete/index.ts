// Ported from DR: api/src/operations/item-delete/index.ts
import { defineOperationApi } from '../define-operation-api.js';
import type { Accountability, PrimaryKey } from '@backoffice/types';
import { optionToObject, toArray } from '@backoffice/utils';
import { isEmpty } from 'lodash-es';
import { getAccountabilityForRole } from '../../utils/get-accountability-for-role.js';
import { sanitizeQuery } from '../../utils/sanitize-query.js';
import { getItemsService } from '../get-items-service.js';

type Options = {
	collection: string;
	key?: PrimaryKey | PrimaryKey[] | null;
	query?: Record<string, any> | string | null;
	emitEvents: boolean;
	permissions: string; // $public, $trigger, $full, or UUID of a role
};

export default defineOperationApi<Options>({
	id: 'item-delete',

	handler: async ({ collection, key, query, emitEvents, permissions }, { accountability, database, getSchema }) => {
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

		const queryObject = query ? optionToObject(query) : {};
		const hasKey = Array.isArray(key) ? key.length > 0 : key === 0 || !!key;

		let result: PrimaryKey | PrimaryKey[] | null;

		if (!hasKey) {
			// Backoffice (D-263, DR 12 PR 27759): DR 11 deletes every item when neither a key nor a query names one. A
			// singleton has one item, and no key to give.
			if (isEmpty(queryObject) && !schema.collections[collection]?.singleton) return null;

			const sanitizedQueryObject = await sanitizeQuery(queryObject, schema, customAccountability);
			result = await itemsService.deleteByQuery(sanitizedQueryObject, { emitEvents: !!emitEvents });
		} else {
			const keys = toArray(key!);

			if (keys.length === 1) {
				result = await itemsService.deleteOne(keys[0]!, { emitEvents: !!emitEvents });
			} else {
				result = await itemsService.deleteMany(keys, { emitEvents: !!emitEvents });
			}
		}

		return result;
	},
});
