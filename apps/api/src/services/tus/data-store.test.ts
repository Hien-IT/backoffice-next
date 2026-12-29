// Backoffice: directus/api/src/services/tus/data-store.ts has no unit test (feature 007, T016): the create
// validation, the uploaded_by filter and the expiration rule of spec FR-051, FR-052, US4.
import { Readable } from 'node:stream';
import type { TusDriver } from '@backoffice/storage';
import { ERRORS, Upload } from '@tus/utils';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import getDatabase from '../../database/index.js';
import { ItemsService } from '../items.service.js';
import { TusDataStore } from './data-store.js';

vi.mock('@backoffice/env', () => ({
	useEnv: () => ({
		STORAGE_LOCATIONS: 'local,s3',
		STORAGE_LOCAL_DRIVER: 'local',
		STORAGE_LOCAL_ROOT: '.',
		EXTENSIONS_PATH: './extensions',
	}),
}));
vi.mock('../../database/index.js', () => ({ default: vi.fn() }));
vi.mock('../../logger/index.js', () => ({ useLogger: () => ({ warn: vi.fn(), error: vi.fn() }) }));
vi.mock('../items.service.js', () => ({ ItemsService: vi.fn() }));

const items = {
	createOne: vi.fn(),
	updateOne: vi.fn(),
	deleteOne: vi.fn(),
	readByQuery: vi.fn(),
	readOne: vi.fn(),
};

let existingFile: Record<string, unknown> | undefined;
let defaultFolder: string | null;
let nameTaken = false;

const driver = {
	tusExtensions: ['creation', 'termination', 'expiration'],
	createChunkedUpload: vi.fn(async (_path: string, upload: Upload) => upload),
	deleteChunkedUpload: vi.fn(),
	writeChunk: vi.fn(),
	finishChunkedUpload: vi.fn(),
	list: vi.fn(),
	delete: vi.fn(),
	move: vi.fn(),
} as unknown as TusDriver;

function store(accountability: Record<string, unknown> | undefined = { user: 'user-1', admin: false }) {
	return new TusDataStore({
		constants: { ENABLED: true, CHUNK_SIZE: 8_388_608, EXPIRATION_TIME: 600_000, SCHEDULE: '0 * * * *' },
		location: 'local',
		driver,
		schema: { collections: {}, relations: [] } as any,
		accountability: accountability as any,
	});
}

function upload(metadata: Record<string, string | null> | undefined, size: number | undefined = 10) {
	return new Upload({ id: 'tus-1', size, offset: 0, metadata } as any);
}

beforeEach(() => {
	vi.clearAllMocks();
	existingFile = undefined;
	defaultFolder = null;
	nameTaken = false;
	vi.mocked(ItemsService).mockImplementation(() => items as any);
	items.createOne.mockResolvedValue('11111111-1111-1111-1111-111111111111');

	const knex = Object.assign(vi.fn(), {
		select: vi.fn((...columns: string[]) => {
			const builder = {
				from: vi.fn(() => builder),
				andWhere: vi.fn(() => builder),
				where: vi.fn(() => builder),
				first: vi.fn(async () => {
					if (columns.includes('storage_default_folder')) return { storage_default_folder: defaultFolder };
					if (columns.length === 1) return nameTaken ? { filename_disk: 'taken.jpg' } : undefined;
					return existingFile;
				}),
			};

			return builder;
		}),
	});

	vi.mocked(getDatabase).mockReturnValue(knex as any);
});

describe('create', () => {
	test.each([
		['no size', upload({ filename_download: 'a.jpg' }, 0)],
		['no metadata', upload(undefined)],
		['no filename_download', upload({ type: 'image/jpeg' })],
	])('rejects an upload with %s as invalid metadata', async (_name, value) => {
		await expect(store().create(value)).rejects.toBe(ERRORS.INVALID_METADATA);
		expect(items.createOne).not.toHaveBeenCalled();
	});

	test('rejects replacing a file that has an upload in progress', async () => {
		existingFile = { tus_id: 'other-upload' };

		await expect(store().create(upload({ filename_download: 'a.jpg', id: 'abc' }))).rejects.toBe(
			ERRORS.INVALID_METADATA,
		);
	});

	test('creates the row with the upload, the default folder and <id><ext> as filename_disk', async () => {
		defaultFolder = 'folder-1';

		const result = await store().create(upload({ filename_download: 'photo.jpg' }));

		expect(items.createOne).toHaveBeenCalledWith(
			expect.objectContaining({
				filename_download: 'photo.jpg',
				type: 'application/octet-stream',
				// formatTitle of the whole filename_download: TUS keeps the extension, multipart drops it.
				title: 'Photo.jpg',
				tus_id: 'tus-1',
				filesize: 10,
				storage: 'local',
				folder: 'folder-1',
			}),
			{ emitEvents: false },
		);

		expect(driver.createChunkedUpload).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111.jpg', result);
		expect(result.metadata!['id']).toBe('11111111-1111-1111-1111-111111111111');
	});

	test('marks a replacement with replace_id when the target exists', async () => {
		existingFile = { tus_id: null, filename_disk: 'abc.jpg', storage: 'local' };

		const result = await store().create(upload({ filename_download: 'photo.png', type: 'image/png', id: 'abc' }));

		expect(result.metadata!['replace_id']).toBe('abc');
		expect(items.createOne.mock.calls[0]![0]).not.toHaveProperty('id');
		expect(items.createOne.mock.calls[0]![0]).not.toHaveProperty('replace_id');
	});
});

// Backoffice (D-258): DR 11 trusts these keys of the client.
describe('create: metadata of the client that names another file', () => {
	const replaced = { tus_id: null, filename_disk: 'abc.jpg', storage: 'local' };

	test('replace_id is dropped', async () => {
		const result = await store().create(upload({ filename_download: 'a.jpg', replace_id: 'victim' }));

		expect(result.metadata).not.toHaveProperty('replace_id');
	});

	test('filename_disk: normalized, 403 in the extensions folder or when another file has it', async () => {
		await store().create(upload({ filename_download: 'a.jpg', filename_disk: '../x/a.jpg' }));
		expect(driver.createChunkedUpload).toHaveBeenCalledWith('x/a.jpg', expect.anything());

		// The second one is a name for images made of files (D-272)
		for (const filename_disk of ['extensions/evil/index.js', `a__${'a1'.repeat(20)}.jpg`]) {
			const refused = store().create(upload({ filename_download: 'a.jpg', filename_disk }));
			await expect(refused, filename_disk).rejects.toMatchObject({ status_code: 403 });
		}

		nameTaken = true;
		const taken = upload({ filename_download: 'a.jpg', filename_disk: 'taken.jpg' });
		await expect(store().create(taken)).rejects.toMatchObject({ status_code: 403 });

		expect(items.createOne).toHaveBeenCalledTimes(1);
	});

	test('a replacement: no filename_disk of the client, not from another location or into the extensions folder', async () => {
		existingFile = replaced;
		await store().create(upload({ filename_download: 'a.jpg', id: 'abc', filename_disk: 'abc.jpg' }));

		expect(driver.createChunkedUpload).toHaveBeenCalledWith(
			'11111111-1111-1111-1111-111111111111.jpg',
			expect.anything(),
		);

		existingFile = { ...replaced, storage: 's3' };
		const other = store().create(upload({ filename_download: 'a.jpg', id: 'abc' }));
		await expect(other).rejects.toBe(ERRORS.INVALID_METADATA);

		existingFile = { ...replaced, filename_disk: 'extensions/evil/index.js' };
		const extension = store().create(upload({ filename_download: 'a.jpg', id: 'abc' }));
		await expect(extension).rejects.toMatchObject({ status_code: 403 });
	});

	test('a replacement that the storage refuses leaves no row', async () => {
		existingFile = replaced;
		vi.mocked(driver.createChunkedUpload).mockRejectedValueOnce(new Error('disk full'));

		await expect(store().create(upload({ filename_download: 'a.jpg', id: 'abc' }))).rejects.toBe(ERRORS.UNKNOWN_ERROR);
		expect(items.deleteOne).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111', { emitEvents: false });
	});
});

// DR deletes all that starts with the id of the file, which the client may have chosen, and that before the move: an
// error in between leaves no content at all
test('a finished replacement takes the place of the old content, then only the images made of that go (D-271)', async () => {
	// With the backslash another file than `dir/photo.jpg` on local storage
	const [name, image] = ['dir\\photo.jpg', `dir\\photo__${'a1'.repeat(20)}.jpg`];
	const tus_data = { metadata: { replace_id: 'abc' }, size: 10 };
	items.readByQuery.mockResolvedValue([{ id: 'new', filename_disk: 'new.jpg', filesize: 10, tus_data }]);
	items.readOne.mockResolvedValue({ filename_disk: name });
	vi.mocked(driver.writeChunk).mockResolvedValue(10);
	vi.mocked(driver.list).mockImplementation(async function* () {
		yield* [name, 'dir\\photo.png', 'dir\\photos.jpg', image];
	});

	await expect(store().write(Readable.from('x'), 'tus-1', 0)).resolves.toBe(10);

	expect(driver.move).toHaveBeenCalledExactlyOnceWith('new.jpg', name);
	expect(driver.move).toHaveBeenCalledBefore(vi.mocked(driver.delete));
	expect(vi.mocked(driver.delete).mock.calls).toEqual([[image]]);
});

describe('getUpload', () => {
	test('filters on the uploader when the accountability has a user', async () => {
		items.readByQuery.mockResolvedValue([{ tus_data: { id: 'tus-1', size: 10, offset: 4 } }]);

		const result = await store().getUpload('tus-1');

		expect(result.offset).toBe(4);

		expect(items.readByQuery).toHaveBeenCalledWith({
			filter: { tus_id: { _eq: 'tus-1' }, storage: { _eq: 'local' }, uploaded_by: { _eq: 'user-1' } },
		});
	});

	test('does not filter on the uploader without a user, admin has no exception', async () => {
		items.readByQuery.mockResolvedValue([{ tus_data: { id: 'tus-1', size: 10, offset: 0 } }]);

		await store({ user: null, role: null, admin: false }).getUpload('tus-1');
		expect(items.readByQuery.mock.calls[0]![0].filter).not.toHaveProperty('uploaded_by');

		await store({ user: 'admin-1', admin: true }).getUpload('tus-1');
		expect(items.readByQuery.mock.calls[1]![0].filter.uploaded_by).toEqual({ _eq: 'admin-1' });
	});

	test('unknown upload: FILE_NOT_FOUND', async () => {
		items.readByQuery.mockResolvedValue([]);

		await expect(store().getUpload('nope')).rejects.toBe(ERRORS.FILE_NOT_FOUND);
	});
});

test('deleteExpired removes only incomplete uploads idle for longer than the expiration', async () => {
	const old = new Date(Date.now() - 700_000).toISOString();
	const recent = new Date().toISOString();

	items.readByQuery.mockImplementation(async (query: any) => {
		if (query.fields) {
			return [
				{ tus_id: 'stale', modified_on: old, tus_data: { size: 10, offset: 4 } },
				{ tus_id: 'active', modified_on: recent, tus_data: { size: 10, offset: 4 } },
				{ tus_id: 'complete', modified_on: old, tus_data: { size: 10, offset: 10 } },
			];
		}

		return [{ id: 'row-' + query.filter.tus_id._eq, filename_disk: 'x.jpg', tus_data: {} }];
	});

	expect(await store(undefined).deleteExpired()).toBe(1);
	expect(driver.deleteChunkedUpload).toHaveBeenCalledTimes(1);
	expect(items.deleteOne).toHaveBeenCalledWith('row-stale');
});
