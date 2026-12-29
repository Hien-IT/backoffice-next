// Ported from DR: api/src/services/files.ts
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { PassThrough as PassThroughStream, Transform as TransformStream } from 'node:stream';
import zlib from 'node:zlib';
import path from 'path';
import url from 'url';
import { useEnv } from '@backoffice/env';
import {
	ContentTooLargeError,
	ForbiddenError,
	InternalServerError,
	InvalidPayloadError,
	ServiceUnavailableError,
} from '@backoffice/errors';
import formatTitle from '@backoffice/format-title';
import type {
	AbstractServiceOptions,
	BusboyFileStream,
	File,
	MutationOptions,
	PrimaryKey,
	Query,
	QueryOptions,
} from '@backoffice/types';
import { toArray, toBoolean } from '@backoffice/utils';
import type { AxiosResponse } from 'axios';
import encodeURL from 'encodeurl';
import { clone, cloneDeep } from 'lodash-es';
import { extension } from 'mime-types';
import { minimatch } from 'minimatch';
import { RESUMABLE_UPLOADS } from '../constants.js';
import emitter from '../emitter.js';
import { useLogger } from '../logger/index.js';
import { validateAccess } from '../permissions/modules/validate-access/validate-access.js';
import { getAxios } from '../request/index.js';
import { getStorage } from '../storage/index.js';
import { afterCommit, hasToWait } from '../utils/after-commit.js';
import { transaction } from '../utils/transaction.js';
import {
	assertNoImageName,
	assertStorageLocation,
	assertStoragePath,
	assertUniqueFilename,
	storageLocations,
	toStoragePath,
} from './files/lib/assert-storage-target.js';
import { extractMetadata } from './files/lib/extract-metadata.js';
import { deleteObject, hasObject, listImages } from './files/lib/file-objects.js';
import { ItemsService } from './items.service.js';

const env = useEnv();
const logger = useLogger();

export class FilesService extends ItemsService<File> {
	constructor(options: AbstractServiceOptions) {
		super('directus_files', options);
	}

	/**
	 * Upload a single new file to the configured storage adapter
	 */
	async uploadOne(
		stream: BusboyFileStream | Readable,
		data: Partial<File>,
		primaryKey?: PrimaryKey,
		opts?: MutationOptions,
	): Promise<PrimaryKey> {
		const storage = await getStorage();

		let existingFile: Record<string, any> | null = null;

		// If the payload contains a primary key, we'll check if the file already exists
		if (primaryKey !== undefined) {
			// If the file you're uploading already exists, we'll consider this upload a replace so we'll fetch the existing file's folder and filename_download
			existingFile =
				(await this.knex
					.select('folder', 'filename_download', 'filename_disk', 'title', 'description', 'metadata', 'storage')
					.from('directus_files')
					.where({ id: primaryKey })
					.first()) ?? null;
		}

		// Merge the existing file's folder and filename_download with the new payload
		const payload = {
			storage: toArray(env['STORAGE_LOCATIONS'] as string)[0]!,
			...(existingFile ?? {}),
			...clone(data),
		};

		// Backoffice (D-258): also the path of an existing row, which may be older than this check. A name such as `/` is
		// none, and the default name takes its place.
		if (payload.filename_disk) payload.filename_disk = toStoragePath(payload.filename_disk);
		assertStorageLocation(payload.storage);
		if (payload.filename_disk) assertStoragePath(payload.filename_disk, payload.storage);

		const disk = storage.location(payload.storage);

		// If no folder is specified, we'll use the default folder from the settings if it exists
		if ('folder' in payload === false) {
			const settings = await this.knex.select('storage_default_folder').from('directus_settings').first();

			if (settings?.storage_default_folder) {
				payload.folder = settings.storage_default_folder;
			}
		}

		// Is this file a replacement? if the file data already exists and we have a primary key
		const isReplacement = existingFile !== null && primaryKey !== undefined;

		const fileExtension =
			path.extname(payload.filename_download ?? '') || (payload.type && '.' + extension(payload.type)) || '';

		// If this is a new file upload, we need to generate a new primary key and DB record
		if (isReplacement === false || primaryKey === undefined) {
			const createOptions: MutationOptions = { emitEvents: false };

			// Backoffice (D-258): the name made below of a key the client chose, another row may have it
			if (payload.id && !payload.filename_disk) {
				try {
					await assertUniqueFilename(this.knex, payload.id + fileExtension);
				} catch (err: any) {
					// Defer the error to be thrown until after permission checks
					createOptions.preMutationError = err;
				}
			}

			primaryKey = await this.createOne(payload, createOptions);
		}

		const filenameDisk = primaryKey + (fileExtension || '');

		// The filename_disk is the FINAL filename on disk
		payload.filename_disk ||= filenameDisk;

		// If the filename_disk extension doesn't match the new mimetype, update it
		if (isReplacement === true && path.extname(payload.filename_disk!) !== fileExtension) {
			payload.filename_disk = filenameDisk;
		}

		// Temp filename is used for replacements. Backoffice (D-271): two at the same time do not share it
		const tempFilenameDisk = `temp_${randomUUID()}_${filenameDisk}`;

		if (!payload.type) {
			payload.type = 'application/octet-stream';
		}

		// Used to clean up if something goes wrong
		const cleanUp = async () => {
			try {
				if (isReplacement === true) {
					// If this is a replacement that failed, we need to delete the temp file
					await disk.delete(tempFilenameDisk);
				} else {
					// If this is a new file that failed
					// delete the DB record
					await super.deleteMany([primaryKey!]);

					// delete the final file
					await disk.delete(payload.filename_disk!);
				}
			} catch (err: any) {
				if (isReplacement === true) {
					logger.warn(`Couldn't delete temp file ${tempFilenameDisk}`);
				} else {
					logger.warn(`Couldn't delete file ${payload.filename_disk}`);
				}

				logger.warn(err);
			}
		};

		try {
			// If this is a replacement, we'll write the file to a temp location first to ensure we don't overwrite the existing file if something goes wrong
			if (isReplacement === true) {
				await disk.write(tempFilenameDisk, stream, payload.type);
			} else {
				// If this is a new file upload, we'll write the file to the final location
				await disk.write(payload.filename_disk, stream, payload.type);
			}

			// Check if the file was truncated (if the stream ended early) and throw limit error if it was
			if ('truncated' in stream && stream.truncated === true) {
				throw new ContentTooLargeError();
			}
		} catch (err: any) {
			logger.warn(`Couldn't save file ${payload.filename_disk}`);
			logger.warn(err);

			await cleanUp();

			if (err instanceof ContentTooLargeError) {
				throw err;
			} else if (err?.code && ['EROFS', 'EACCES', 'EPERM'].includes(err.code)) {
				throw new InternalServerError();
			} else {
				throw new ServiceUnavailableError({ service: 'files', reason: `Couldn't save file ${payload.filename_disk}` });
			}
		}

		// If the file is a replacement, we need to update the DB record with the new payload, upgrade the temp file, and delete the old files
		if (isReplacement === true) {
			try {
				await this.updateOne(primaryKey, payload, { emitEvents: false });

				// Upgrade the temp file to the final filename. Backoffice (D-271): DR deletes the old file before that, so an
				// error in between, or the same replacement sent twice at once, leaves no content at all
				await disk.move(tempFilenameDisk, payload.filename_disk);

				// delete the thumbnails to ensure they're generated fresh
				const images = await listImages(disk, { id: primaryKey as string, filename_disk: payload.filename_disk });
				for (const image of images) await deleteObject(disk, image);
			} catch (err: any) {
				await cleanUp();
				throw err;
			}
		}

		const { size } = await storage.location(payload.storage).stat(payload.filename_disk);
		payload.filesize = size;

		const metadata = await extractMetadata(payload.storage, payload as Parameters<typeof extractMetadata>[1]);

		payload.uploaded_on = new Date().toISOString();

		// We do this in a service without accountability. Even if you don't have update permissions to the file,
		// we still want to be able to set the extracted values from the file on create
		const sudoFilesItemsService = new ItemsService('directus_files', {
			knex: this.knex,
			schema: this.schema,
		});

		await sudoFilesItemsService.updateOne(primaryKey, { ...payload, ...metadata }, { emitEvents: false });

		if (opts?.emitEvents !== false) {
			emitter.emitAction(
				'files.upload',
				{
					payload,
					key: primaryKey,
					collection: this.collection,
				},
				{
					database: this.knex,
					schema: this.schema,
					accountability: this.accountability,
				},
			);
		}

		return primaryKey;
	}

	/**
	 * Extract metadata from a buffer's content
	 */

	/**
	 * Import a single file from an external URL
	 */
	async importOne(
		importURL: string,
		body: Partial<File>,
		options: { filterMimeType?: string[] } = {},
	): Promise<PrimaryKey> {
		if (this.accountability) {
			await validateAccess(
				{
					accountability: this.accountability,
					action: 'create',
					collection: 'directus_files',
				},
				{
					knex: this.knex,
					schema: this.schema,
				},
			);
		}

		let fileResponse;

		try {
			const axios = await getAxios();

			fileResponse = await axios.get<Readable>(encodeURL(importURL), {
				responseType: 'stream',
				decompress: false,
			});
		} catch (error: any) {
			logger.warn(`Couldn't fetch file from URL "${importURL}"${error.message ? `: ${error.message}` : ''}`);
			logger.trace(error);

			throw new ServiceUnavailableError({
				service: 'external-file',
				reason: `Couldn't fetch file from URL "${importURL}"`,
			});
		}

		try {
			const parsedURL = url.parse(fileResponse.request.res.responseUrl);
			const filename = decodeURI(path.basename(parsedURL.pathname as string));

			const mimeType = fileResponse.headers['content-type']?.split(';')[0]?.trim() || 'application/octet-stream';

			// Check against global MIME type allow list from env
			const globalAllowedPatterns = toArray(env['FILES_MIME_TYPE_ALLOW_LIST'] as string | string[]);
			const globalMimeTypeAllowed = globalAllowedPatterns.some((pattern) => minimatch(mimeType, pattern));

			if (globalMimeTypeAllowed === false) {
				throw new InvalidPayloadError({
					reason: `File content type "${mimeType}" is not allowed for upload by your global file type restrictions`,
				});
			}

			const { filterMimeType } = options;

			// Check against interface-level MIME type restrictions if provided
			if (filterMimeType && filterMimeType.length > 0) {
				const interfaceMimeTypeAllowed = filterMimeType.some((pattern: string) => minimatch(mimeType, pattern));

				if (interfaceMimeTypeAllowed === false) {
					throw new InvalidPayloadError({
						reason: `File content type "${mimeType}" is not allowed for upload by this field's file type restrictions`,
					});
				}
			}

			const payload = {
				filename_download: filename,
				type: mimeType,
				title: formatTitle(filename),
				...(body || {}),
			};

			return await this.uploadOne(decompressResponse(fileResponse.data, fileResponse.headers), payload, payload.id);
		} catch (error) {
			// Nothing reads the body of a refused import, and it holds its connection open (DR 12 #28076)
			fileResponse.data.destroy();
			throw error;
		}
	}

	/**
	 * Create a file
	 */
	override async createOne(data: Partial<File>, opts: MutationOptions = {}): Promise<PrimaryKey> {
		if (!data.type) {
			throw new InvalidPayloadError({ reason: `"type" is required` });
		}

		if (data.filename_disk) data.filename_disk = toStoragePath(data.filename_disk);

		try {
			if (data.storage !== undefined) assertStorageLocation(data.storage);

			if (data.filename_disk) {
				// Without a storage the row is refused, unless a preset of the caller's permission names one
				const locations = data.storage === undefined ? storageLocations() : [data.storage];

				for (const location of locations) assertStoragePath(data.filename_disk, location);
				assertNoImageName(data.filename_disk);
				await assertUniqueFilename(this.knex, data.filename_disk);
			}
		} catch (err: any) {
			// Defer the error to be thrown until after permission checks
			opts.preMutationError = err;
		}

		const key = await super.createOne(data, opts);
		return key;
	}

	/**
	 * Update many files
	 */
	override async updateMany(
		keys: PrimaryKey[],
		data: Partial<File>,
		opts: MutationOptions = {},
	): Promise<PrimaryKey[]> {
		// Fetch existing records to have data prior to change, dont require read permissions.
		const sudoFilesItemsService = new FilesService({
			knex: this.knex,
			schema: this.schema,
		});

		if (keys.length === 1 && data.filename_disk) {
			data.filename_disk = toStoragePath(data.filename_disk);

			const updatedFiles: Map<PrimaryKey, File> = new Map();

			const changedFiles = await sudoFilesItemsService.readMany(keys, {
				fields: ['id', 'storage', 'filename_disk'],
			});

			for (const file of changedFiles) {
				updatedFiles.set(file.id, file);
			}

			try {
				await this.assertNoUploadInProgress(keys);

				if (data.storage !== undefined) {
					assertStorageLocation(data.storage);
					assertStoragePath(data.filename_disk, data.storage);
				}

				// The file is moved inside the location it is in now, also when the row gets another one
				assertStoragePath(data.filename_disk, changedFiles[0]?.storage);
				// A file that has such a name since before the check may keep it
				const isNewName = toStoragePath(changedFiles[0]?.filename_disk ?? '') !== data.filename_disk;
				if (isNewName) assertNoImageName(data.filename_disk);
				await assertUniqueFilename(this.knex, data.filename_disk, keys[0]);
			} catch (err: any) {
				// Defer the error to be thrown until after permission checks
				opts.preMutationError = err;
			}

			for (const key of keys) {
				// Transaction per file to ensure we only rollback changes related to that file on error
				await transaction(this.knex, async (trx) => {
					const filesItemService = new ItemsService(this.collection, {
						knex: trx,
						schema: this.schema,
						accountability: this.accountability,
					});

					await filesItemService.updateMany([key], data, opts);

					// if filename is present and was updated rename files it was changed
					await this.changeStorage(async () => {
						if (!data.filename_disk) return;

						const storage = await getStorage();
						const file = updatedFiles.get(key);

						if (!file || !file.filename_disk) return;

						// For backwards compatibility it must be resolved first to ensure consistent path
						const existingFilePath = toStoragePath(file.filename_disk);

						if (existingFilePath === data.filename_disk) return;

						const disk = storage.location(file['storage']);

						const updatedFilePath = toStoragePath(data.filename_disk);

						const remoteFileExists = await disk.exists(data.filename_disk);

						const exists = await hasObject(disk, file.filename_disk);

						/**
						 * If the remote file exists, repoint the primary asset to it (i.e. db update only).
						 * If the remote file does not exist, move the primary asset to location.
						 *
						 * NOTE
						 * - On repoint the original asset will be deleted if `FILES_DELETE_ORIGINAL_ON_MOVE` is true.
						 * - Any associated generated assets are deleted.
						 */
						if (exists && !remoteFileExists) {
							await disk.move(file.filename_disk, updatedFilePath);
						} else if (exists && toBoolean(env['FILES_DELETE_ORIGINAL_ON_MOVE']) === true) {
							await deleteObject(disk, file.filename_disk);
						}

						try {
							for (const image of await listImages(disk, file)) await deleteObject(disk, image);
						} catch (err: any) {
							// Backoffice (D-271): DR fails here, which gives the row its old name back while the file has moved
							if (!exists) throw err;
							logger.warn(`Couldn't delete the generated assets of file ${file.filename_disk}`);
							logger.warn(err);
						}
					});
				});
			}

			return keys;
		}

		if (keys.length > 1 && data.filename_disk) {
			// Defer the error to be thrown until after permission checks
			opts.preMutationError = new InvalidPayloadError({
				reason: '"filename_disk" cannot be modified in bulk operations',
			});
		} else if (data.storage !== undefined) {
			// Backoffice (D-258): the rows point at their old paths in the new location, no file is moved
			try {
				assertStorageLocation(data.storage);
				await this.assertNoUploadInProgress(keys);

				const files = await sudoFilesItemsService.readMany(keys, { fields: ['filename_disk'], limit: -1 });
				for (const file of files) if (file.filename_disk) assertStoragePath(file.filename_disk, data.storage);
			} catch (err: any) {
				// Defer the error to be thrown until after permission checks
				opts.preMutationError = err;
			}
		}

		await super.updateMany(keys, data, opts);

		return keys;
	}

	/**
	 * Delete multiple files
	 */
	override async deleteMany(keys: PrimaryKey[], opts?: MutationOptions): Promise<PrimaryKey[]> {
		const storage = await getStorage();

		const sudoFilesItemsService = new FilesService({
			knex: this.knex,
			schema: this.schema,
		});

		const files = await sudoFilesItemsService.readMany(keys, { fields: ['id', 'storage', 'filename_disk'], limit: -1 });

		await super.deleteMany(keys, opts);

		await this.changeStorage(async () => {
			let failure: unknown;

			for (const file of files) {
				// Backoffice: DR stops at the first row without an object or with an unknown location, and the objects of the
				// rows after it stay
				if (!file['filename_disk']) continue;

				try {
					const disk = storage.location(file['storage']);

					// Delete file + thumbnails
					if (await hasObject(disk, file['filename_disk'])) await deleteObject(disk, file['filename_disk']);
					for (const image of await listImages(disk, file)) await deleteObject(disk, image);
				} catch (error) {
					failure ??= error;
				}
			}

			if (failure) throw failure;
		});

		return keys;
	}

	/**
	 * Backoffice (D-264, spec 009): the storage has no rollback. For a step of a blocking flow and for a version that is
	 * only read, the rows may still go back, so the storage waits for the commit; an error of it is only logged then.
	 */
	private changeStorage(work: () => Promise<void>): Promise<void> {
		return hasToWait(this.knex) ? afterCommit(this.knex, work) : work();
	}

	/** Backoffice (D-258): readByQuery leaves out a row whose TUS upload is not finished, so the checks would miss it. */
	private async assertNoUploadInProgress(keys: PrimaryKey[]): Promise<void> {
		if (RESUMABLE_UPLOADS.ENABLED !== true) return;

		const row = await this.knex.select('id').from('directus_files').whereIn('id', keys).whereNotNull('tus_id').first();
		if (row) throw new ForbiddenError();
	}

	override async readByQuery(query: Query, opts?: QueryOptions | undefined) {
		const filteredQuery = cloneDeep(query);

		if (RESUMABLE_UPLOADS.ENABLED === true) {
			const filterPartialUploads = { tus_id: { _null: true } };

			if (!filteredQuery.filter) {
				filteredQuery.filter = filterPartialUploads;
			} else if ('_and' in filteredQuery.filter && Array.isArray(filteredQuery.filter['_and'])) {
				filteredQuery.filter['_and'].push(filterPartialUploads);
			} else {
				filteredQuery.filter = {
					_and: [filteredQuery.filter, filterPartialUploads],
				};
			}
		}

		return super.readByQuery(filteredQuery, opts);
	}
}

function decompressResponse(stream: Readable, headers: AxiosResponse['headers']) {
	const contentEncoding = (headers['content-encoding'] || '').toLowerCase();

	if (!['gzip', 'deflate', 'br'].includes(contentEncoding)) {
		return stream;
	}

	let isEmpty = true;

	const checker = new TransformStream({
		transform(data, _encoding, callback) {
			if (isEmpty === false) {
				callback(null, data);
				return;
			}

			isEmpty = false;

			handleContentEncoding(data);

			callback(null, data);
		},

		flush(callback) {
			callback();
		},
	});

	const finalStream = new PassThroughStream({
		autoDestroy: false,
		destroy(error, callback) {
			stream.destroy();

			callback(error);
		},
	});

	stream.pipe(checker);

	return finalStream;

	function handleContentEncoding(data: any) {
		let decompressStream;

		if (contentEncoding === 'br') {
			decompressStream = zlib.createBrotliDecompress();
		} else if (contentEncoding === 'deflate' && isDeflateAlgorithm(data)) {
			decompressStream = zlib.createInflateRaw();
		} else {
			decompressStream = zlib.createUnzip();
		}

		decompressStream.once('error', (error) => {
			if (isEmpty && !stream.readable) {
				finalStream.end();
				return;
			}

			finalStream.destroy(error);
		});

		checker.pipe(decompressStream).pipe(finalStream);
	}

	function isDeflateAlgorithm(data: any) {
		const DEFLATE_ALGORITHM_HEADER = 0x08;

		return data.length > 0 && (data[0] & DEFLATE_ALGORITHM_HEADER) === 0;
	}
}
