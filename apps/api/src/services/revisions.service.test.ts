// Backoffice: no test in DR. RevisionsService.revert (spec FR-020; the route is POST /utils/revert of feature 010)
// and the defaults of its writes.
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import { SchemaBuilder } from '@backoffice/schema-builder';
import type { Item } from '@backoffice/types';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { getService } from '../utils/get-service.js';
import { ItemsService } from './items.service.js';
import { RevisionsService } from './revisions.service.js';
import { UsersService } from './users.service.js';

vi.mock('./items.service.js', async () => {
	const { mockItemsService } = await import('../test-utils/services/items-service.js');
	return mockItemsService();
});

vi.mock('../database/index.js', () => ({ default: vi.fn(), getDatabaseClient: vi.fn() }));
vi.mock('../utils/get-service.js', { spy: true });

const schema = new SchemaBuilder()
	.collection('posts', (c) => {
		c.field('id').id();
		c.field('title').string();
		c.field('secret')
			.string()
			.options({ special: ['conceal'] });
		c.field('pin')
			.string()
			.options({ special: ['hash'] });
		c.field('date_updated')
			.timestamp()
			.options({ special: ['date-updated'] });
		c.field('user_updated')
			.uuid()
			.options({ special: ['user-updated'] });
	})
	.build();

const accountability = { user: 'u1', role: null, roles: [], admin: false, app: true, ip: null } as any;
const service = () => new RevisionsService({ schema, accountability });

afterEach(() => {
	vi.clearAllMocks();
});

describe('revert writes the fields that differ, through the service of the collection (D-266)', () => {
	const revert = async (collection: string, data: Item, current: Item) => {
		vi.mocked(ItemsService.prototype.readOne)
			.mockResolvedValueOnce({ collection, item: '7', data })
			.mockResolvedValueOnce(current);

		await service().revert(5);
	};

	test('as the caller, with the fields of the snapshot that changed since', async () => {
		await revert(
			'posts',
			{ id: 7, title: 'old', tags: ['a', 'b'], meta: { x: 1 }, author: 'u1' },
			{ id: 7, title: 'new', tags: ['a', 'b'], meta: { x: 1 }, author: 'u2' },
		);

		expect(vi.mocked(ItemsService.prototype.readOne).mock.calls).toEqual([[5], ['7']]);

		expect(getService).toHaveBeenCalledWith(
			'posts',
			{ accountability, schema, knex: undefined },
			{ allowGenericSystemCollections: true },
		);

		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', { title: 'old', author: 'u1' });
	});

	test('not a masked or hashed value, nor what the update sets itself', async () => {
		await revert(
			'posts',
			{ title: 'old', secret: '**********', pin: '$argon2id$', date_updated: '2026-01-01', user_updated: 'u1' },
			{ title: 'new', secret: null, pin: null, date_updated: '2026-02-02', user_updated: 'u2' },
		);

		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', { title: 'old' });
	});

	test('nothing when nothing else differs', async () => {
		await revert('posts', { title: 'same', secret: '**********' }, { title: 'same', secret: null });

		expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();
	});

	test('a user without the lock end, which UsersService refuses (spec 038, D-222.4)', async () => {
		const update = vi.spyOn(UsersService.prototype, 'updateOne').mockResolvedValueOnce('7');

		await revert(
			'directus_users',
			{ first_name: 'A', bo_locked_until: null },
			{ first_name: 'B', bo_locked_until: '2026-01-01T00:00:00Z' },
		);

		expect(update).toHaveBeenCalledWith('7', { first_name: 'A' });
	});
});

test('a revision that is not there is Forbidden, one without data is an invalid payload', async () => {
	vi.mocked(ItemsService.prototype.readOne).mockResolvedValueOnce(undefined);
	await expect(service().revert(5)).rejects.toBeInstanceOf(ForbiddenError);

	vi.mocked(ItemsService.prototype.readOne).mockResolvedValueOnce({ collection: 'posts', item: '1', data: null });
	const error = await service()
		.revert(5)
		.catch((e: unknown) => e);
	expect(error).toBeInstanceOf(InvalidPayloadError);
	expect(error).toMatchObject({ extensions: { reason: `Revision doesn't contain data to revert to` } });
	expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();
});

test('writes skip the cache purge and the batch limits unless the caller says otherwise', async () => {
	await service().createOne({ collection: 'posts' });
	await service().createMany([{ collection: 'posts' }], { autoPurgeCache: false, bypassLimits: false });
	await service().updateOne(1, { data: null });
	await service().updateMany([1], { data: null }, { bypassLimits: false });

	expect(ItemsService.prototype.createOne).toHaveBeenCalledWith(expect.anything(), {
		autoPurgeCache: false,
		bypassLimits: true,
	});
	expect(ItemsService.prototype.createMany).toHaveBeenCalledWith(expect.anything(), {
		autoPurgeCache: false,
		bypassLimits: false,
	});
	expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith(1, expect.anything(), {
		autoPurgeCache: false,
		bypassLimits: true,
	});
	expect(ItemsService.prototype.updateMany).toHaveBeenCalledWith([1], expect.anything(), {
		autoPurgeCache: false,
		bypassLimits: false,
	});
});
