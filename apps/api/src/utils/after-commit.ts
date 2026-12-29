// Backoffice (D-264, spec 009): work next to a transaction that its owner may still take back. A step of a blocking flow
// writes in the transaction of the item that started the flow, which on SQLite also holds the only connection.
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Knex } from 'knex';
import { useLogger } from '../logger/index.js';

const provisional = new AsyncLocalStorage<true>();
const queues = new WeakMap<Knex, Promise<void>>();

/** Runs `write`, whose rows may go away again once the services have written them. */
export function writeProvisionally<T>(write: () => Promise<T>): Promise<T> {
	return provisional.run(true, write);
}

/**
 * Does a change outside the database have to wait for the commit of `knex`? In a provisional write it does, and after one
 * too: an earlier change of the same transaction that waits comes first.
 */
export function hasToWait(knex: Knex): boolean {
	return knex.isTransaction === true && (!!provisional.getStore() || queues.has(outermost(knex as Knex.Transaction)));
}

/**
 * Runs `work` once the rows are final: outside a transaction at once, else after the outermost commit, in the order the
 * works came; never after a rollback. knex reports a commit for `trx.rollback()` without an error, so give it one.
 */
export async function afterCommit(knex: Knex, work: () => Promise<void>): Promise<void> {
	if (!knex.isTransaction) return work();

	const trx = knex as Knex.Transaction;
	const root = outermost(trx);
	const committed = isCommitted(trx);

	const queue = (queues.get(root) ?? Promise.resolve()).then(async () => {
		try {
			if (await committed) await work();
		} catch (error) {
			useLogger().error(error);
		}
	});

	queues.set(root, queue);
}

/** Runs `work` when the outermost transaction ends, whichever way. */
export function afterEnd(trx: Knex.Transaction, work: () => Promise<void>): void {
	const run = () => work().catch((error) => useLogger().error(error));
	outermost(trx).executionPromise.then(run, run);
}

function outermost(trx: Knex.Transaction): Knex.Transaction {
	return trx.parentTransaction ? outermost(trx.parentTransaction) : trx;
}

async function isCommitted(trx: Knex.Transaction): Promise<boolean> {
	try {
		await trx.executionPromise;
	} catch {
		return false;
	}

	return trx.parentTransaction ? isCommitted(trx.parentTransaction) : true;
}
