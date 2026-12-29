// Ported from DR: api/src/services/files.test.ts
import { PassThrough, Readable } from 'node:stream';
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InternalServerError, InvalidPayloadError, ServiceUnavailableError } from '@backoffice/errors';
import { Driver, StorageManager } from '@backoffice/storage';
import type { MutationOptions } from '@backoffice/types';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, test, vi } from 'vitest';
import { getAxios } from '../request/index.js';
import { getStorage } from '../storage/index.js';
import { resetEnvMock } from '../test-utils/env.js';
import { createMockKnex, resetKnexMocks } from '../test-utils/knex.js';
import { createMockDriver, createMockStorage } from '../test-utils/storage.js';
import { writeProvisionally } from '../utils/after-commit.js';
import { FilesService, ItemsService } from './index.js';

vi.mock('./items.service.js', async () => {
	const { mockItemsService } = await import('../test-utils/services/items-service.js');
	return mockItemsService();
});

const mockEnvOverrides = vi.hoisted(
	() =>
		({
			FILES_MIME_TYPE_ALLOW_LIST: '*/*',
		}) as Record<string, unknown>,
);

vi.mock('@backoffice/env', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@backoffice/env')>();
	const realEnv = actual.useEnv();

	const envWithOverrides = new Proxy(realEnv as Record<string, unknown>, {
		get(target, prop: string) {
			return prop in mockEnvOverrides ? mockEnvOverrides[prop] : target[prop];
		},
		set(_target, prop: string, value: unknown) {
			mockEnvOverrides[prop] = value;
			return true;
		},
	});

	return {
		...actual,
		useEnv: vi.fn(() => envWithOverrides),
	};
});

vi.mock('../storage/index.js');
vi.mock('./files/lib/extract-metadata.js');
vi.mock('../request/index.js');

/** What the assets service puts after the name of a file for an image it makes of it. */
const GENERATED = `__${'a1'.repeat(20)}`;

describe('Service / Files', () => {
	const { db, tracker, mockSchemaBuilder } = createMockKnex();

	beforeEach(() => {
		vi.clearAllMocks();
		resetEnvMock();
	});

	afterEach(() => {
		resetKnexMocks(tracker, mockSchemaBuilder);
	});

	describe('createOne', () => {
		let service: FilesService;

		beforeEach(() => {
			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});
		});

		test('throws InvalidPayloadError when "type" is not provided', async () => {
			try {
				await service.createOne({
					title: 'Test File',
					storage: 'local',
					filename_download: 'test_file',
				});
			} catch (err: any) {
				expect(err).toBeInstanceOf(InvalidPayloadError);
				expect(err.message).toBe('Invalid payload. "type" is required.');
			}

			expect(ItemsService.prototype.createOne).not.toHaveBeenCalled();
		});

		test('should throw ForbiddenError deferred when filename_disk is not unique', async () => {
			tracker.on
				.select('select "filename_disk" from "directus_files" where "filename_disk" = ?')
				.response([{ filename_disk: 'existing-file.jpg' }]);

			await service.createOne({
				type: 'application/octet-stream',
				filename_disk: 'existing-file.jpg',
			});

			expect(ItemsService.prototype.createOne).toHaveBeenCalledWith(
				{
					type: 'application/octet-stream',
					filename_disk: 'existing-file.jpg',
				},
				expect.objectContaining({ preMutationError: expect.any(ForbiddenError) }),
			);
		});

		// Backoffice (D-258): DR 11 checks neither
		test.each([
			['an unknown storage location', { storage: 'nowhere' }, InvalidPayloadError],
			['a path in the extensions folder', { filename_disk: 'x/../extensions/evil/index.js' }, ForbiddenError],
			['the name of an image made of a file (D-272)', { filename_disk: `./a${GENERATED}.jpg` }, ForbiddenError],
		])('defers the error of %s', async (_, data, error) => {
			mockEnvOverrides['STORAGE_LOCAL_ROOT'] = '.';

			await service.createOne({ type: 'text/plain', ...data });
			delete mockEnvOverrides['STORAGE_LOCAL_ROOT'];

			expect(ItemsService.prototype.createOne).toHaveBeenCalledWith(
				expect.anything(),
				expect.objectContaining({ preMutationError: expect.any(error) }),
			);
		});

		test('without a storage the path is checked for every location: a preset may name one (D-258)', async () => {
			mockEnvOverrides['STORAGE_LOCATIONS'] = 'local,ext';
			mockEnvOverrides['EXTENSIONS_LOCATION'] = 'ext';
			const opts: MutationOptions = {};
			tracker.on.select('directus_files').response([]);

			await service.createOne({ type: 'text/plain', filename_disk: 'extensions/a/index.js' }, opts);
			expect(opts.preMutationError).toBeInstanceOf(ForbiddenError);

			await service.createOne({ type: 'text/plain', filename_disk: 'photos/a.jpg' }, {});
			expect(ItemsService.prototype.createOne).toHaveBeenLastCalledWith(expect.anything(), {});

			delete mockEnvOverrides['EXTENSIONS_LOCATION'];
		});

		test('creates a file entry when "type" is provided', async () => {
			await service.createOne({
				title: 'Test File',
				storage: 'local',
				filename_download: 'test_file',
				type: 'application/octet-stream',
			});

			expect(ItemsService.prototype.createOne).toHaveBeenCalled();
		});

		test('should normalize filename_disk path', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			await service.createOne({
				type: 'application/octet-stream',
				filename_disk: '/folder/../new-file.jpg',
			});

			expect(ItemsService.prototype.createOne).toHaveBeenCalledWith(
				{ filename_disk: 'new-file.jpg', type: 'application/octet-stream' },
				{},
			);
		});
	});

	describe('uploadOne', () => {
		let service: FilesService;
		let superUpdateOne: MockInstance;
		let mockDriver: Driver;
		let mockStorage: StorageManager;

		let sample: {
			id: string;
			filesize: number;
		};

		beforeEach(() => {
			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			sample = {
				id: 'test-file-id-123',
				filesize: 500,
			};

			mockDriver = createMockDriver();
			mockStorage = createMockStorage(mockDriver);
			vi.mocked(getStorage).mockResolvedValue(mockStorage);

			tracker.on.select('select "storage_default_folder" from "directus_settings"').response([]);

			vi.spyOn(ItemsService.prototype, 'createOne').mockResolvedValue(sample.id);
			superUpdateOne = vi.spyOn(ItemsService.prototype, 'updateOne').mockResolvedValue(sample.id);
		});

		// Backoffice (D-258): DR 11 writes the file
		test.each([
			['an unknown storage location', { storage: 'nowhere' }, InvalidPayloadError],
			['a path in the extensions folder', { filename_disk: 'extensions/evil/index.js' }, ForbiddenError],
		])('refuses %s before anything is written', async (_, data, error) => {
			mockEnvOverrides['STORAGE_LOCAL_ROOT'] = '.';

			const upload = service.uploadOne(Readable.from('x'), {
				storage: 'local',
				filename_download: 'index.js',
				type: 'text/javascript',
				...data,
			} as any);

			await expect(upload).rejects.toBeInstanceOf(error);
			delete mockEnvOverrides['STORAGE_LOCAL_ROOT'];

			expect(mockDriver.write).not.toHaveBeenCalled();
			expect(ItemsService.prototype.createOne).not.toHaveBeenCalled();
		});

		test('the name made of an id the client chose is checked like a sent name (D-258)', async () => {
			tracker.on.select('select "folder"').response([]);
			tracker.on.select('select "filename_disk"').response([{ filename_disk: 'a1.jpg' }]);

			vi.mocked(ItemsService.prototype.createOne).mockImplementation(async (_data, opts) => {
				throw opts!.preMutationError;
			});

			const upload = service.uploadOne(
				Readable.from('x'),
				{ id: 'a1', storage: 'local', filename_download: 'b.jpg', type: 'image/jpeg' } as any,
				'a1',
			);

			await expect(upload).rejects.toBeInstanceOf(ForbiddenError);
			expect(mockDriver.write).not.toHaveBeenCalled();
		});

		// DR 11 deletes all that starts with the id, which the client may choose, and before the new content is in place: the
		// same request sent twice at once, or an error in between, left no content at all
		test('a replacement takes the place of the old content, then only the images made of that go (D-271)', async () => {
			const row = { filename_disk: 'photo.jpg', filename_download: 'a.jpg', storage: 'local', type: 'image/jpeg' };
			tracker.on.select('select "folder", "filename_download"').response([row]);
			vi.spyOn(service, 'updateOne').mockResolvedValue('abc');
			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield* ['photo.jpg', 'photo.png', 'photos.jpg', 'abc-copy.jpg', `photo${GENERATED}.jpg`];
			});

			const replace = () => service.uploadOne(Readable.from('x'), { type: 'image/jpeg' } as any, 'abc');
			await replace();

			const temporary = vi.mocked(mockDriver.write).mock.lastCall![0];
			expect(mockDriver.move).toHaveBeenCalledExactlyOnceWith(temporary, 'photo.jpg');
			expect(mockDriver.move).toHaveBeenCalledBefore(vi.mocked(mockDriver.delete));
			expect(vi.mocked(mockDriver.delete).mock.calls).toEqual([[`photo${GENERATED}.jpg`]]);

			// Two at the same time do not share it
			await replace();
			expect(vi.mocked(mockDriver.write).mock.lastCall![0]).not.toBe(temporary);
		});

		test('a file without a download name is for createOne to refuse, not a TypeError here', async () => {
			const file = { storage: 'local', filename_download: null, type: 'text/plain' };
			await expect(service.uploadOne(Readable.from('x'), file as any)).resolves.toBeDefined();
			expect(ItemsService.prototype.createOne).toHaveBeenCalled();
		});

		test('a name that is no name gives way to the default name before the checks (D-258)', async () => {
			tracker.on.select('select "folder"').response([]);
			tracker.on.select('select "filename_disk"').response([]);

			for (const filename_disk of ['/', '.', '..', '\\']) {
				const file = { id: 'a1', storage: 'local', filename_disk, filename_download: 'b.jpg', type: 'image/jpeg' };
				await service.uploadOne(Readable.from('x'), file as any, 'a1');
				expect(
					tracker.history.select.flatMap(({ bindings }) => bindings),
					filename_disk,
				).toContain('a1.jpg');
				tracker.resetHistory();
			}
		});

		test.each(['EROFS', 'EACCES', 'EPERM'])('returns 500 for %s filesystem error', async (code: any) => {
			const stream = Readable.from(Buffer.from('test content'));

			vi.mocked(mockDriver.write).mockRejectedValue(Object.assign(new Error('fs error'), { code }));

			await expect(
				service.uploadOne(stream, {
					storage: 'local',
					filename_download: 'test.txt',
					type: 'text/plain',
				} as any),
			).rejects.toBeInstanceOf(InternalServerError);
		});

		test('returns service unavailable for unknown error', async () => {
			const stream = Readable.from(Buffer.from('test content'));

			vi.mocked(mockDriver.write).mockRejectedValue(Object.assign(new Error('Error')));

			await expect(
				service.uploadOne(stream, {
					storage: 'local',
					filename_download: 'test.txt',
					type: 'text/plain',
				} as any),
			).rejects.toBeInstanceOf(ServiceUnavailableError);
		});

		test('should set the `uploaded_on` field to the current date', async () => {
			tracker.on
				.select(
					'select "folder", "filename_download", "filename_disk", "title", "description", "metadata" from "directus_files" where "id" = ?',
				)
				.response(null);

			const mockData = {
				storage: 'local',
				type: 'image/jpeg',
				filename_download: 'test.jpg',
			};

			const mockDate = new Date();

			vi.setSystemTime(mockDate);

			await service.uploadOne(new PassThrough(), mockData);

			vi.useRealTimers();

			expect(superUpdateOne).toHaveBeenCalledWith(
				sample.id,
				expect.objectContaining({
					...mockData,
					uploaded_on: mockDate.toISOString(),
				}),
				{ emitEvents: false },
			);
		});

		test('should update the `filename_disk` extension to the correct mimetype', async () => {
			tracker.on
				.select(
					'select "folder", "filename_download", "filename_disk", "title", "description", "metadata" from "directus_files" where "id" = ?',
				)
				.response(null);

			const mockDataJPG = {
				storage: 'local',
				type: 'image/jpeg',
				filename_download: 'test.jpg',
			};

			const mockDataPNG = {
				storage: 'local',
				type: 'image/png',
				filename_download: 'test.png',
			};

			const mockDate = new Date();

			vi.setSystemTime(mockDate);

			await service.uploadOne(new PassThrough(), mockDataJPG);

			expect(superUpdateOne).toHaveBeenCalledWith(
				sample.id,
				expect.objectContaining({
					...mockDataJPG,
					uploaded_on: mockDate.toISOString(),
					filename_disk: `${sample.id}.jpg`,
				}),
				{ emitEvents: false },
			);

			await service.uploadOne(new PassThrough(), mockDataPNG);

			expect(superUpdateOne).toHaveBeenCalledWith(
				sample.id,
				expect.objectContaining({
					...mockDataPNG,
					uploaded_on: mockDate.toISOString(),
					filename_disk: `${sample.id}.png`,
				}),
				{ emitEvents: false },
			);

			vi.useRealTimers();
		});

		describe('storage default behavior', () => {
			it('should default to the first STORAGE_LOCATIONS when storage is not provided', async () => {
				mockEnvOverrides['STORAGE_LOCATIONS'] = 'local,s3';

				tracker.on
					.select(
						'select "folder", "filename_download", "filename_disk", "title", "description", "metadata", "storage" from "directus_files" where "id" = ?',
					)
					.response(null);

				await service.uploadOne(new PassThrough(), {
					type: 'image/jpeg',
					filename_download: 'test.jpg',
				});

				expect(superUpdateOne).toHaveBeenCalledWith(
					sample.id,
					expect.objectContaining({
						storage: 'local',
					}),
					{ emitEvents: false },
				);
			});

			it('should use the provided storage when explicitly set', async () => {
				mockEnvOverrides['STORAGE_LOCATIONS'] = 'local,s3';

				tracker.on
					.select(
						'select "folder", "filename_download", "filename_disk", "title", "description", "metadata", "storage" from "directus_files" where "id" = ?',
					)
					.response(null);

				await service.uploadOne(new PassThrough(), {
					storage: 's3',
					type: 'image/jpeg',
					filename_download: 'test.jpg',
				});

				expect(superUpdateOne).toHaveBeenCalledWith(
					sample.id,
					expect.objectContaining({
						storage: 's3',
					}),
					{ emitEvents: false },
				);
			});

			it('should preserve the existing file storage on re-upload without storage', async () => {
				mockEnvOverrides['STORAGE_LOCATIONS'] = 'local,s3';

				tracker.on
					.select(
						'select "folder", "filename_download", "filename_disk", "title", "description", "metadata", "storage" from "directus_files" where "id" = ?',
					)
					.response({ storage: 's3', filename_disk: 'existing.jpg' });

				await service.uploadOne(
					new PassThrough(),
					{
						type: 'image/jpeg',
						filename_download: 'test.jpg',
					},
					sample.id,
				);

				expect(superUpdateOne).toHaveBeenCalledWith(
					sample.id,
					expect.objectContaining({
						storage: 's3',
					}),
					{ emitEvents: false },
				);
			});

			it('should override the existing file storage when explicitly provided', async () => {
				mockEnvOverrides['STORAGE_LOCATIONS'] = 'local,s3';

				tracker.on
					.select(
						'select "folder", "filename_download", "filename_disk", "title", "description", "metadata", "storage" from "directus_files" where "id" = ?',
					)
					.response({ storage: 's3', filename_disk: 'existing.jpg' });

				await service.uploadOne(
					new PassThrough(),
					{
						storage: 'local',
						type: 'image/jpeg',
						filename_download: 'test.jpg',
					},
					sample.id,
				);

				expect(superUpdateOne).toHaveBeenCalledWith(
					sample.id,
					expect.objectContaining({
						storage: 'local',
					}),
					{ emitEvents: false },
				);
			});

			describe('uploadOne - permanent filesystem errors', () => {
				const errorCodes = ['EROFS', 'EACCES', 'EPERM'] as const;

				it.each(errorCodes)('returns 500 for %s filesystem error', async (code: any) => {
					const stream = Readable.from(Buffer.from('test content'));

					const storage = await getStorage();
					const disk = storage.location('local');

					vi.spyOn(disk, 'write').mockRejectedValue(Object.assign(new Error('fs error'), { code }));

					await expect(
						service.uploadOne(stream, {
							storage: 'local',
							filename_download: 'test.txt',
							type: 'text/plain',
						} as any),
					).rejects.toBeInstanceOf(InternalServerError);
				});
			});
		});
	});

	describe('updateMany', () => {
		let service: FilesService;
		let mockDriver: Driver;
		let mockStorage: StorageManager;

		beforeEach(() => {
			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			mockDriver = createMockDriver();
			mockStorage = createMockStorage(mockDriver);
			vi.mocked(getStorage).mockResolvedValue(mockStorage);
		});

		test('should throw ForbiddenError deferred when filename_disk is not unique', async () => {
			tracker.on
				.select('select "filename_disk" from "directus_files" where "filename_disk" = ?')
				.response([{ filename_disk: 'existing-file.jpg' }]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			await service.updateMany([1], {
				filename_disk: 'existing-file.jpg',
			});

			expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith(
				[1],
				{ filename_disk: 'existing-file.jpg' },
				expect.objectContaining({ preMutationError: expect.any(ForbiddenError) }),
			);
		});

		// Backoffice (D-258): DR 11 checks neither
		test.each([
			['an unknown storage location', 'a.jpg', { storage: 'nowhere' }, InvalidPayloadError],
			['a new path in the extensions folder', 'a.jpg', { filename_disk: 'extensions/a.js' }, ForbiddenError],
			['a location where the present path is in it', 'extensions/a.js', { storage: 'local' }, ForbiddenError],
			['the name of an image made of a file (D-272)', 'a.jpg', { filename_disk: `b${GENERATED}.jpg` }, ForbiddenError],
		])('defers the error of %s', async (_, filename_disk, data, error) => {
			mockEnvOverrides['STORAGE_LOCAL_ROOT'] = '.';
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([{ id: 1, storage: 'local', filename_disk }]);
			tracker.on.select('directus_files').response([]);

			await service.updateMany([1], data);
			delete mockEnvOverrides['STORAGE_LOCAL_ROOT'];

			expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith(
				[1],
				data,
				expect.objectContaining({ preMutationError: expect.any(error) }),
			);
		});

		test('a file that has the name of an image since before D-272 keeps it', async () => {
			const row = { id: 1, storage: 'local', filename_disk: `b${GENERATED}.jpg` };
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([row]);
			tracker.on.select('directus_files').response([]);

			await service.updateMany([1], { filename_disk: row.filename_disk, title: 'x' });
			const { preMutationError } = vi.mocked(ItemsService.prototype.updateMany).mock.lastCall![2]!;
			expect(preMutationError).toBeUndefined();
		});

		describe('with TUS (D-258)', () => {
			beforeEach(() => void (mockEnvOverrides['TUS_ENABLED'] = true));
			afterEach(() => void delete mockEnvOverrides['TUS_ENABLED']);

			test.each([{ filename_disk: 'b.jpg' }, { storage: 'local' }])(
				'the file of an unfinished upload stays where it is: %j; a key without a row is no error',
				async (data) => {
					vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([]);
					tracker.on.select('"tus_id" is not null').responseOnce([{ id: 1 }]);
					tracker.on.select('directus_files').response([]);

					await service.updateMany([1], { ...data });
					const deferred = vi.mocked(ItemsService.prototype.updateMany).mock.lastCall![2]!;
					expect(deferred.preMutationError).toBeInstanceOf(ForbiddenError);

					await service.updateMany([1], { ...data });
					const next = vi.mocked(ItemsService.prototype.updateMany).mock.lastCall![2]!;
					expect(next.preMutationError).toBeUndefined();
				},
			);
		});

		test('should throw deferred InvalidPayloadError when filename_disk is present in bulk update', async () => {
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
				{ id: 2, storage: 'local', filename_disk: 'old-file-2.jpg' },
			]);

			await service.updateMany([1, 2], {
				filename_disk: 'existing-file.jpg',
			});

			expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith(
				[1, 2],
				{ filename_disk: 'existing-file.jpg' },
				expect.objectContaining({ preMutationError: expect.any(InvalidPayloadError) }),
			);
		});

		test('should exclude updated file from uniqueness check', async () => {
			const recordUpdatePayload = {
				id: 1,
				filename_disk: 'existing-file.jpg',
			};

			tracker.on
				.select(`select "filename_disk" from "directus_files" where "filename_disk" = ? and not "id" = ?`)
				.response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			await service.updateMany([recordUpdatePayload.id], {
				filename_disk: recordUpdatePayload.filename_disk,
			});

			expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith(
				[1],
				{ filename_disk: recordUpdatePayload.filename_disk },
				{},
			);
		});

		test('should normalize filename_disk path', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			const superUpdateMany = vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'old-file.jpg';
			});

			await service.updateMany([1], {
				filename_disk: '/folder/../new-file.jpg',
			});

			expect(superUpdateMany).toHaveBeenCalledWith([1], { filename_disk: 'new-file.jpg' }, {});
		});

		test('should move file when filename_disk changes', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{
					id: 1,
					storage: 'local',
					filename_disk: 'old-file.jpg',
				},
			]);

			vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'old-file.jpg';
			});

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).toHaveBeenCalledWith('old-file.jpg', 'new-file.jpg');
			// delete should not be called since its a move
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});

		test('should not move file when filename_disk has not changed', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'same-file.jpg' },
			]);

			const superUpdateMany = vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'same-file.jpg';
			});

			await service.updateMany([1], {
				filename_disk: 'same-file.jpg',
			});

			expect(superUpdateMany).toHaveBeenCalledWith([1], { filename_disk: 'same-file.jpg' }, {});
			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});

		test('should delete original file when remote file exists and FILES_DELETE_ORIGINAL_ON_MOVE is true', async () => {
			vi.mocked(useEnv).mockReturnValue({
				FILES_DELETE_ORIGINAL_ON_MOVE: 'true',
			});

			const { FilesService } = await import('./files.service.js');

			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.exists).mockResolvedValue(true);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'old-file.jpg';
			});

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).toHaveBeenCalledWith('old-file.jpg');
		});

		test('should not delete original file when remote file exists and FILES_DELETE_ORIGINAL_ON_MOVE is false', async () => {
			vi.mocked(useEnv).mockReturnValue({
				FILES_DELETE_ORIGINAL_ON_MOVE: 'false',
			});

			const { FilesService } = await import('./files.service.js');

			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.exists).mockResolvedValue(true);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'old-file.jpg';
			});

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});

		test('should delete generated assets (thumbnails) when moving file', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'old-file.jpg' },
			]);

			vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'old-file.jpg';
				yield `old-file${GENERATED}.jpg`;
				yield `old-file${GENERATED}.webp`;
			});

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).toHaveBeenCalledWith('old-file.jpg', 'new-file.jpg');
			expect(mockDriver.delete).toHaveBeenCalledWith(`old-file${GENERATED}.jpg`);
			expect(mockDriver.delete).toHaveBeenCalledWith(`old-file${GENERATED}.webp`);
		});

		describe('the objects of a file (D-271)', () => {
			const file = (filename_disk: string, listed: string[]) => {
				tracker.on.select('directus_files').response([]);
				vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([{ id: 1, storage: 'local', filename_disk }]);
				vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);
				vi.mocked(mockDriver.list).mockImplementation(async function* () {
					yield* listed;
				});
			};

			// DR 11 deletes all of them: who may update an own file only renamed it to `a` and then to anything
			test.each([
				['a', ['a', 'abc.jpg', 'a.jpg', 'album/b.jpg', `a${GENERATED}.jpg`], `a${GENERATED}.jpg`],
				['a', ['a', `1${GENERATED}.jpg`], `1${GENERATED}.jpg`],
				// Left by an upload through TUS at DR. `a.jpg` is the file of somebody else.
				['.\\a.jpg', ['.\\a.jpg', `.\\a${GENERATED}.jpg`], `.\\a${GENERATED}.jpg`],
			])('%s: the files of others whose name starts the same stay', async (name, listed, image) => {
				file(name, listed);

				await service.updateMany([1], { filename_disk: 'z' });
				expect(mockDriver.move).toHaveBeenCalledExactlyOnceWith(name, 'z');
				expect(vi.mocked(mockDriver.delete).mock.calls).toEqual([[image]]);

				vi.mocked(mockDriver.delete).mockClear();
				await service.deleteMany([1]);
				expect(vi.mocked(mockDriver.delete).mock.calls).toEqual([[name], [image]]);
			});

			test('a row with the name of a folder: the folder neither moves nor goes', async () => {
				file('album', ['album/b.jpg']);
				await service.updateMany([1], { filename_disk: 'z' });
				await service.deleteMany([1]);
				expect(mockDriver.move).not.toHaveBeenCalled();
				expect(mockDriver.delete).not.toHaveBeenCalled();
			});

			// DR 11 fails after the move: the row gets its old name back, the object keeps the new one
			test('a generated asset that cannot be deleted does not undo the rename', async () => {
				file('x/a.jpg', ['x/a.jpg', `a${GENERATED}.jpg`]);
				vi.mocked(mockDriver.delete).mockRejectedValue(new Error('503'));

				await expect(service.updateMany([1], { filename_disk: 'x/z.jpg' })).resolves.toEqual([1]);
				expect(mockDriver.move).toHaveBeenCalledExactlyOnceWith('x/a.jpg', 'x/z.jpg');

				// Nothing has moved: a storage that is gone, such as a volume that is not mounted
				vi.mocked(mockDriver.list).mockImplementation(() => {
					throw Object.assign(new Error(), { code: 'ENOENT' });
				});

				await expect(service.updateMany([1], { filename_disk: 'x/z.jpg' })).rejects.toThrow();
			});
		});

		test('should handle files in subdirectories', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'folder/old-file.jpg' },
			]);

			vi.spyOn(ItemsService.prototype, 'updateMany').mockResolvedValue([1]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'folder/old-file.jpg';
				yield `old-file${GENERATED}.jpg`;
			});

			await service.updateMany([1], {
				filename_disk: 'folder/new-file.jpg',
			});

			expect(mockDriver.move).toHaveBeenCalledWith('folder/old-file.jpg', 'folder/new-file.jpg');
			expect(mockDriver.delete).toHaveBeenCalledWith(`old-file${GENERATED}.jpg`);
		});

		test('should update without file operations when filename_disk is not in data', async () => {
			await service.updateMany([1], {
				title: 'Updated Title',
			});

			expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith([1], { title: 'Updated Title' }, {});
			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});

		test('should skip file operations when file record has no filename_disk', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: null },
			]);

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});

		test('should skip file operations when file record is not found in updatedFiles map', async () => {
			tracker.on.select('select "filename_disk" from "directus_files" where "filename_disk" = ?').response([]);

			await service.updateMany([1], {
				filename_disk: 'new-file.jpg',
			});

			expect(mockDriver.move).not.toHaveBeenCalled();
			expect(mockDriver.delete).not.toHaveBeenCalled();
		});
	});

	describe('deleteMany', () => {
		let service: FilesService;
		let mockDriver: Driver;

		beforeEach(() => {
			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			mockDriver = createMockDriver();
			const mockStorage = createMockStorage(mockDriver);
			vi.mocked(getStorage).mockResolvedValue(mockStorage);
		});

		test('should delete file and generated assets from storage', async () => {
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'test-file.jpg' },
			]);

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'test-file.jpg';
				yield `test-file${GENERATED}.jpg`;
				yield `test-file${GENERATED}.webp`;
			});

			await service.deleteMany([1], { emitEvents: false });

			expect(ItemsService.prototype.deleteMany).toHaveBeenCalledWith([1], { emitEvents: false });
			expect(mockDriver.delete).toHaveBeenCalledWith('test-file.jpg');
			expect(mockDriver.delete).toHaveBeenCalledWith(`test-file${GENERATED}.jpg`);
			expect(mockDriver.delete).toHaveBeenCalledWith(`test-file${GENERATED}.webp`);
		});

		// Backoffice (D-264): a step of a blocking flow; the row comes back when the write that started the flow is refused
		test('for a blocking flow the objects go after the commit', async () => {
			let commit = () => {};
			const executionPromise = new Promise<void>((resolve) => (commit = resolve));
			const knex = { isTransaction: true, executionPromise } as any;
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'a.jpg' },
			]);
			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				yield 'a.jpg';
			});

			const files = new FilesService({ knex, schema: { collections: {}, relations: [] } });
			await writeProvisionally(() => files.deleteMany([1]));
			expect(mockDriver.delete).not.toHaveBeenCalled();

			commit();
			await vi.waitFor(() => expect(mockDriver.delete).toHaveBeenCalledWith('a.jpg'));

			// Any other transaction, as the one of a batch: at once and awaited, as in DR, so an error is answered
			const batch = { isTransaction: true, executionPromise: new Promise(() => {}) } as any;
			vi.mocked(mockDriver.delete).mockClear();
			await new FilesService({ knex: batch, schema: { collections: {}, relations: [] } }).deleteMany([1]);
			expect(mockDriver.delete).toHaveBeenCalledWith('a.jpg');
		});

		test('a row without an object or with a failing storage does not keep the other objects', async () => {
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: null },
				{ id: 2, storage: 'local', filename_disk: 'broken.jpg' },
				{ id: 3, storage: 'local', filename_disk: 'c.jpg' },
			]);
			vi.mocked(mockDriver.list).mockImplementation(async function* (prefix) {
				if (prefix?.startsWith('broken')) throw new Error('storage down');
				yield prefix!;
			});

			await expect(service.deleteMany([1, 2, 3])).rejects.toThrow('storage down');
			expect(vi.mocked(mockDriver.delete).mock.calls).toEqual([['c.jpg']]);
		});

		test('should delete multiple files from storage', async () => {
			vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValue([
				{ id: 1, storage: 'local', filename_disk: 'file1.jpg' },
				{ id: 2, storage: 'local', filename_disk: 'file2.png' },
			]);

			let callCount = 0;

			vi.mocked(mockDriver.list).mockImplementation(async function* () {
				if (callCount === 0) {
					callCount++;
					yield 'file1.jpg';
				} else {
					yield 'file2.png';
				}
			});

			await service.deleteMany([1, 2]);

			expect(ItemsService.prototype.deleteMany).toHaveBeenCalledWith([1, 2], undefined);
			expect(mockDriver.delete).toHaveBeenCalledWith('file1.jpg');
			expect(mockDriver.delete).toHaveBeenCalledWith('file2.png');
		});
	});

	describe('importOne', () => {
		let service: FilesService;
		let uploadOneSpy: MockInstance;
		let mockAxiosGet: ReturnType<typeof vi.fn>;

		beforeEach(() => {
			mockEnvOverrides['FILES_MIME_TYPE_ALLOW_LIST'] = '*/*';
			mockEnvOverrides['STORAGE_LOCATIONS'] = 'local';

			service = new FilesService({
				knex: db,
				schema: { collections: {}, relations: [] },
			});

			uploadOneSpy = vi.spyOn(FilesService.prototype, 'uploadOne').mockResolvedValue('imported-file-id');

			mockAxiosGet = vi.fn().mockResolvedValue({
				headers: { 'content-type': 'image/jpeg' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/photo.jpg' } },
			});

			vi.mocked(getAxios).mockResolvedValue({ get: mockAxiosGet } as any);
		});

		test('throws InvalidPayloadError when MIME type is blocked by the global allow list', async () => {
			mockEnvOverrides['FILES_MIME_TYPE_ALLOW_LIST'] = 'image/*';

			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'application/pdf' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/file.pdf' } },
			});

			await expect(service.importOne('https://example.com/file.pdf', {})).rejects.toBeInstanceOf(InvalidPayloadError);
			expect(uploadOneSpy).not.toHaveBeenCalled();
		});

		test('closes the download when the upload is refused', async () => {
			const data = new PassThrough();
			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/jpeg' },
				data,
				request: { res: { responseUrl: 'https://example.com/photo.jpg' } },
			});
			uploadOneSpy.mockRejectedValue(new ForbiddenError());

			await expect(service.importOne('https://example.com/photo.jpg', {})).rejects.toBeInstanceOf(ForbiddenError);
			expect(data.destroyed).toBe(true);
		});

		test('succeeds when MIME type is permitted by the global allow list', async () => {
			mockEnvOverrides['FILES_MIME_TYPE_ALLOW_LIST'] = 'image/*';

			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/jpeg' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/photo.jpg' } },
			});

			await expect(service.importOne('https://example.com/photo.jpg', {})).resolves.toBe('imported-file-id');
			expect(uploadOneSpy).toHaveBeenCalled();
		});

		test('throws InvalidPayloadError when MIME type is not in filterMimeType', async () => {
			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/png' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/image.png' } },
			});

			await expect(
				service.importOne('https://example.com/image.png', {}, { filterMimeType: ['image/jpeg'] }),
			).rejects.toBeInstanceOf(InvalidPayloadError);

			expect(uploadOneSpy).not.toHaveBeenCalled();
		});

		test('destroys the body of a refused import, so its connection is released (DR 12 #28076)', async () => {
			const body = new PassThrough();

			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/png' },
				data: body,
				request: { res: { responseUrl: 'https://example.com/image.png' } },
			});

			await expect(
				service.importOne('https://example.com/image.png', {}, { filterMimeType: ['image/jpeg'] }),
			).rejects.toBeInstanceOf(InvalidPayloadError);

			expect(body.destroyed).toBe(true);
		});

		test('succeeds when MIME type matches an filterMimeType glob pattern', async () => {
			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/png' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/image.png' } },
			});

			await expect(
				service.importOne('https://example.com/image.png', {}, { filterMimeType: ['image/*'] }),
			).resolves.toBe('imported-file-id');

			expect(uploadOneSpy).toHaveBeenCalled();
		});

		test('does not restrict MIME type when filterMimeType is an empty array', async () => {
			await expect(service.importOne('https://example.com/photo.jpg', {}, { filterMimeType: [] })).resolves.toBe(
				'imported-file-id',
			);

			expect(uploadOneSpy).toHaveBeenCalled();
		});

		test('strips content-type parameters before checking MIME type', async () => {
			mockEnvOverrides['FILES_MIME_TYPE_ALLOW_LIST'] = 'image/*';

			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/jpeg; charset=utf-8' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/photo.jpg' } },
			});

			await expect(service.importOne('https://example.com/photo.jpg', {})).resolves.toBe('imported-file-id');
			expect(uploadOneSpy).toHaveBeenCalled();
		});

		test('falls back to application/octet-stream when the content-type header is absent', async () => {
			mockEnvOverrides['FILES_MIME_TYPE_ALLOW_LIST'] = 'application/octet-stream';

			mockAxiosGet.mockResolvedValue({
				headers: {},
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/file' } },
			});

			await expect(service.importOne('https://example.com/file', {})).resolves.toBe('imported-file-id');
			expect(uploadOneSpy).toHaveBeenCalled();
		});

		test('passes the stripped MIME type (without parameters) to uploadOne', async () => {
			mockAxiosGet.mockResolvedValue({
				headers: { 'content-type': 'image/jpeg; charset=utf-8' },
				data: new PassThrough(),
				request: { res: { responseUrl: 'https://example.com/photo.jpg' } },
			});

			await service.importOne('https://example.com/photo.jpg', {});

			expect(uploadOneSpy).toHaveBeenCalledWith(
				expect.anything(),
				expect.objectContaining({ type: 'image/jpeg' }),
				undefined,
			);
		});
	});
});
