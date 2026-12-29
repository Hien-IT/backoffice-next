// Backoffice (D-264 of spec 009, DR 12 PR 28526): the service of the operations that write items.
import type { AbstractServiceOptions } from '@backoffice/types';
import type { Knex } from 'knex';
import { clearCache as clearPermissionsCache } from '../permissions/cache.js';
import { ItemsService } from '../services/items.service.js';
import { afterEnd } from '../utils/after-commit.js';
import { getService } from '../utils/get-service.js';

/** Their services refuse what a whole row holds: the `delta` of a content version, a translation key with its language. */
export const PLAIN_COLLECTIONS = ['directus_versions', 'directus_translations'];

const PERMISSION_COLLECTIONS = [
	'directus_access',
	'directus_permissions',
	'directus_policies',
	'directus_roles',
	'directus_users',
];

/**
 * A system collection goes through its own service. CommentsService refuses a caller without a user, so a flow without
 * one (a schedule, `$full`) writes and deletes comments as DR 11 does.
 */
export function getItemsService(collection: string, options: AbstractServiceOptions): ItemsService {
	// These services clear the permissions cache at once, and a read in the transaction of a blocking flow fills it again
	// with rows that may still be taken back
	if (options.knex?.isTransaction && PERMISSION_COLLECTIONS.includes(collection)) {
		afterEnd(options.knex as Knex.Transaction, () => clearPermissionsCache());
	}

	const plain =
		PLAIN_COLLECTIONS.includes(collection) || (collection === 'directus_comments' && !options.accountability?.user);

	return plain
		? new ItemsService(collection, options)
		: getService(collection, options, { allowGenericSystemCollections: true });
}
