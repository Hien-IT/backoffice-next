import { mkdtemp, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { Driver } from '@backoffice/storage';
import { DriverLocal } from '@backoffice/storage-driver-local';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { deleteObject, hasObject, listImages } from './file-objects.js';

const hash = 'a1'.repeat(20);
const id = 'c0de';
let root: string;
let local: DriverLocal;

beforeAll(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'file-objects-'));
	local = new DriverLocal({ root });

	const objects = [
		...['a.jpg', `a__${hash}.jpg`, `a__${hash}.webp`, `a__${hash}`, `a__${hash}.`],
		...['..jpg', `.__${hash}.jpg`, `..__${hash}.jpg`],
		// Made after the id of the file
		`${id}__${hash}.avif`,
		// Of others
		...['a.png', 'ab.jpg', 'a.jpg.txt', 'a__notes.txt', `a__${hash}.tar.gz`, `a__${hash}0.jpg`, `ab__${hash}.jpg`],
		...['album/a.jpg', 'album/a.jpg.txt', `album/a__${hash}.jpg`, 'album/album.jpg', 'album/b.jpg'],
		// A name with a backslash, as an upload through TUS at DR may leave it, is another file on this driver
		...['.\\album.jpg', `.\\album__${hash}.jpg`],
	];

	for (const object of objects) await local.write(object, Readable.from('x'));
	await symlink(path.join(root, 'album'), path.join(root, 'link'));
});

afterAll(() => rm(root, { recursive: true }));

describe.each<[string, () => Driver]>([
	['local', () => local],
	['S3 with a root, which leaves a slash in front', () => fake((prefix) => slashed(local.list(prefix)))],
])('%s', (_, disk) => {
	test('hasObject', async () => {
		for (const name of ['a.jpg', './a.jpg', 'album/a.jpg', 'album/album.jpg', '..jpg']) {
			expect(await hasObject(disk(), name), name).toBe(true);
		}

		// Not there, the start of a name, another case, a folder, a link to one, in a folder that is gone, below a file
		const others = [
			'a.gif',
			'album/a',
			'A.jpg',
			'album',
			'link',
			'gone/a.jpg',
			'a.jpg/b.jpg',
			`${'x'.repeat(300)}/a.jpg`,
		];

		for (const name of others) {
			expect(await hasObject(disk(), name), name).toBe(false);
		}
	});

	const images = ['', '.', '.jpg', '.webp'].map((ext) => `a__${hash}${ext}`);

	test.each<[string, string[]]>([
		['a.jpg', images],
		['./a.jpg', images],
		['gone/a.gif', images],
		['ab.jpg', [`ab__${hash}.jpg`]],
		['..jpg', [`.__${hash}.jpg`]],
		['album/...jpg', [`..__${hash}.jpg`]],
		['album/album.jpg', []],
		['/', []],
		[`${id}.jpg`, []],
	])('listImages %s', async (filename_disk, expected) => {
		const found = await listImages(disk(), { id, filename_disk });
		expect(found.sort()).toEqual([...expected, `${id}__${hash}.avif`].sort());
	});
});

// On S3 `./album.jpg` is the path the driver lists for this name, but for that path it deletes `album.jpg`
test.each([
	['local', () => local],
	['s3', () => fake(() => ['./album.jpg', `./album__${hash}.jpg`])],
])('%s: a name with a backslash never becomes the name of another file', async (_, disk) => {
	expect(await hasObject(disk(), '.\\album.jpg')).toBe(true);

	const images = await listImages(disk(), { id: 'none', filename_disk: '.\\album.jpg' });
	expect(images).toEqual([`.\\album__${hash}.jpg`]);
});

test('an error of the storage is no missing object, nor is a storage that is gone', async () => {
	const failing = fake(() => {
		throw new Error('503');
	});

	const gone = new DriverLocal({ root: `${root}/gone` });

	const file = { id, filename_disk: 'album/a.jpg' };

	await expect(hasObject(failing, file.filename_disk)).rejects.toThrow('503');
	await expect(listImages(failing, file)).rejects.toThrow('503');
	await expect(listImages(gone, file)).rejects.toThrow('ENOENT');
});

test('deleteObject: another request may be first, any other error counts', async () => {
	await local.write('delete.txt', Readable.from('x'));
	await Promise.all([deleteObject(local, 'delete.txt'), deleteObject(local, 'delete.txt')]);
	expect(await readdir(root)).not.toContain('delete.txt');
	await expect(deleteObject(local, 'album')).rejects.toThrow();
});

function fake(list: (prefix: string) => Iterable<string> | AsyncIterable<string>): Driver {
	return {
		list: async function* (prefix: string) {
			yield* list(prefix);
		},
	} as unknown as Driver;
}

async function* slashed(paths: AsyncIterable<string>) {
	for await (const filepath of paths) yield `/${filepath}`;
}
