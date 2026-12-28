import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import knex from 'knex';
import { createTracker, MockClient } from 'knex-mock-client';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { validateAccess } from '../modules/validate-access/validate-access.js';
import { validateTargetAccess } from './validate-target-access.js';

vi.mock('../modules/validate-access/validate-access.js', () => ({ validateAccess: vi.fn() }));

const db = knex({ client: MockClient });
const tracker = createTracker(db);
const posts = { primary: 'id', fields: { id: { field: 'id', type: 'integer' } } };
const context = { knex: db, schema: { collections: { posts }, relations: [] } } as any;
const accountability = { user: 'u', admin: false } as any;

const validate = (data: Record<string, unknown>, caller = accountability) =>
	validateTargetAccess(
		{ accountability: caller, action: 'share', table: 'directus_shares', keys: ['s1', 's2'], data },
		context,
	);

const checked = () =>
	vi.mocked(validateAccess).mock.calls.map(([call]) => [call.action, call.collection, call.primaryKeys]);

afterEach(() => {
	tracker.reset();
	vi.clearAllMocks();
});

describe('validateTargetAccess', () => {
	test('the author never changes, not even for an internal call', async () => {
		await expect(validate({ user_created: 'admin' })).rejects.toBeInstanceOf(InvalidPayloadError);
		await expect(validate({ user_created: null }, null)).rejects.toBeInstanceOf(InvalidPayloadError);
	});

	test('nothing to check without a new item, without an accountability or for an admin', async () => {
		await validate({ name: 'x' });
		await validate({ collection: 'posts', item: '1' }, null);
		await validate({ collection: 'posts', item: 'one' }, { ...accountability, admin: true });

		expect(validateAccess).not.toHaveBeenCalled();
		expect(tracker.history.select).toHaveLength(0);
	});

	test('both parts given: no read of the rows', async () => {
		await validate({ collection: 'posts', item: '7' });

		expect(checked()).toEqual([['share', 'posts', ['7']]]);
		expect(tracker.history.select).toHaveLength(0);
	});

	test('one part given: the other one of each row, one check per collection', async () => {
		const rows = [
			{ collection: 'posts', item: '1' },
			{ collection: 'pages', item: '9' },
		];

		tracker.on.select('directus_shares').response(rows);
		await validate({ item: '5' });
		expect(checked()).toEqual([
			['share', 'posts', ['5']],
			['share', 'pages', ['5']],
		]);

		vi.clearAllMocks();
		await validate({ collection: 'news' });
		expect(checked()).toEqual([['share', 'news', ['1', '9']]]);
	});

	test('the error of the check stops the update, a key of the wrong type does before the database', async () => {
		vi.mocked(validateAccess).mockRejectedValueOnce(new ForbiddenError());
		await expect(validate({ collection: 'posts', item: '7' })).rejects.toBeInstanceOf(ForbiddenError);

		vi.clearAllMocks();
		await expect(validate({ collection: 'posts', item: 'one' })).rejects.toBeInstanceOf(ForbiddenError);
		expect(validateAccess).not.toHaveBeenCalled();
	});
});
