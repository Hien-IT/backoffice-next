// Backoffice (D-258, spec 007)
import { useEnv } from '@backoffice/env';
import { beforeEach, expect, test, vi } from 'vitest';
import { assertNoImageName, assertStorageLocation, assertStoragePath, toStoragePath } from './assert-storage-target.js';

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

test('toStoragePath gives one file one name, also with backslashes', () => {
	for (const name of ['.\\a.jpg', 'x\\..\\a.jpg', '\\a.jpg', './.\\a.jpg', '..\\../a.jpg', '/a.jpg']) {
		expect(toStoragePath(name), name).toBe('a.jpg');
	}

	expect(toStoragePath('dir\\a.jpg')).toBe('dir/a.jpg');
});

test('assertStorageLocation takes the configured names only', () => {
	for (const storage of ['local', 's3']) expect(() => assertStorageLocation(storage)).not.toThrow();

	for (const storage of ['LOCAL', 'nope', '', null, ['local']]) {
		expect(() => assertStorageLocation(storage)).toThrow(/doesn't exist/);
	}
});

test('assertNoImageName: what the assets service writes to the root folder (D-272)', () => {
	const sha1 = 'a1'.repeat(20);

	const names = [`a__${sha1}.jpg`, `a__${sha1}`, `a__${sha1}.`, `__${sha1}.jpg`, `a.b__c__${sha1}.webp`];

	for (const name of [...names, `a__${sha1}.jpg/x.jpg`]) {
		expect(() => assertNoImageName(name), name).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
	}

	for (const name of ['a.jpg', `a_${sha1}.jpg`, `a__${sha1}0.jpg`, `a__${sha1}.tar.gz`, `x/a__${sha1}.jpg`]) {
		expect(() => assertNoImageName(name), name).not.toThrow();
	}
});

test('a local root that holds the folders of the API: those are refused, the rest is not', () => {
	for (const filepath of [
		'extensions/evil/index.js',
		'uploads/../extensions/evil/index.js',
		'migrations/20260101A-x.js',
		'node_modules/argon2/argon2.cjs',
		'dist/main.js',
		'cli.js',
		'package.json',
		'database/data.sqlite',
		'database/data.sqlite-wal',
	]) {
		expect(refused(filepath), filepath).toBe(true);
	}

	for (const filepath of [
		'a.jpg',
		'extensions.jpg',
		'extensions-2/a.jpg',
		'database/data.sqlite.jpg',
		'a/package.json',
	]) {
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

test('the extensions folder is the root of a location: no name with a folder in it', () => {
	const uploads = { STORAGE_LOCATIONS: 'local,ext', STORAGE_LOCAL_ROOT: './uploads', STORAGE_EXT_DRIVER: 'local' };

	for (const env of [
		{ EXTENSIONS_LOCATION: 'ext', EXTENSIONS_PATH: '.', STORAGE_EXT_ROOT: './ext' },
		{ EXTENSIONS_LOCATION: 'ext', EXTENSIONS_PATH: '.', STORAGE_EXT_DRIVER: 's3' },
		{ STORAGE_EXT_ROOT: './extensions' },
	]) {
		vi.mocked(useEnv).mockReturnValue({ ...ENV, ...uploads, ...env });
		expect(refused('evil/index.js', 'ext'), JSON.stringify(env)).toBe(true);
		expect(refused('a.jpg', 'ext')).toBe(false);
		expect(refused('album/a.jpg', 'local')).toBe(false);
	}
});

test('a root right below the extensions folder: no package.json, which makes an extension of it', () => {
	vi.mocked(useEnv).mockReturnValue({ ...ENV, STORAGE_LOCAL_ROOT: './extensions/uploads' });

	expect(refused('package.json')).toBe(true);
	for (const filepath of ['a.jpg', 'album/a.jpg', 'album/package.json'])
		expect(refused(filepath), filepath).toBe(false);
});

test('the extensions of another location inside this one', () => {
	const roots = { STORAGE_LOCAL_ROOT: './uploads', STORAGE_EXT_DRIVER: 'local', STORAGE_EXT_ROOT: './uploads/ext' };
	vi.mocked(useEnv).mockReturnValue({ ...ENV, ...roots, STORAGE_LOCATIONS: 'local,ext', EXTENSIONS_LOCATION: 'ext' });

	expect(refused('ext/extensions/evil/index.js', 'local')).toBe(true);
	expect(refused('ext/a.jpg', 'local')).toBe(false);
});
