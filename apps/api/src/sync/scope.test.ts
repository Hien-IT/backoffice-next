// Backoffice (spec 032, D-214.3, contracts/tests.md §7): a data model narrowed to the collections of a partial export.
import { expect, test } from 'vitest';
import { namesWithoutRows, narrowSnapshot } from './scope.js';

const snapshot = {
	version: 1,
	directus: '11.17.4',
	vendor: 'postgres',
	collections: [{ collection: 'folder' }, { collection: 'orders' }, { collection: 'invoices' }],
	fields: [
		{ collection: 'orders', field: 'id' },
		{ collection: 'orders', field: 'customer' },
		{ collection: 'invoices', field: 'order' },
		// A field an admin added to a system collection: the snapshot has no collection row for it.
		{ collection: 'directus_users', field: 'nickname' },
	],
	relations: [
		{ collection: 'orders', field: 'customer', related_collection: 'directus_users' },
		{ collection: 'invoices', field: 'order', related_collection: 'orders' },
	],
};

test('FR-047: the collection row, its fields and the relations it holds; nothing of another collection', () => {
	const copy = structuredClone(snapshot);
	const narrowed = narrowSnapshot(snapshot, ['orders', 'directus_users', 'folder']);

	expect(narrowed).toEqual({
		version: 1,
		directus: '11.17.4',
		vendor: 'postgres',
		collections: [{ collection: 'folder' }, { collection: 'orders' }],
		fields: [
			{ collection: 'orders', field: 'id' },
			{ collection: 'orders', field: 'customer' },
			{ collection: 'directus_users', field: 'nickname' },
		],
		// The relation invoices.order points at orders but belongs to invoices.
		relations: [{ collection: 'orders', field: 'customer', related_collection: 'directus_users' }],
	});
	expect(snapshot).toEqual(copy);
});

test('namesWithoutRows: a name with no collection, field or relation row', () => {
	expect(namesWithoutRows(snapshot, ['orders', 'folder', 'directus_users'])).toEqual([]);
	expect(namesWithoutRows(snapshot, ['orders', 'nope', 'directus_files'])).toEqual(['nope', 'directus_files']);
});
