// Backoffice (D-271, spec 007): the objects of a file on its storage. DR takes every one whose name starts like the
// file's, in folders of such a name too: who renamed an own file to `a` and then renamed or deleted it deleted the files
// of others that start with `a`. The names are built from the one of the row, since a listed path may lead to another
// object: S3 has `./a.jpg` next to `a.jpg`.
import path from 'node:path';
import type { Driver } from '@backoffice/storage';
import type { File } from '@backoffice/types';
import { toStoragePath } from './assert-storage-target.js';

/**
 * Is the object of the file there? `exists` of the drivers says yes to a folder and to a link the admin made to one too,
 * and no to every error of S3.
 */
export async function hasObject(disk: Driver, filename: string): Promise<boolean> {
	try {
		for await (const listed of disk.list(filename)) {
			if (toStoragePath(listed) === toStoragePath(filename)) return true;
		}
	} catch (error) {
		if (!isMissing(error)) throw error;
	}

	return false;
}

/**
 * The images made of the file: the SHA-1 of the steps after the id of the file, or after its name on disk at DR (and here
 * until D-272), all in the root folder.
 *
 * shortcut: a file that got the name of such an image at DR counts as one, telling them apart takes a query per file
 */
export async function listImages(disk: Driver, file: Pick<File, 'id' | 'filename_disk'>): Promise<string[]> {
	const images: string[] = [];

	// One name for a file that has its default name
	for (const name of new Set([String(file.id), path.posix.parse(file.filename_disk).name])) {
		const prefix = `${name}__`;
		const listedPrefix = toStoragePath(prefix);

		for await (const listed of disk.list(prefix)) {
			const listedPath = toStoragePath(listed);
			const suffix = listedPath.startsWith(listedPrefix) ? listedPath.slice(listedPrefix.length) : '';
			if (/^[0-9a-f]{40}(\.[^./]*)?$/.test(suffix)) images.push(prefix + suffix);
		}
	}

	return images;
}

/** An object that is gone is fine: files with one base name share the names of their images, another request was first. */
export async function deleteObject(disk: Driver, filepath: string): Promise<void> {
	try {
		await disk.delete(filepath);
	} catch (error) {
		if (!isMissing(error)) throw error;
	}
}

/** No such file or folder, a file where the path has a folder, or a name no file can have. */
function isMissing(error: any): boolean {
	return ['ENOENT', 'ENOTDIR', 'ENAMETOOLONG'].includes(error?.code);
}
