import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { validateAccess } from '../modules/validate-access/validate-access.js';
import { prepareTargetCheck } from './prepare-target-check.js';

vi.mock('../modules/validate-access/validate-access.js', () => ({ validateAccess: vi.fn() }));

const posts = { primary: 'id', fields: { id: { field: 'id', type: 'integer' } } };
const accountability = { user: 'u1', admin: false } as any;
let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });

	await db.schema.createTable('directus_shares', (t) => {
		for (const name of ['id', 'collection', 'item', 'user_created', 'name']) t.string(name);
	});

	await db('directus_shares').insert([
		{ id: 's1', collection: 'posts', item: '1', user_created: 'u1' },
		{ id: 's2', collection: 'pages', item: '9', user_created: 'u2' },
	]);
});

afterEach(async () => {
	vi.clearAllMocks();
	await db.destroy();
});

const prepare = (data: Record<string, unknown>, keys: string[], caller = accountability) =>
	prepareTargetCheck({ accountability: caller, action: 'share', table: 'directus_shares', keys, data }, {
		knex: db,
		schema: { collections: { posts }, relations: [] },
	} as any);

/** As ItemsService does it: the first check, the write, the second check. */
async function update(data: Record<string, unknown>, keys = ['s1'], caller = accountability) {
	const { preMutationError, onUpdated } = await prepare(data, keys, caller);
	if (preMutationError) throw preMutationError;
	await db('directus_shares').update(data).whereIn('id', keys);
	await onUpdated?.(db);
}

const checked = () =>
	vi.mocked(validateAccess).mock.calls.map(([call]) => [call.action, call.collection, call.primaryKeys]);

describe('prepareTargetCheck', () => {
	test('the author never changes, not for an admin or for server code either; the same one sent back is no change', async () => {
		for (const caller of [accountability, { ...accountability, admin: true }, null]) {
			await update({ user_created: 'u1', name: 'x' }, ['s1'], caller);
			await expect(update({ user_created: 'u3' }, ['s1'], caller)).rejects.toBeInstanceOf(InvalidPayloadError);
		}

		await expect(update({ user_created: null })).rejects.toBeInstanceOf(InvalidPayloadError);
		expect((await db('directus_shares').where({ id: 's1' }).first()).user_created).toBe('u1');
	});

	test('a target sent back unchanged needs no access, the item may be gone (the DR app always sends it)', async () => {
		await update({ collection: 'posts', item: '1', name: 'x' });
		await update({ collection: 'posts', item: 1 });
		expect(validateAccess).not.toHaveBeenCalled();
	});

	test('nothing to check for other fields, without an accountability or for an admin', async () => {
		expect(await prepare({ name: 'x' }, ['s1'])).toEqual({});
		await update({ item: 'one' }, ['s1'], null);
		await update({ item: 'two' }, ['s1'], { ...accountability, admin: true });
		expect(validateAccess).not.toHaveBeenCalled();
	});

	test('the new item of each row, one check per collection', async () => {
		await prepare({ item: '5' }, ['s1', 's2']);
		expect(checked()).toEqual([
			['share', 'posts', ['5']],
			['share', 'pages', ['5']],
		]);

		vi.clearAllMocks();
		await prepare({ collection: 'news' }, ['s1', 's2']);
		expect(checked()).toEqual([['share', 'news', ['1', '9']]]);
	});

	// A flow goes on after a refused step in the same transaction, so nothing may be written before the refusal
	test('a refusal comes before the write; a key of the wrong type does before the database', async () => {
		vi.mocked(validateAccess).mockRejectedValueOnce(new ForbiddenError());
		const { preMutationError } = await prepare({ item: '7' }, ['s1']);
		expect(preMutationError).toBeInstanceOf(ForbiddenError);

		vi.clearAllMocks();
		await expect(update({ item: 'one' })).rejects.toBeInstanceOf(ForbiddenError);
		expect(validateAccess).not.toHaveBeenCalled();
	});

	test('two updates at once: the later one is checked again with what the first one wrote', async () => {
		const [collection, item] = await Promise.all([
			prepare({ collection: 'pages' }, ['s1']),
			prepare({ item: '7' }, ['s1']),
		]);

		vi.clearAllMocks();
		await db('directus_shares').update({ collection: 'pages' }).where({ id: 's1' });
		await collection.onUpdated!(db);
		await db('directus_shares').update({ item: '7' }).where({ id: 's1' });
		await item.onUpdated!(db);

		expect(checked()).toEqual([
			['share', 'pages', ['1']],
			['share', 'pages', ['7']],
		]);
	});
});
