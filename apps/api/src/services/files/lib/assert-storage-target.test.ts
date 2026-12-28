// Backoffice (D-258, spec 007)
import { useEnv } from '@backoffice/env';
import { beforeEach, expect, test, vi } from 'vitest';
import { assertStorageLocation, assertStoragePath, toStoragePath } from './assert-storage-target.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

const ENV = {
	STORAGE_LOCATIONS: 'local, s3',
	STORAGE_LOCAL_DRIVER: 'local',
	STORAGE_LOCAL_ROOT: './',
	STORAGE_S3_DRIVER: 's3',
	EXTENSIONS_PATH: './extensions',
	TEMP_PATH: './node_modules/.directus',
	MIGRATIONS_PATH: './migrations',
	DB_FILENAME: './database/data.sqlite',
};

const refused = (filepath: string, storage?: string) => {
	try {
		assertStoragePath(filepath, storage);
		return false;
	} catch (error: any) {
		expect(error.code).toBe('FORBIDDEN');
		return true;
	}
};

beforeEach(() => void vi.mocked(useEnv).mockReturnValue(ENV));

test('toStoragePath stays inside the location', () => {
	expect(toStoragePath('../../a/./b.jpg')).toBe('a/b.jpg');
	expect(toStoragePath('/a//b.jpg')).toBe('a/b.jpg');
});

test('assertStorageLocation takes the configured names only', () => {
	for (const storage of ['local', 's3']) expect(() => assertStorageLocation(storage)).not.toThrow();

	for (const storage of ['LOCAL', 'nope', '', null, ['local']]) {
		expect(() => assertStorageLocation(storage)).toThrow(/doesn't exist/);
	}
});

test('a local root that holds the folders of the API: those are refused, the rest is not', () => {
	for (const filepath of [
		'extensions/evil/index.js',
		'uploads/../extensions/evil/index.js',
		'migrations/20260101A-x.js',
		'node_modules/argon2/argon2.cjs',
		'database/data.sqlite',
		'database/data.sqlite-wal',
	]) {
		expect(refused(filepath), filepath).toBe(true);
	}

	for (const filepath of ['a.jpg', 'extensions.jpg', 'extensions-2/a.jpg', 'database/data.sqlite.jpg']) {
		expect(refused(filepath), filepath).toBe(false);
	}
});

test('a root next to the folders, or inside one of them, is not touched', () => {
	vi.mocked(useEnv).mockReturnValue({ ...ENV, STORAGE_LOCAL_ROOT: './uploads' });
	expect(refused('extensions/a.jpg')).toBe(false);

	vi.mocked(useEnv).mockReturnValue({ ...ENV, STORAGE_LOCAL_ROOT: '/tmp/uploads', TEMP_PATH: '/tmp' });
	expect(refused('a.jpg')).toBe(false);
});

test('EXTENSIONS_LOCATION: the extensions folder of that location only', () => {
	vi.mocked(useEnv).mockReturnValue({ ...ENV, EXTENSIONS_LOCATION: 's3', STORAGE_LOCAL_ROOT: './uploads' });
	expect(refused('extensions/evil/index.js', 's3')).toBe(true);
	expect(refused('extensions/evil/index.js', 'local')).toBe(false);
	expect(refused('photos/a.jpg', 's3')).toBe(false);

	vi.mocked(useEnv).mockReturnValue(ENV);
	expect(refused('extensions/a.jpg', 's3')).toBe(false);
});
