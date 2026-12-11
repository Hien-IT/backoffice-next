import { describe, expect, test } from 'vitest';
import type { BoDisplayItem } from '../../../../interfaces/_system/system-permissions/use-bo-permissions.ts';
import { getSystemPermissionChanges, groupByCollection } from './public-policy.ts';

const bo = (row: Partial<BoDisplayItem>) => ({ policy: null, permissions: null, ...row }) as BoDisplayItem;

describe('getSystemPermissionChanges (D-230)', () => {
	test('nothing without alterations', () => {
		expect(getSystemPermissionChanges(undefined)).toEqual([]);
		expect(getSystemPermissionChanges([1, 2])).toEqual([]);
	});

	test('created and updated permissions on system collections; deletions and user collections left out', () => {
		expect(
			getSystemPermissionChanges({
				create: [
					{ collection: 'directus_files', action: 'read', permissions: null },
					{ collection: 'articles', action: 'read', permissions: null },
				],
				update: [{ id: 1, collection: 'directus_users', action: 'update', permissions: null }],
				delete: [2],
			}),
		).toEqual([
			{ collection: 'directus_files', action: 'read', unfilteredRead: true },
			{ collection: 'directus_users', action: 'update', unfilteredRead: false },
		]);
	});

	test('a read with a filter is not unfiltered', () => {
		const [change] = getSystemPermissionChanges({
			create: [{ collection: 'directus_files', action: 'read', permissions: { folder: { _eq: 'public' } } }],
		});

		expect(change?.unfilteredRead).toBe(false);
	});

	test('staged import/export rows count when created or updated, not when only fetched', () => {
		expect(
			getSystemPermissionChanges(undefined, [
				bo({ id: 1, collection: 'directus_users', action: 'export' }),
				bo({ id: 2, collection: 'directus_files', action: 'export', $type: 'updated' }),
				bo({ collection: 'articles', action: 'export', $type: 'created' }),
				bo({ collection: 'backoffice_indexes', action: 'export', $type: 'created' }),
			]),
		).toEqual([
			{ collection: 'directus_files', action: 'export', unfilteredRead: false },
			{ collection: 'backoffice_indexes', action: 'export', unfilteredRead: false },
		]);
	});
});

test('groupByCollection keeps one row per collection, actions once each', () => {
	expect(
		groupByCollection([
			{ collection: 'directus_files', action: 'read', unfilteredRead: true },
			{ collection: 'directus_users', action: 'update', unfilteredRead: false },
			{ collection: 'directus_files', action: 'export', unfilteredRead: false },
			{ collection: 'directus_files', action: 'read', unfilteredRead: true },
		]),
	).toEqual([
		{ collection: 'directus_files', actions: ['read', 'export'] },
		{ collection: 'directus_users', actions: ['update'] },
	]);
});
