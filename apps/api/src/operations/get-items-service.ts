// Backoffice (D-264 of spec 009, DR 12 PR 28526): the service of the operations that write items.
import type { AbstractServiceOptions } from '@backoffice/types';
import { ItemsService } from '../services/items.service.js';
import { getService } from '../utils/get-service.js';

/**
 * A system collection goes through its own service. CommentsService refuses a caller without a user, so a flow without
 * one (a schedule, `$full`) writes and deletes comments as DR 11 does.
 */
export function getItemsService(collection: string, options: AbstractServiceOptions): ItemsService {
	return collection === 'directus_comments' && !options.accountability?.user
		? new ItemsService(collection, options)
		: getService(collection, options, { allowGenericSystemCollections: true });
}
