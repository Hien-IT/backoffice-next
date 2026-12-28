// Ported from DR: api/src/services/items.test.ts
import { SchemaBuilder } from '@backoffice/schema-builder';
import { UserIntegrityCheckFlag } from '@backoffice/types';
import knex, { type Knex } from 'knex';
import { createTracker, MockClient, Tracker } from 'knex-mock-client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, type MockedFunction, test, vi } from 'vitest';
import { getDatabaseClient } from '../database/index.js';
import { validateUserCountIntegrity } from '../utils/validate-user-count-integrity.js';
import { handleVersion } from '../utils/versioning/handle-version.js';
import { ActivityService, ItemsService, RevisionsService } from './index.js';

vi.mock('../database/index', () => ({
	default: vi.fn(),
	getDatabaseClient: vi.fn().mockReturnValue('postgres'),
}));

vi.mock('../utils/validate-user-count-integrity.js');
vi.mock('../utils/versioning/handle-version.js', { spy: true });

const schema = new SchemaBuilder()
	.collection('test', (c) => {
		c.field('id').id();
	})
	.collection('directus_versions', (c) => {
		c.field('id').id();
		c.field('item').string();
		c.field('collection').string();
		c.field('key').string();
	})
	.build();

describe('Integration Tests', () => {
	let db: MockedFunction<Knex>;
	let tracker: Tracker;

	beforeAll(async () => {
		db = vi.mocked(knex.default({ client: MockClient }));
		tracker = createTracker(db);
	});

	beforeEach(() => {
		tracker.on.any('test').response({});
	});

	afterEach(() => {
		tracker.reset();
	});

	describe('Services / Items', () => {
		let service: ItemsService;

		beforeEach(() => {
			service = new ItemsService('test', {
				knex: db,
				schema,
			});
		});

		afterEach(() => {
			vi.clearAllMocks();
		});

		describe('read with version "test"', () => {
			test('on readOne', async () => {
				vi.mocked(handleVersion).mockReturnValueOnce(new Promise((resolve) => resolve([{ id: 1 }])));

				await service.readOne(1, { version: 'test' });

				expect(handleVersion).toHaveBeenCalled();
			});

			test('on readSingleton', async () => {
				vi.mocked(handleVersion).mockReturnValueOnce(new Promise((resolve) => resolve([{ id: 1 }])));

				vi.spyOn(db, 'select').mockReturnValueOnce({
					from: () => ({
						first: async () => ({ id: 1 }),
					}),
				} as any);

				await service.readSingleton({ version: 'test' });

				expect(handleVersion).toHaveBeenCalled();
			});
		});

		describe('read with version "main"', () => {
			test('on readOne', async () => {
				service.readByQuery = vi.fn(async () => [{ id: 1 }]);

				await service.readOne(1, { version: 'main' });

				expect(handleVersion).not.toHaveBeenCalled();
			});

			test('on readSingleton', async () => {
				service.readByQuery = vi.fn(async () => [{ id: 1 }]);

				await service.readSingleton({ version: 'main' });

				expect(handleVersion).not.toHaveBeenCalled();
			});
		});

		describe('createOne', () => {
			it('should validate user count if requested', async () => {
				await service.createOne({}, { userIntegrityCheckFlags: UserIntegrityCheckFlag.All });

				expect(validateUserCountIntegrity).toHaveBeenCalled();
			});

			it('should use includeTriggerModifications for MS SQL', async () => {
				vi.mocked(getDatabaseClient).mockReturnValue('mssql');

				const mockReturning = vi.fn().mockResolvedValue([{ id: 1 }]);

				const mockQuery = {
					insert: vi.fn().mockReturnThis(),
					into: vi.fn().mockReturnThis(),
					returning: mockReturning,
				};

				const transactionSpy = vi.spyOn(db, 'transaction').mockImplementation(async (callback) => {
					const trx = { ...db, ...mockQuery };
					return await callback(trx as any);
				});

				await service.createOne({ name: 'Test' });

				expect(mockReturning).toHaveBeenCalledWith('id', { includeTriggerModifications: true });

				transactionSpy.mockRestore();
			});

			it('should not use includeTriggerModifications for non-MS SQL', async () => {
				vi.mocked(getDatabaseClient).mockReturnValue('postgres');

				const mockReturning = vi.fn().mockResolvedValue([{ id: 1 }]);

				const mockQuery = {
					insert: vi.fn().mockReturnThis(),
					into: vi.fn().mockReturnThis(),
					returning: mockReturning,
				};

				const transactionSpy = vi.spyOn(db, 'transaction').mockImplementation(async (callback) => {
					const trx = { ...db, ...mockQuery };
					return await callback(trx as any);
				});

				await service.createOne({ name: 'Test' });

				expect(mockReturning).toHaveBeenCalledWith('id', undefined);

				transactionSpy.mockRestore();
			});
		});

		describe('createMany', () => {
			it('should validate user count if requested', async () => {
				await service.createMany([{}], { userIntegrityCheckFlags: UserIntegrityCheckFlag.All });

				expect(validateUserCountIntegrity).toHaveBeenCalled();
			});
		});

		describe('updateBatch', () => {
			it('should validate user count if requested', async () => {
				await service.updateBatch([{ id: 1 }], { userIntegrityCheckFlags: UserIntegrityCheckFlag.All });

				expect(validateUserCountIntegrity).toHaveBeenCalled();
			});
		});

		describe('getKeysByQuery', () => {
			it("reads the keys through the caller's own service, so its read permission applies (D-229)", async () => {
				const read = vi.spyOn(service, 'readByQuery').mockResolvedValue([{ id: 1 }, { id: null }]);

				await expect(service.getKeysByQuery({ filter: { id: { _gt: 0 } } })).resolves.toEqual([1]);
				expect(read).toHaveBeenCalledWith({ filter: { id: { _gt: 0 } }, fields: ['id'] });
			});

			it('reads the keys of a cascade (bypassKeysReadCheck) without accountability, like DR 11 (D-229)', async () => {
				const readers: (ItemsService | undefined)[] = [];

				const read = vi.spyOn(ItemsService.prototype, 'readByQuery').mockImplementation(async function (
					this: ItemsService,
				) {
					readers.push(this);
					return [{ id: 2 }];
				});

				await expect(
					service.getKeysByQuery({ filter: { id: { _eq: 2 } } }, { bypassKeysReadCheck: true }),
				).resolves.toEqual([2]);

				expect(readers).toHaveLength(1);
				expect(readers[0]).not.toBe(service);
				expect(readers[0]!.accountability).toBeNull();
				read.mockRestore();
			});
		});

		describe('updateMany', () => {
			it('should validate user count if requested', async () => {
				await service.updateMany([1], {}, { userIntegrityCheckFlags: UserIntegrityCheckFlag.All });

				expect(validateUserCountIntegrity).toHaveBeenCalled();
			});
		});

		describe('updateMany revisions (Backoffice, D-268)', () => {
			const bulkSchema = new SchemaBuilder()
				.collection('numbers', (c) => {
					c.field('id').id();
					c.field('title').string();
				})
				.collection('uuids', (c) => {
					c.field('id').uuid().primary();
					c.field('title').string();
				})
				.build();

			for (const collection of Object.values(bulkSchema.collections)) collection.accountability = 'all';

			async function revisionsOf(collection: string, keys: (string | number)[], rows: any[]) {
				vi.spyOn(ActivityService.prototype, 'createMany').mockResolvedValueOnce(keys.map((_, index) => index));
				vi.spyOn(ItemsService.prototype, 'readMany').mockResolvedValueOnce(rows);
				const created = vi.spyOn(RevisionsService.prototype, 'createMany').mockResolvedValueOnce([]);
				tracker.on.update(collection).response(keys.length);

				await new ItemsService(collection, {
					knex: db,
					schema: bulkSchema,
					accountability: { user: null, role: null, roles: [], admin: true, app: true, ip: null } as any,
				}).updateMany(keys, { title: 'new' });

				return created.mock.calls[0]![0].map(({ item, data }: any) => [item, data]);
			}

			it('stores the data of each item in its own revision, whatever order the database answers in', async () => {
				const rows = [1, 2, 10].map((id) => ({ id, title: `t${id}` }));

				expect(await revisionsOf('numbers', [1, 2, 10], rows)).toEqual([
					[1, { id: 1, title: 't1' }],
					[10, { id: 10, title: 't10' }],
					[2, { id: 2, title: 't2' }],
				]);

				// The key as a client sends it in the address, and an item that is gone
				expect(await revisionsOf('numbers', ['2', '3'], [rows[1]])).toEqual([
					['2', { id: 2, title: 't2' }],
					['3', null],
				]);
			});

			it('compares a uuid without case, and takes the only row for the only key', async () => {
				const [a, b] = ['aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002'];
				const rows = [b, a].map((id) => ({ id: id!.toUpperCase(), title: id }));

				expect(await revisionsOf('uuids', [a!, b!], rows)).toEqual([
					[a, rows[1]],
					[b, rows[0]],
				]);

				expect(await revisionsOf('numbers', ['01'], [{ id: 1, title: 't1' }])).toEqual([
					['01', { id: 1, title: 't1' }],
				]);
			});
		});

		describe('deleteMany', () => {
			it('should validate user count if requested', async () => {
				await service.deleteMany([1], { userIntegrityCheckFlags: UserIntegrityCheckFlag.All });

				expect(validateUserCountIntegrity).toHaveBeenCalled();
			});
		});
	});
});
