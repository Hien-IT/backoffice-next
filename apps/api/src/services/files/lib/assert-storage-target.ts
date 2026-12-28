// Backoffice (D-258, spec 007): where a file may be stored. DR 11 checks only that `filename_disk` is unique, and not
// for TUS uploads, so an upload could overwrite another file or land in the extensions folder, whose code the API runs.
import path from 'node:path';
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { PrimaryKey } from '@backoffice/types';
import { normalizePath, toArray } from '@backoffice/utils';
import type { Knex } from 'knex';
import { getExtensionsPath } from '../../../extensions/lib/get-extensions-path.js';

/** The path inside its storage location: relative, without `..`. */
export function toStoragePath(filepath: string): string {
	return normalizePath(path.relative(path.sep, path.resolve(path.sep, filepath)));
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

	if (storage === String(env['EXTENSIONS_LOCATION'] ?? '').trim()) {
		const extensions = toStoragePath(String(env['EXTENSIONS_PATH'] ?? ''));

		if (extensions && isInside(target, extensions)) throw new ForbiddenError();
	}

	const prefix = `STORAGE_${storage.toUpperCase()}`;

	if (env[`${prefix}_DRIVER`] !== 'local') return;

	const root = path.resolve(String(env[`${prefix}_ROOT`] ?? ''));

	const reserved = [
		getExtensionsPath(),
		env['TEMP_PATH'],
		env['MIGRATIONS_PATH'],
		env['EMAIL_TEMPLATES_PATH'],
		env['CONFIG_PATH'],
		'node_modules',
		...(env['DB_FILENAME'] ? ['', '-journal', '-wal', '-shm'].map((suffix) => env['DB_FILENAME'] + suffix) : []),
	];

	for (const entry of reserved) {
		if (typeof entry !== 'string' || !entry) continue;

		// A storage root that the admin put inside such a folder (uploads under TEMP_PATH) stays usable
		if (isInside(path.join(root, target), path.resolve(entry)) && !isInside(root, path.resolve(entry))) {
			throw new ForbiddenError();
		}
	}
}

/** Refuses a `filename_disk` that another file has. */
export async function assertUniqueFilename(knex: Knex, filename: string, excludeId?: PrimaryKey): Promise<void> {
	const query = knex.select('filename_disk').from('directus_files').where({ filename_disk: filename });

	if (excludeId) {
		query.whereNot('id', excludeId);
	}

	if (await query.first()) throw new ForbiddenError();
}

function storageLocations(): string[] {
	return toArray(useEnv()['STORAGE_LOCATIONS'] as string).map((location) => location.trim());
}

function isInside(filepath: string, folder: string): boolean {
	return filepath === folder || filepath.startsWith(folder + '/') || filepath.startsWith(folder + path.sep);
}
