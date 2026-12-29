// Ported from DR: api/src/services/assets.test.ts
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { Driver, StorageManager } from '@backoffice/storage';
import type { Accountability } from '@backoffice/types';
import type { File, SchemaOverview } from '@backoffice/types';
import archiver, { type Archiver } from 'archiver';
import contentDisposition from 'content-disposition';
import type { Knex } from 'knex';
import knex from 'knex';
import { createTracker, MockClient, Tracker } from 'knex-mock-client';
import sharp from 'sharp';
import { afterEach, beforeAll, beforeEach, describe, expect, it, type MockedFunction, test, vi } from 'vitest';
import { validateItemAccess } from '../permissions/modules/validate-access/lib/validate-item-access.js';
import { getStorage } from '../storage/index.js';
import { AssetsService } from './assets.service.js';
import { FilesService } from './files.service.js';
import { FoldersService } from './folders.service.js';

vi.mock('@backoffice/storage');
vi.mock('../permissions/modules/validate-access/lib/validate-item-access.js');
vi.mock('archiver');

// The service reads the env once, when it is loaded
const loadedEnv = vi.hoisted(() => ({}) as Record<string, unknown>);

vi.mock('@backoffice/env', () => ({
	useEnv: vi.fn().mockReturnValue(loadedEnv),
}));

vi.mock('./items.service.js', async () => {
	const { mockItemsService } = await import('../test-utils/services/items-service.js');
	return mockItemsService();
});

vi.mock('./folders.service.js', async () => {
	const { mockFoldersService } = await import('../test-utils/services/folders-service.js');
	return mockFoldersService();
});

vi.mock('../permissions/modules/validate-access/validate-access.js', () => ({
	validateAccess: vi.fn(),
}));

vi.mock('../../src/database/index', async () => {
	const { mockDatabase } = await import('../test-utils/database.js');
	return mockDatabase();
});

vi.mock('../schema/get-database-schema.js', () => ({
	getSchema: vi.fn(),
}));

vi.mock('../storage/index.js');

describe('AssetsService', () => {
	let db: MockedFunction<Knex>;
	let tracker: Tracker;

	const mockFileId = 'eff91c4f-535d-4be8-b499-8af62588d26b';

	const mockFile = {
		id: mockFileId,
		storage: 'local',
		filename_disk: 'test-file.pdf',
		filename_download: 'my-document.pdf',
		type: 'application/pdf',
		title: 'My Document',
		description: 'A test document',
		width: 1920,
		height: 1080,
		filesize: 9156,
		modified_on: '2025-09-23T19:31:49.000Z',
	};

	beforeAll(() => {
		db = vi.mocked(knex.default({ client: MockClient }));
		tracker = createTracker(db);
	});

	beforeEach(() => {
		tracker.on.select(/directus_settings/).response([{}]);
	});

	afterEach(() => {
		tracker.reset();
		vi.clearAllMocks();
	});

	describe('getAsset', () => {
		let service: AssetsService;
		let mockDriver: Partial<Driver>;
		let mockStorage: Partial<StorageManager>;

		beforeEach(() => {
			mockDriver = {
				exists: vi.fn().mockResolvedValue(true),
				read: vi.fn().mockResolvedValue(new PassThrough()),
				stat: vi.fn().mockResolvedValue({ size: mockFile.filesize }),
			};

			mockStorage = {
				location: vi.fn(() => mockDriver as Driver),
			};

			vi.mocked(getStorage).mockResolvedValue(mockStorage as StorageManager);

			vi.mocked(validateItemAccess).mockResolvedValue({
				accessAllowed: true,
				allowedRootFields: ['*'],
			});
		});

		it('fails a transform whose source stream errors instead of hanging (DR 12 #28076)', async () => {
			vi.mocked(useEnv).mockReturnValue({
				ASSETS_TRANSFORM_IMAGE_MAX_DIMENSION: 6000,
				ASSETS_INVALID_IMAGE_SENSITIVITY_LEVEL: 'warning',
			});

			service = new AssetsService({ knex: db, schema: { collections: {}, relations: [] } });

			vi.mocked(FilesService.prototype.readOne).mockResolvedValue({
				...mockFile,
				type: 'image/jpeg',
				filename_disk: 'photo.jpg',
			} as any);

			// The original exists, its transform is not cached yet
			vi.mocked(mockDriver.exists!).mockResolvedValueOnce(true).mockResolvedValueOnce(false);

			const source = new Readable({
				read() {
					this.destroy(new Error('storage down'));
				},
			});

			vi.mocked(mockDriver.read!).mockResolvedValue(source);

			mockDriver.write = vi.fn(async (_filepath: string, stream: Readable) => {
				for await (const _chunk of stream);
			});

			mockDriver.delete = vi.fn();

			await expect(service.getAsset(mockFileId, { transformationParams: { width: 10 } })).rejects.toThrow(
				'storage down',
			);

			expect(source.destroyed).toBe(true);
			vi.mocked(useEnv).mockReturnValue({});
		});

		it('limits the result by the size the file has, not the one on its row (D-259)', async () => {
			// At most 100 x 100 pixels
			const env = { ASSETS_TRANSFORM_IMAGE_MAX_DIMENSION: 100, ASSETS_TRANSFORM_MAX_CONCURRENT: 25 };
			Object.assign(loadedEnv, env);
			vi.mocked(useEnv).mockReturnValue(env);
			service = new AssetsService({ knex: db, schema: { collections: {}, relations: [] } });

			// 60 x 20 on the screen
			const photo = await sharp({ create: { width: 20, height: 60, channels: 3, background: '#fff' } })
				.withMetadata({ orientation: 6 })
				.jpeg()
				.toBuffer();

			vi.mocked(FilesService.prototype.readOne).mockResolvedValue({
				...mockFile,
				...{ type: 'image/jpeg', filename_disk: 'photo.jpg', width: 10, height: 10 },
				...{ focal_point_x: null, focal_point_y: null },
			} as any);

			const written: Buffer[] = [];
			mockDriver.write = vi.fn(async (_path: string, stream: Readable) => void written.push(await buffer(stream)));
			mockDriver.delete = vi.fn();
			vi.mocked(mockDriver.read!).mockImplementation(async () => Readable.from([photo]));

			const transform = (transformationParams: object) => {
				vi.mocked(mockDriver.exists!).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
				return service.getAsset(mockFileId, { transformationParams });
			};

			// Before the crop it is 270 x 90
			await transform({ width: 90, height: 90 });
			expect(await sharp(written.pop()).metadata()).toMatchObject({ width: 90, height: 90 });

			for (const params of [{ height: 90 }, { transforms: [['extend', { left: 500 }]] }]) {
				await expect(transform(params)).rejects.toMatchObject({ code: 'ILLEGAL_ASSET_TRANSFORMATION' });
			}

			expect(mockDriver.write).toHaveBeenCalledOnce();

			for (const name of Object.keys(env)) delete loadedEnv[name];
			vi.mocked(useEnv).mockReturnValue({});
		});

		it('names a generated image after the id of the file and its format (D-272)', async () => {
			service = new AssetsService({ knex: db, schema: { collections: {}, relations: [] } });
			const file = { ...mockFile, type: 'image/jpeg', filename_disk: 'x/other.png' };
			vi.mocked(FilesService.prototype.readOne).mockResolvedValue(file as any);

			await service.getAsset(mockFileId, { transformationParams: { width: 10 } });

			const name = expect.stringMatching(new RegExp(`^${mockFileId}__[0-9a-f]{40}\\.png$`));
			expect(mockDriver.exists).toHaveBeenLastCalledWith(name);
			expect(mockDriver.read).toHaveBeenCalledWith(name, expect.anything());

			// Letters and digits only
			const params = { transforms: [['toFormat', 'a/b']] } as any;
			vi.mocked(mockDriver.read!).mockClear();

			await expect(service.getAsset(mockFileId, { transformationParams: params })).rejects.toMatchObject({
				code: 'INVALID_QUERY',
			});

			expect(mockDriver.read).not.toHaveBeenCalled();
		});

		describe('field filtering for non-admin users', () => {
			it('should filter out fields that the user does not have permission to see', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: true,
					allowedRootFields: ['id', 'type', 'title'],
				});

				const result = await service.getAsset(mockFileId);

				expect(result.file.type).toBe(mockFile.type);
				expect(result.file.filename_download).toBeUndefined();
				expect(result.file.title).toBe(mockFile.title);
			});

			it('should keep all fields when user has full access (*)', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: true,
					allowedRootFields: ['*'],
				});

				const result = await service.getAsset(mockFileId);

				expect(result.file).toEqual(mockFile);
			});
		});

		describe('admin users', () => {
			it('should not filter any fields for admin users', async () => {
				const accountability: Accountability = {
					user: 'admin-user-id',
					role: 'admin-role-id',
					roles: ['admin-role-id'],
					admin: true,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				const result = await service.getAsset(mockFileId);

				expect(result.file).toEqual(mockFile);

				expect(validateItemAccess).not.toHaveBeenCalled();
			});
		});

		describe('system public assets', () => {
			it('should not filter fields for system public assets (logo, favicon, etc.)', async () => {
				const logoFileId = '550e8400-e29b-41d4-a716-446655440000';

				const accountability: Accountability = {
					user: null,
					role: null,
					roles: [],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				tracker.reset();
				tracker.on.select(/directus_settings/).response([{ project_logo: logoFileId }]);

				const logoFile = { ...mockFile, id: logoFileId } as any;
				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(logoFile);

				const result = await service.getAsset(logoFileId);

				expect(result.file).toEqual(logoFile);

				expect(validateItemAccess).not.toHaveBeenCalled();
			});
		});

		describe('access validation', () => {
			it('should call validateItemAccess with correct parameters', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: true,
					allowedRootFields: ['*'],
				});

				await service.getAsset(mockFileId);

				expect(validateItemAccess).toHaveBeenCalledWith(
					{
						accountability,
						action: 'read',
						collection: 'directus_files',
						primaryKeys: [mockFileId],
						returnAllowedRootFields: true,
					},
					expect.objectContaining({
						knex: db,
						schema: expect.anything(),
					}),
				);
			});

			it('should throw ForbiddenError if validateItemAccess denies access', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: false,
				});

				await expect(service.getAsset(mockFileId)).rejects.toThrow(ForbiddenError);
			});

			it('should throw ForbiddenError if file does not exist in storage', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);
				vi.mocked(mockDriver.exists as any).mockResolvedValue(false);

				await expect(service.getAsset(mockFileId)).rejects.toThrow(ForbiddenError);
			});
		});

		describe('unauthenticated access', () => {
			it('should filter fields for unauthenticated users based on public permissions', async () => {
				const accountability: Accountability = {
					user: null,
					role: null,
					roles: [],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: true,
					allowedRootFields: ['id', 'type'],
				});

				const result = await service.getAsset(mockFileId);

				expect(result.file.type).toBe(mockFile.type);

				expect(result.file.filename_download).toBeUndefined();
				expect(result.file.title).toBeUndefined();
				expect(result.file.description).toBeUndefined();
			});
		});

		describe('bypass fields', () => {
			it('should always include type and filesize even if not in allowedRootFields', async () => {
				const accountability: Accountability = {
					user: 'test-user-id',
					role: 'test-role-id',
					roles: ['test-role-id'],
					admin: false,
					app: false,
					ip: '127.0.0.1',
				};

				service = new AssetsService({
					knex: db,
					schema: { collections: {}, relations: [] },
					accountability,
				});

				vi.mocked(FilesService.prototype.readOne).mockResolvedValue(mockFile as any);

				vi.mocked(validateItemAccess).mockResolvedValue({
					accessAllowed: true,
					allowedRootFields: ['id'],
				});

				const result = await service.getAsset(mockFileId);

				expect(result.file.type).toBe(mockFile.type);
				expect(result.file.filesize).toBe(mockFile.filesize);
			});
		});
	});

	describe('zip (private)', () => {
		const mockSchema = {
			collections: {},
			relations: [],
		} as SchemaOverview;

		let mockDriver: Partial<Driver>;
		let mockArchiver: Partial<Archiver>;
		let mockStorage: Partial<StorageManager>;

		// Common setup
		beforeEach(() => {
			vi.resetAllMocks();

			mockArchiver = Object.assign(new EventEmitter(), {
				append: vi.fn(),
				finalize: vi.fn().mockResolvedValue(undefined),
				destroyed: false,
			}) as unknown as Partial<Archiver>;

			mockDriver = {
				read: vi.fn().mockResolvedValue(Readable.from(['stream'])),
				exists: vi.fn().mockResolvedValue(true),
			};

			mockStorage = {
				location: vi.fn(() => mockDriver as Driver),
			};

			vi.mocked(getStorage).mockResolvedValue(mockStorage as StorageManager);
			vi.mocked(archiver).mockReturnValue(mockArchiver as unknown as Archiver);
		});

		test('should throw error when no files provided', async () => {
			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([]);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			await expect(assetsService.zipFiles([])).rejects.toThrow(InvalidPayloadError);
			await expect(assetsService.zipFiles([])).rejects.toThrow('No files found in the selected folders tree');
		});

		test('should handle files in folders with proper paths', async () => {
			const folders = new Map([
				['folder1', 'Documents'],
				['folder2', 'Documents/Photos'],
			]);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			vi.spyOn(FoldersService.prototype, 'buildTree').mockResolvedValue(folders);

			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: '1', folder: 'folder1', filename_download: 'file1.txt' },
				{ id: '2', folder: 'folder2', filename_download: 'file2.txt' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementation(
				async (key) => ({ id: key, folder: `folder${key}`, filename_download: `file${key}.txt` }) as File,
			);

			const result = await assetsService.zipFolder('folder1');
			await result.complete();

			expect(mockArchiver.append).toHaveBeenNthCalledWith(1, expect.any(Readable), {
				prefix: 'Documents',
				name: 'file1.txt',
			});

			expect(mockArchiver.append).toHaveBeenNthCalledWith(2, expect.any(Readable), {
				prefix: 'Documents/Photos',
				name: 'file2.txt',
			});
		});

		test('should deduplicate filenames within same folder', async () => {
			const folders = new Map([
				['folder1', 'Documents'],
				['folder2', 'Documents/Photos'],
			]);

			vi.spyOn(FoldersService.prototype, 'buildTree').mockResolvedValue(folders);

			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: '1', folder: 'folder1', filename_download: 'document.pdf' },
				{ id: '2', folder: 'folder1', filename_download: 'document.pdf' },
				{ id: '3', folder: 'folder2', filename_download: 'document.pdf' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementationOnce(
				async () => ({ id: '1', folder: 'folder1', filename_download: 'document.pdf' }) as File,
			);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementationOnce(
				async () => ({ id: '2', folder: 'folder2', filename_download: 'document.pdf' }) as File,
			);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementationOnce(
				async () => ({ id: '3', folder: 'folder3', filename_download: 'document.pdf' }) as File,
			);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			const result = await assetsService.zipFolder('folder1');
			await result.complete();

			expect(mockArchiver.append).toHaveBeenNthCalledWith(1, expect.any(Readable), {
				prefix: 'Documents',
				name: 'document.pdf',
			});

			expect(mockArchiver.append).toHaveBeenNthCalledWith(2, expect.any(Readable), {
				prefix: 'Documents',
				name: 'document.pdf (1)',
			});

			expect(mockArchiver.append).toHaveBeenNthCalledWith(3, expect.any(Readable), {
				prefix: 'Documents/Photos',
				name: 'document.pdf',
			});
		});

		test('should add empty folders to archive', async () => {
			const folders = new Map([
				['folder1', 'Documents'],
				['folder2', 'Documents/Photos'],
			]);

			vi.spyOn(FoldersService.prototype, 'buildTree').mockResolvedValue(folders);

			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: '1', folder: 'folder1', filename_download: 'document.pdf' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementationOnce(
				async () => ({ id: '1', folder: 'folder1', filename_download: 'document.pdf' }) as File,
			);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			const result = await assetsService.zipFolder('folder1');
			await result.complete();

			expect(mockArchiver.append).toHaveBeenNthCalledWith(1, expect.any(Readable), {
				prefix: 'Documents',
				name: 'document.pdf',
			});

			expect(mockArchiver.append).toHaveBeenNthCalledWith(2, '', {
				name: 'Documents/',
			});

			expect(mockArchiver.append).toHaveBeenNthCalledWith(3, '', {
				name: 'Documents/Photos/',
			});
		});

		test('should throw ForbiddenError if file does not exist in storage', async () => {
			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: null, filename_download: 'missing.txt', storage: 'local' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockResolvedValue({
				id: 'file1',
				folder: null,
				filename_download: 'missing.txt',
				storage: 'local',
			} as File);

			vi.mocked(mockDriver.exists!).mockResolvedValue(false);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			const result = await assetsService.zipFiles(['file1']);

			await expect(result.complete()).rejects.toThrow(ForbiddenError);
		});

		test('should fallback to file ID with extension when filename is restricted', async () => {
			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: null, filename_download: null, storage: 'local' },
			] as unknown as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementationOnce(
				async () =>
					({
						id: '1',
						filename_download: 'file.txt',
						type: 'text/plain',
					}) as unknown as File,
			);

			const assetsService = new AssetsService({
				schema: mockSchema,
			});

			const result = await assetsService.zipFiles(['1']);
			await result.complete();

			expect(mockArchiver.append).toHaveBeenCalledWith(expect.any(Readable), {
				prefix: undefined,
				name: '1.txt',
			});
		});

		describe('storage streams of an archive that stops (DR 12 #28076)', () => {
			const archive = () => mockArchiver as unknown as Archiver;

			const zipOneFile = async () => {
				vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
					{ id: '1', folder: null, filename_download: 'file.txt' },
				] as File[]);

				vi.spyOn(FilesService.prototype, 'readOne').mockResolvedValue({
					id: '1',
					filename_download: 'file.txt',
				} as File);

				const stream = new PassThrough();
				vi.mocked(mockDriver.read!).mockResolvedValue(stream);

				return { stream, result: await new AssetsService({ schema: mockSchema }).zipFiles(['1']) };
			};

			test('destroys a stream the archive did not read when it closes (client gone)', async () => {
				vi.mocked(mockArchiver.finalize!).mockImplementation(() => {
					queueMicrotask(() => archive().emit('close'));
					return new Promise(() => {});
				});

				const { stream, result } = await zipOneFile();

				await expect(result.complete()).resolves.toBeUndefined();
				expect(stream.destroyed).toBe(true);
			});

			test('rejects on an archive error instead of waiting for finalize forever', async () => {
				vi.mocked(mockArchiver.finalize!).mockImplementation(() => {
					queueMicrotask(() => archive().emit('error', new Error('zip failed')));
					return new Promise(() => {});
				});

				const { stream, result } = await zipOneFile();

				await expect(result.complete()).rejects.toThrow('zip failed');
				expect(stream.destroyed).toBe(true);
			});

			test('destroys a stream opened after the archive stopped, without appending it', async () => {
				const { stream, result } = await zipOneFile();

				vi.mocked(mockDriver.read!).mockImplementation(async () => {
					(mockArchiver as { destroyed: boolean }).destroyed = true;
					return stream;
				});

				await result.complete();

				expect(stream.destroyed).toBe(true);
				expect(mockArchiver.append).not.toHaveBeenCalled();
			});
		});
	});

	describe('zipFiles', () => {
		const mockSchema = {
			collections: {},
			relations: [],
		} as SchemaOverview;

		let mockDriver: Partial<Driver>;
		let mockArchiver: Partial<Archiver>;
		let mockStorage: Partial<StorageManager>;

		// Common setup
		beforeEach(() => {
			vi.resetAllMocks();

			mockArchiver = Object.assign(new EventEmitter(), {
				append: vi.fn(),
				finalize: vi.fn().mockResolvedValue(undefined),
				destroyed: false,
			}) as unknown as Partial<Archiver>;

			mockDriver = {
				read: vi.fn().mockResolvedValue(Readable.from(['stream'])),
				exists: vi.fn().mockResolvedValue(true),
			};

			mockStorage = {
				location: vi.fn(() => mockDriver as Driver),
			};

			vi.mocked(getStorage).mockResolvedValue(mockStorage as StorageManager);
			vi.mocked(archiver).mockReturnValue(mockArchiver as unknown as Archiver);
		});

		test('should zip multiple files', async () => {
			const readByQuerySpy = vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: null, filename_download: 'file1.txt' },
				{ id: 'file2', folder: null, filename_download: 'file2.txt' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementation(
				async (key) => ({ id: key, folder: null, filename_download: `${key}.txt` }) as File,
			);

			const files = ['file1', 'file2'];

			const service = new AssetsService({
				schema: mockSchema,
			});

			const result = await service.zipFiles(files);

			await result.complete();

			expect(result.archive).toBeDefined();
			expect(result.complete).toBeDefined();

			expect(readByQuerySpy).toHaveBeenCalledWith({
				filter: {
					id: {
						_in: files,
					},
				},
				limit: -1,
			});
		});

		test('should skip appends and call finalize (error) when archive is destroyed (aborted)', async () => {
			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: null, filename_download: 'file1.txt' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementation(
				async (key) => ({ id: key, folder: null, filename_download: `${key}.txt` }) as File,
			);

			const service = new AssetsService({
				schema: mockSchema,
			});

			const result = await service.zipFiles(['file1']);

			mockArchiver.destroyed = true;

			await result.complete();

			expect(mockArchiver.append).not.toHaveBeenCalled();
			expect(mockArchiver.finalize).toHaveBeenCalled();
		});
	});

	describe('zipFolder', () => {
		const mockSchema = {
			collections: {},
			relations: [],
		} as SchemaOverview;

		let mockDriver: Partial<Driver>;
		let mockArchiver: Partial<Archiver>;
		let mockStorage: Partial<StorageManager>;

		// Common setup
		beforeEach(() => {
			vi.resetAllMocks();

			mockArchiver = Object.assign(new EventEmitter(), {
				append: vi.fn(),
				finalize: vi.fn().mockResolvedValue(undefined),
				destroyed: false,
			}) as unknown as Partial<Archiver>;

			mockDriver = {
				read: vi.fn().mockResolvedValue(Readable.from(['stream'])),
				exists: vi.fn().mockResolvedValue(true),
			};

			mockStorage = {
				location: vi.fn(() => mockDriver as Driver),
			};

			vi.mocked(getStorage).mockResolvedValue(mockStorage as StorageManager);
			vi.mocked(archiver).mockReturnValue(mockArchiver as unknown as Archiver);
		});

		test('should zip folder with files', async () => {
			const folderId = 'root-id';

			const filesServiceReadByQuery = vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: folderId, filename_download: 'file1.txt' },
				{ id: 'file2', folder: folderId, filename_download: 'file2.txt' },
			] as File[]);

			vi.spyOn(FoldersService.prototype, 'buildTree').mockResolvedValue(new Map([['root-id', 'root']]));

			vi.spyOn(FilesService.prototype, 'readOne').mockImplementation(
				async (key) => ({ id: key, folder: null, filename_download: `${key}.txt` }) as File,
			);

			const service = new AssetsService({
				schema: mockSchema,
			});

			const result = await service.zipFolder(folderId);

			await result.complete();

			expect(result.archive).toBeDefined();
			expect(result.complete).toBeDefined();
			expect(result.metadata.name).toBe('root');

			expect(filesServiceReadByQuery).toHaveBeenCalledWith({
				filter: {
					folder: {
						_in: [folderId],
					},
				},
				limit: -1,
			});
		});

		test('should produce metadata.name safe for Content-Disposition header', async () => {
			const folderId = 'special-id';

			vi.spyOn(FilesService.prototype, 'readByQuery').mockResolvedValue([
				{ id: 'file1', folder: folderId, filename_download: 'file1.txt' },
			] as File[]);

			vi.spyOn(FilesService.prototype, 'readOne').mockResolvedValue({
				id: 'file1',
				storage: 'local',
				filename_disk: 'file1.txt',
				filename_download: 'file1.txt',
				modified_on: '2025-01-01T00:00:00.000Z',
				type: 'text/plain',
			} as File);

			vi.spyOn(FoldersService.prototype, 'buildTree').mockResolvedValue(
				new Map([['special-id', 'folder with "quotes" & ünïcödé']]),
			);

			const service = new AssetsService({
				schema: mockSchema,
			});

			const result = await service.zipFolder(folderId);

			const folderName = `folder-${result.metadata.name}-test.zip`;

			// contentDisposition should handle special characters without throwing
			const header = contentDisposition(folderName, { type: 'attachment' });
			expect(header).toContain('attachment');
			expect(header).toContain('filename');
		});
	});
});
