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
		c.field('body').text();
		c.field('author').uuid();
		c.field('tags').json();
		c.field('meta').json();
		c.field('price').decimal();
		c.field('views').bigInteger();
		c.field('published').dateTime();
		c.field('blob').string();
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
	.collection('directus_users', (c) => {
		c.field('id').uuid().primary();
		c.field('first_name').string();
		c.field('bo_locked_until').timestamp();
	})
	.collection('directus_versions', (c) => {
		c.field('id').uuid().primary();
		c.field('key').string();
		c.field('delta').json();
	})
	.collection('directus_translations', (c) => {
		c.field('id').uuid().primary();
		c.field('key').string();
		c.field('language').string();
	})
	.collection('directus_comments', (c) => {
		c.field('id').uuid().primary();
		c.field('comment').text();
	})
	.build();

// A column of an introspected table
schema.collections['posts']!.fields['blob']!.type = 'binary';

const accountability = { user: 'u1', role: null, roles: [], admin: false, app: true, ip: null } as any;
const service = () => new RevisionsService({ schema, accountability });

afterEach(() => {
	vi.clearAllMocks();
});

describe('revert writes the fields that differ, through the service of the collection (D-266)', () => {
	/** `stored`: the item in the database; `readable`: what the caller may read of it. */
	const revert = async (collection: string, data: Item, stored: Item, readable: Item = {}) => {
		vi.mocked(ItemsService.prototype.readOne)
			.mockResolvedValueOnce({ collection, item: '7', data })
			.mockResolvedValueOnce(readable)
			.mockResolvedValueOnce(stored);

		await service().revert(5);
	};

	test('as the caller, with the fields of the snapshot that changed since', async () => {
		await revert(
			'posts',
			{ id: 7, title: 'old', tags: ['a', 'b'], meta: { x: 1 }, author: 'u1' },
			{ id: 7, title: 'new', tags: ['a', 'b'], meta: { x: 1 }, author: 'u2' },
		);

		expect(vi.mocked(ItemsService.prototype.readOne).mock.calls).toEqual([
			[5],
			['7', undefined, { emitEvents: false }],
			// By name: `*` leaves the hidden fields out
			['7', { fields: ['id', 'id', 'title', 'tags', 'meta', 'author'] }, { emitEvents: false }],
		]);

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

	test('told by the stored item, also for a field the caller reads as null', async () => {
		await revert('posts', { title: 'same', body: null }, { title: 'same', body: 'new' }, { body: null });

		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', { body: null });
	});

	test('not a binary value, whose JSON cannot be written back', async () => {
		await revert(
			'posts',
			{ blob: { type: 'Buffer', data: [1] }, title: 'old' },
			{ blob: Buffer.from('b'), title: 'new' },
		);
		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', { title: 'old' });
	});

	test('a comment needs a login, as in PATCH /comments (D-261)', async () => {
		vi.mocked(ItemsService.prototype.readOne)
			.mockResolvedValueOnce({ collection: 'directus_comments', item: 'c1', data: { comment: 'old' } })
			.mockResolvedValueOnce({})
			.mockResolvedValueOnce({ comment: 'new' });

		const anonymous = new RevisionsService({ schema, accountability: { ...accountability, user: null } });
		await expect(anonymous.revert(5)).rejects.toBeInstanceOf(ForbiddenError);
		expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();
	});

	test('nothing for an item the caller cannot read', async () => {
		vi.mocked(ItemsService.prototype.readOne)
			.mockResolvedValueOnce({ collection: 'posts', item: '7', data: { title: 'old' } })
			.mockRejectedValueOnce(new ForbiddenError());

		await expect(service().revert(5)).rejects.toBeInstanceOf(ForbiddenError);
		expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();
	});

	test.each([
		['directus_versions', { key: 'a', delta: { x: 1 } }],
		['directus_translations', { key: 'a', language: 'en-US' }],
	])('%s with a plain ItemsService', async (collection, data) => {
		await revert(collection, data, {});

		expect(getService).not.toHaveBeenCalled();
		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', data);
	});

	test('a value in the form it was sent in is no change, 0 and null differ', async () => {
		await revert('posts', { price: '10.25', views: 12, title: 5 }, { price: '10.25000', views: '12', title: '5' });
		expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();

		await revert('posts', { price: 0, title: '01' }, { price: null, title: '1' });
		expect(ItemsService.prototype.updateOne).toHaveBeenCalledWith('7', { price: 0, title: '01' });

		await revert('posts', { published: '2026-01-02T03:04:05.000Z' }, { published: new Date('2026-01-02T03:04:05Z') });
		expect(ItemsService.prototype.updateOne).toHaveBeenCalledOnce();

		// One number for JS
		const [old, current] = ['1234567890123456789', '1234567890123456790'];
		await revert('posts', { views: old, price: 100 }, { views: current, price: '10.00000' });
		expect(ItemsService.prototype.updateOne).toHaveBeenLastCalledWith('7', { views: old, price: 100 });
	});

	test('nothing for a field that is gone, nor the mask of one that is not concealed any more', async () => {
		await revert('posts', { gone: 'x', title: '**********' }, { title: 'readable now' });

		expect(ItemsService.prototype.updateOne).not.toHaveBeenCalled();
	});

	test('a row of a Backoffice table is refused: its own route casts it and clears the caches', async () => {
		await expect(revert('backoffice_permissions', { fields: ['a'] }, {})).rejects.toBeInstanceOf(InvalidPayloadError);
		vi.mocked(ItemsService.prototype.readOne).mockReset();

		// A collection an admin made may have the prefix
		await expect(revert('backoffice_news', {}, {})).resolves.toBeUndefined();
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
