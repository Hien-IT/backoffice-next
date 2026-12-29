// Ported from DR: api/src/operations/item-update/index.test.ts
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ItemsService } from '../../services/items.service.js';
import { getService } from '../../utils/get-service.js';
import config from './index.js';

vi.mock('../../services/items.service.js', () => {
	const ItemsService = vi.fn();
	ItemsService.prototype.updateByQuery = vi.fn();
	ItemsService.prototype.updateOne = vi.fn();
	ItemsService.prototype.updateMany = vi.fn();
	return { ItemsService };
});

vi.mock('../../utils/get-service.js', { spy: true });
vi.mock('../../database/index.js', () => ({ default: vi.fn(), getDatabaseClient: vi.fn() }));

vi.mock('../../utils/get-accountability-for-role.js', () => ({
	getAccountabilityForRole: vi.fn((role: string | null, _context) => Promise.resolve(role)),
}));

const testCollection = 'test';
const testPayload = {};
const testId = '00000000-0000-0000-0000-000000000000';
const testAccountability = { user: testId, role: testId };

const getSchema = vi.fn().mockResolvedValue({ collections: {} });

describe('Operations / Item Update', () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	test.each([
		{ permissions: undefined, expected: testAccountability },
		{ permissions: '$trigger', expected: testAccountability },
		{ permissions: '$full', expected: 'system' },
		{ permissions: '$public', expected: null },
		{ permissions: 'test', expected: 'test' },
	])('accountability for permissions "$permissions" should be $expected', async ({ permissions, expected }) => {
		await config.handler(
			{ collection: testCollection, payload: testPayload, permissions } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService)).toHaveBeenCalledWith(
			testCollection,
			expect.objectContaining({ schema: { collections: {} }, accountability: expected, knex: undefined }),
		);
	});

	test('should return null when payload is not defined', async () => {
		const result = await config.handler(
			{ collection: testCollection } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(result).toBe(null);
		expect(vi.mocked(ItemsService).prototype.updateByQuery).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateOne).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateMany).not.toHaveBeenCalled();
	});

	// Backoffice (D-263): DR 11 updates every item here
	test.each([
		{},
		{ key: null },
		{ key: '' },
		{ key: [] },
		{ query: {} },
		{ query: '{}' },
		{ key: [], query: null },
		{ key: '', query: {} },
	])('should update nothing when neither a key nor a query names an item: $key, $query', async (options) => {
		const result = await config.handler(
			{ collection: testCollection, payload: { title: 'x' }, ...options } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(result).toBe(null);
		expect(vi.mocked(ItemsService).prototype.updateByQuery).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateOne).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateMany).not.toHaveBeenCalled();
	});

	test('a singleton has one item and no key to give (Backoffice, D-263)', async () => {
		getSchema.mockResolvedValueOnce({ collections: { [testCollection]: { singleton: true } } });

		await config.handler(
			{ collection: testCollection, payload: testPayload } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).toHaveBeenCalledWith({}, testPayload, expect.anything());
	});

	test('the key 0 is a key (Backoffice, D-263)', async () => {
		await config.handler(
			{ collection: testCollection, payload: testPayload, key: 0 } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateOne).toHaveBeenCalledWith(0, testPayload, expect.anything());
		expect(vi.mocked(ItemsService).prototype.updateByQuery).not.toHaveBeenCalled();
	});

	test('a system collection goes through its own service (Backoffice, D-264)', async () => {
		await config.handler(
			{ collection: 'directus_users', payload: testPayload, query: { limit: 1 } } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(getService).toHaveBeenCalledWith(
			'directus_users',
			expect.objectContaining({ schema: { collections: {} }, accountability: testAccountability }),
			{ allowGenericSystemCollections: true },
		);
	});

	test.each([undefined, []])('should call updateByQuery with correct query when key is $payload', async (key) => {
		const query = { limit: -1 };

		await config.handler(
			{ collection: testCollection, payload: testPayload, query, key } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).toHaveBeenCalledWith(query, testPayload, expect.anything());
		expect(vi.mocked(ItemsService).prototype.updateOne).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateMany).not.toHaveBeenCalled();
	});

	test('should emit events for updateByQuery when true', async () => {
		const query = { limit: -1 };

		await config.handler(
			{ collection: testCollection, payload: testPayload, query, emitEvents: true } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).toHaveBeenCalledWith(query, testPayload, {
			emitEvents: true,
		});
	});

	test.each([undefined, false])('should not emit events for updateByQuery when %s', async (emitEvents) => {
		const query = { limit: -1 };

		await config.handler(
			{ collection: testCollection, payload: testPayload, query, emitEvents } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).toHaveBeenCalledWith(query, testPayload, {
			emitEvents: false,
		});
	});

	test.each([1, [1]])('should call updateOne when key is $payload', async (key) => {
		await config.handler(
			{ collection: testCollection, payload: testPayload, key } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateOne).toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateMany).not.toHaveBeenCalled();
	});

	test('should emit events for updateOne when true', async () => {
		const key = 1;

		await config.handler(
			{ collection: testCollection, payload: testPayload, key, emitEvents: true } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateOne).toHaveBeenCalledWith(key, testPayload, { emitEvents: true });
	});

	test.each([undefined, false])('should not emit events for updateOne when %s', async (emitEvents) => {
		const key = 1;

		await config.handler(
			{ collection: testCollection, payload: testPayload, key: key, emitEvents } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateOne).toHaveBeenCalledWith(key, testPayload, { emitEvents: false });
	});

	test('should call updateMany when key is an array with more than one item', async () => {
		await config.handler(
			{ collection: testCollection, payload: testPayload, key: [1, 2, 3] } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateByQuery).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateOne).not.toHaveBeenCalled();
		expect(vi.mocked(ItemsService).prototype.updateMany).toHaveBeenCalled();
	});

	test('should emit events for updateMany when true', async () => {
		const keys = [1, 2, 3];

		await config.handler(
			{ collection: testCollection, payload: testPayload, key: keys, emitEvents: true } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateMany).toHaveBeenCalledWith(keys, testPayload, { emitEvents: true });
	});

	test.each([undefined, false])('should not emit events for updateMany when %s', async (emitEvents) => {
		const keys = [1, 2, 3];

		await config.handler(
			{ collection: testCollection, payload: testPayload, key: keys, emitEvents } as any,
			{ accountability: testAccountability, getSchema } as any,
		);

		expect(vi.mocked(ItemsService).prototype.updateMany).toHaveBeenCalledWith(keys, testPayload, { emitEvents: false });
	});
});
