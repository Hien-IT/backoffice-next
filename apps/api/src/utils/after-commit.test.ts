import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { afterCommit, afterEnd, hasToWait, writeProvisionally } from './after-commit.js';

const error = vi.hoisted(() => vi.fn());
vi.mock('../logger/index.js', () => ({ useLogger: () => ({ error }) }));

let db: Knex;
const order: string[] = [];
const work =
	(name: string, ms = 0) =>
	async () => {
		order.push(`${name} starts`);
		await new Promise((resolve) => setTimeout(resolve, ms));
		order.push(`${name} ends`);
	};
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

beforeEach(() => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	order.length = 0;
});

afterEach(() => db.destroy());

test('outside a transaction the work is awaited, with its error', async () => {
	await afterCommit(db, work('a'));
	expect(order).toEqual(['a starts', 'a ends']);

	await expect(afterCommit(db, () => Promise.reject(new Error('disk full')))).rejects.toThrow('disk full');
});

test('in a transaction the works wait for the commit and run one after the other; an error is logged', async () => {
	await db.transaction(async (trx) => {
		await afterCommit(trx, work('a', 10));
		await afterCommit(trx, () => Promise.reject(new Error('disk full')));
		await afterCommit(trx, work('b'));
		order.push('last write');
	});

	await settle();
	expect(order).toEqual(['last write', 'a starts', 'a ends', 'b starts', 'b ends']);
	expect(error).toHaveBeenCalledExactlyOnceWith(new Error('disk full'));
});

test('after a rollback the work never runs', async () => {
	const failed = db.transaction(async (trx) => {
		await afterCommit(trx, work('a'));
		throw new Error('refused');
	});

	await expect(failed).rejects.toThrow('refused');
	await settle();
	expect(order).toEqual([]);
});

// The hook of an extension may open one
test('in a nested transaction the work waits for the outermost commit, and goes away with either of the two', async () => {
	await db.transaction(async (trx) => {
		await trx.transaction((nested) => afterCommit(nested, work('kept')));

		const refused = trx.transaction(async (nested) => {
			await afterCommit(nested, work('refused'));
			throw new Error('nested');
		});

		await expect(refused).rejects.toThrow('nested');
		await settle();
		order.push('last write');
	});

	await settle();
	expect(order).toEqual(['last write', 'kept starts', 'kept ends']);

	order.length = 0;

	const failed = db.transaction(async (trx) => {
		await trx.transaction((nested) => afterCommit(nested, work('a')));
		throw new Error('refused');
	});

	await expect(failed).rejects.toThrow('refused');
	await settle();
	expect(order).toEqual([]);
});

test('afterEnd runs after a commit and after a rollback of the outermost transaction', async () => {
	await db.transaction((trx) => trx.transaction(async (nested) => afterEnd(nested, work('commit'))));
	await settle();

	await expect(
		db.transaction(async (trx) => {
			afterEnd(trx, work('rollback'));
			throw new Error('refused');
		}),
	).rejects.toThrow('refused');

	await settle();
	expect(order).toEqual(['commit starts', 'commit ends', 'rollback starts', 'rollback ends']);
});

test('hasToWait: in a provisional write, and after one that left work to the commit', async () => {
	await db.transaction(async (trx) => {
		expect(hasToWait(trx)).toBe(false);
		await writeProvisionally(async () => expect([hasToWait(trx), hasToWait(db)]).toEqual([true, false]));
		expect(hasToWait(trx)).toBe(false);

		// The same file may be changed by a step of the flow and then by the request
		await writeProvisionally(() => afterCommit(trx, work('step')));
		expect(hasToWait(trx)).toBe(true);
		await trx.transaction(async (nested) => expect(hasToWait(nested)).toBe(true));
	});

	await db.transaction(async (trx) => expect(hasToWait(trx)).toBe(false));
});
