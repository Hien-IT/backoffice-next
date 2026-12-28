// Ported from DR: api/src/operations/item-create/index.test.ts
import { afterEach, expect, test, vi } from 'vitest';
import { ItemsService } from '../../services/items.service.js';
import { getService } from '../../utils/get-service.js';
import config from './index.js';

vi.mock('../../services/items.service.js', () => {
	const ItemsService = vi.fn();
	ItemsService.prototype.createMany = vi.fn();
	return { ItemsService };
});

vi.mock('../../utils/get-service.js', { spy: true });
vi.mock('../../database/index.js', () => ({ default: vi.fn(), getDatabaseClient: vi.fn() }));

vi.mock('../../utils/get-accountability-for-role.js', () => ({
	getAccountabilityForRole: vi.fn((role: string | null, _context) => Promise.resolve(role)),
}));

const testCollection = 'test';
const testId = '00000000-0000-0000-0000-000000000000';
const testAccountability = { user: testId, role: testId };

const getSchema = vi.fn().mockResolvedValue({});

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
		{ collection: testCollection, permissions } as any,
		{ accountability: testAccountability, getSchema } as any,
	);

	expect(vi.mocked(ItemsService)).toHaveBeenCalledWith(
		testCollection,
		expect.objectContaining({ schema: {}, accountability: expected, knex: undefined }),
	);
});

test.each([
	{ payload: null, expected: null },
	{ payload: { test: 'test' }, expected: [{ test: 'test' }] },
])('payload $payload should be passed as $expected', async ({ payload, expected }) => {
	await config.handler(
		{ collection: testCollection, payload } as any,
		{ accountability: testAccountability, getSchema } as any,
	);

	if (expected) {
		expect(vi.mocked(ItemsService).prototype.createMany).toHaveBeenCalledWith(expected, expect.anything());
	} else {
		expect(vi.mocked(ItemsService).prototype.createMany).not.toHaveBeenCalled();
	}
});

test('a system collection goes through its own service (Backoffice, D-264)', async () => {
	await config.handler(
		{ collection: 'directus_presets', payload: { bookmark: 'a' } } as any,
		{ accountability: testAccountability, getSchema } as any,
	);

	expect(getService).toHaveBeenCalledWith(
		'directus_presets',
		expect.objectContaining({ schema: {}, accountability: testAccountability }),
		{ allowGenericSystemCollections: true },
	);
});

test('a comment without an author is written as DR 11 does, one with an author through CommentsService (D-264)', async () => {
	const options = { collection: 'directus_comments', payload: { comment: 'hi' } };
	const run = (accountability: unknown) => config.handler(options as any, { accountability, getSchema } as any);

	await run(null);
	await run({ user: null, admin: true });
	expect(getService).not.toHaveBeenCalled();
	expect(vi.mocked(ItemsService).prototype.createMany).toHaveBeenCalledTimes(2);

	await run(testAccountability);
	expect(getService).toHaveBeenCalledWith('directus_comments', expect.anything(), expect.anything());
});

test('should emit events when true', async () => {
	await config.handler(
		{ collection: testCollection, payload: {}, emitEvents: true } as any,
		{ accountability: testAccountability, getSchema } as any,
	);

	expect(vi.mocked(ItemsService).prototype.createMany).toHaveBeenCalledWith([{}], { emitEvents: true });
});

test.each([undefined, false])('should not emit events when %s', async (emitEvents) => {
	await config.handler(
		{ collection: testCollection, payload: {}, emitEvents } as any,
		{ accountability: testAccountability, getSchema } as any,
	);

	expect(vi.mocked(ItemsService).prototype.createMany).toHaveBeenCalledWith([{}], { emitEvents: false });
});
