// Ported from directus/packages/system-data/src/collections/index.test.ts
import { describe, expect, test } from 'vitest';
import { isSystemCollection, systemCollectionNames, systemCollectionRows } from './index.js';

describe('systemCollectionRows', () => {
	test('should be an array', () => {
		expect(Array.isArray(systemCollectionRows)).toBe(true);
	});

	test('should not be empty', () => {
		expect(systemCollectionRows.length).toBeGreaterThan(0);
	});

	test('should have system property set to true for all rows', () => {
		systemCollectionRows.forEach((row) => {
			expect(row.system).toBe(true);
		});
	});

	test('should have collection property for all rows', () => {
		systemCollectionRows.forEach((row) => {
			expect(row.collection).toBeDefined();
			expect(typeof row.collection).toBe('string');
		});
	});

	test('should allow data rows to override defaults', () => {
		// Find directus_settings which should have singleton: true (override from defaults)
		const settingsCollection = systemCollectionRows.find((row) => row.collection === 'directus_settings');

		if (settingsCollection) {
			expect(settingsCollection.singleton).toBe(true);
		}
	});

	// Backoffice (spec 022, D-181): backoffice_migrations is a system collection too.
	test('should have all collections start with directus_ or backoffice_', () => {
		systemCollectionRows.forEach((row) => {
			expect(row.collection?.startsWith('directus_') || row.collection?.startsWith('backoffice_')).toBe(true);
		});
	});

	test('backoffice_migrations is a hidden system collection (spec 022, D-181)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_migrations')).toMatchObject({
			collection: 'backoffice_migrations',
			hidden: true,
			system: true,
			note: null,
		});
	});

	test('backoffice_permissions is a hidden system collection (spec 025, D-189.5)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_permissions')).toMatchObject({
			collection: 'backoffice_permissions',
			hidden: true,
			system: true,
			note: null,
		});
		expect(isSystemCollection('backoffice_permissions')).toBe(true);
	});

	test('backoffice_passkeys is a hidden system collection (spec 029, D-207.1)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_passkeys')).toMatchObject({
			collection: 'backoffice_passkeys',
			hidden: true,
			system: true,
			note: null,
		});
		expect(isSystemCollection('backoffice_passkeys')).toBe(true);
	});

	test('backoffice_indexes is a hidden system collection (spec 030, D-210.2)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_indexes')).toMatchObject({
			collection: 'backoffice_indexes',
			hidden: true,
			system: true,
			note: null,
		});
		expect(isSystemCollection('backoffice_indexes')).toBe(true);
	});

	test('backoffice_tokens is a hidden system collection (spec 037, D-221.3)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_tokens')).toMatchObject({
			collection: 'backoffice_tokens',
			hidden: true,
			system: true,
			note: null,
		});
		expect(isSystemCollection('backoffice_tokens')).toBe(true);
	});

	test('backoffice_endpoints is a hidden system collection (spec 042, D-237.2)', () => {
		expect(systemCollectionRows.find((row) => row.collection === 'backoffice_endpoints')).toMatchObject({
			collection: 'backoffice_endpoints',
			hidden: true,
			system: true,
			note: null,
		});
		expect(isSystemCollection('backoffice_endpoints')).toBe(true);
	});

	test('should have unique collection names', () => {
		const collectionNames = systemCollectionRows.map((row) => row.collection);
		const uniqueNames = new Set(collectionNames);
		expect(collectionNames.length).toBe(uniqueNames.size);
	});
});

describe('systemCollectionNames', () => {
	test('should be an array of strings', () => {
		expect(Array.isArray(systemCollectionNames)).toBe(true);

		systemCollectionNames.forEach((name) => {
			expect(typeof name).toBe('string');
		});
	});

	test('should not be empty', () => {
		expect(systemCollectionNames.length).toBeGreaterThan(0);
	});

	test('should match the number of rows in systemCollectionRows', () => {
		expect(systemCollectionNames.length).toBe(systemCollectionRows.length);
	});
});

describe('isSystemCollection', () => {
	test('should return true for valid system collections', () => {
		expect(isSystemCollection('directus_users')).toBe(true);
		expect(isSystemCollection('directus_files')).toBe(true);
		expect(isSystemCollection('directus_collections')).toBe(true);
		expect(isSystemCollection('directus_fields')).toBe(true);
		expect(isSystemCollection('directus_activity')).toBe(true);
	});

	test('should return false for non-directus collections', () => {
		expect(isSystemCollection('users')).toBe(false);
		expect(isSystemCollection('articles')).toBe(false);
		expect(isSystemCollection('custom_table')).toBe(false);
		expect(isSystemCollection('my_collection')).toBe(false);
	});

	test('should return false for collections that start with directus_ but are not system collections', () => {
		expect(isSystemCollection('directus_custom')).toBe(false);
		expect(isSystemCollection('directus_my_table')).toBe(false);
		expect(isSystemCollection('directus_nonexistent_xyz_collection')).toBe(false);
	});

	test('should return false for empty strings', () => {
		expect(isSystemCollection('')).toBe(false);
	});

	test('should be case-sensitive', () => {
		expect(isSystemCollection('DIRECTUS_USERS')).toBe(false);
		expect(isSystemCollection('Directus_Users')).toBe(false);
		expect(isSystemCollection('DirectUs_users')).toBe(false);
	});

	test('should return false for collection names that almost start with directus_', () => {
		expect(isSystemCollection('directus')).toBe(false);
		expect(isSystemCollection('directu_users')).toBe(false);
		expect(isSystemCollection('xdirectus_users')).toBe(false);
		expect(isSystemCollection(' directus_users')).toBe(false);
		expect(isSystemCollection('directus_users ')).toBe(false);
	});

	test('should early return false when collection does not start with directus_', () => {
		// Test that the function correctly implements the early return optimization
		// by checking that non-directus_ collections always return false
		expect(isSystemCollection('my_collection')).toBe(false);
		expect(isSystemCollection('test')).toBe(false);
		expect(isSystemCollection('a')).toBe(false);
	});

	test('Backoffice system collections (spec 022, D-181): listed backoffice_ names only', () => {
		expect(isSystemCollection('backoffice_migrations')).toBe(true);
		expect(isSystemCollection('backoffice_x')).toBe(false);
		expect(isSystemCollection('backoffice_')).toBe(false);
		expect(isSystemCollection('Backoffice_migrations')).toBe(false);
	});

	test('should return false for strings with directus_ in the middle', () => {
		expect(isSystemCollection('my_directus_collection')).toBe(false);
		expect(isSystemCollection('prefix_directus_users')).toBe(false);
	});

	test('should handle special characters', () => {
		expect(isSystemCollection('directus_')).toBe(false);
		expect(isSystemCollection('directus_\n')).toBe(false);
		expect(isSystemCollection('directus_\t')).toBe(false);
	});
});
