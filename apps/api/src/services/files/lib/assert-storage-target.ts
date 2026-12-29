// Backoffice (D-258, spec 007): where a file may be stored. DR 11 checks only that `filename_disk` is unique, and not
// for TUS uploads, so an upload could overwrite another file or land in the extensions folder, whose code the API runs.
import path from 'node:path';
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { PrimaryKey } from '@backoffice/types';
import { normalizePath, toArray } from '@backoffice/utils';
import type { Knex } from 'knex';
import { getExtensionsPath } from '../../../extensions/lib/get-extensions-path.js';

/**
 * The path inside its storage location: relative, without `.` and `..`. The backslashes go first: DR turns them last, so
 * `.\photo.jpg` stays `./photo.jpg`, another name than `photo.jpg` for the same file.
 */
export function toStoragePath(filepath: string): string {
	return path.posix.relative('/', path.posix.resolve('/', normalizePath(filepath)));
}

/** Refuses a storage location that `STORAGE_LOCATIONS` does not have. */
export function assertStorageLocation(storage: unknown): void {
	if (!storageLocations().includes(storage as string)) {
		throw new InvalidPayloadError({ reason: `Storage location "${storage}" doesn't exist` });
	}
}

/** Refuses a path in the extensions folder or in another folder or file the API itself reads or writes. */
export function assertStoragePath(filepath: string, storage = storageLocations()[0]!): void {
	const env = useEnv();
	const target = toStoragePath(filepath);
	const extensionsLocation = String(env['EXTENSIONS_LOCATION'] ?? '').trim();
	const extensionsPath = toStoragePath(String(env['EXTENSIONS_PATH'] ?? ''));

	// An extension is a folder, so where the extensions are the location itself a name without a folder does no harm
	if (storage === extensionsLocation && (extensionsPath ? isInside(target, extensionsPath) : target.includes('/'))) {
		throw new ForbiddenError();
	}

	const root = localRoot(storage);
	if (!root) return;

	const extensionsRoot = localRoot(extensionsLocation);
	const extensions = [getExtensionsPath(), extensionsRoot && path.join(extensionsRoot, extensionsPath)];

	const reserved = [
		...extensions,
		env['TEMP_PATH'],
		env['MIGRATIONS_PATH'],
		env['EMAIL_TEMPLATES_PATH'],
		env['CONFIG_PATH'],
		'node_modules',
		'dist',
		'cli.js',
		'package.json',
		...(env['DB_FILENAME'] ? ['', '-journal', '-wal', '-shm'].map((suffix) => env['DB_FILENAME'] + suffix) : []),
	];

	// shortcut: compares the configured paths and follows no symlink the admin made between them
	for (const entry of reserved) {
		if (typeof entry !== 'string' || !entry) continue;

		const folder = path.resolve(entry);

		// A storage root that the admin put inside such a folder (uploads under TEMP_PATH) stays usable
		if (isInside(path.join(root, target), folder) && !isInside(root, folder)) throw new ForbiddenError();

		// but an extension is a folder with a package.json in the extensions folder
		if (!extensions.includes(entry)) continue;
		if (root === folder && target.includes('/')) throw new ForbiddenError();
		if (path.dirname(root) === folder && target === 'package.json') throw new ForbiddenError();
	}
}

/** Backoffice (D-272): refuses the names the assets service gives to the images it makes of files, for a folder too. */
export function assertNoImageName(filename: string): void {
	if (/^[^/]*__[0-9a-f]{40}(\.[^./]*)?(\/|$)/.test(filename)) throw new ForbiddenError();
}

/** Refuses a `filename_disk` that another file has. */
export async function assertUniqueFilename(knex: Knex, filename: string, excludeId?: PrimaryKey): Promise<void> {
	const query = knex.select('filename_disk').from('directus_files').where({ filename_disk: filename });

	if (excludeId) {
		query.whereNot('id', excludeId);
	}

	if (await query.first()) throw new ForbiddenError();
}

export function storageLocations(): string[] {
	return toArray(useEnv()['STORAGE_LOCATIONS'] as string).map((location) => location.trim());
}

/** The folder of a location with the `local` driver. */
function localRoot(storage: string): string | undefined {
	const env = useEnv();
	const prefix = `STORAGE_${storage.toUpperCase()}`;

	return env[`${prefix}_DRIVER`] === 'local' ? path.resolve(String(env[`${prefix}_ROOT`] ?? '')) : undefined;
}

function isInside(filepath: string, folder: string): boolean {
	return filepath === folder || filepath.startsWith(folder + '/') || filepath.startsWith(folder + path.sep);
}
