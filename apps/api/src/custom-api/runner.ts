// Backoffice (spec 042, FR-020..FR-025, FR-037, research R9, measured M-1..M-3, M-8..M-12): the select of a GET
// endpoint, run in a transaction the database keeps read-only, wrapped to cap the rows, with a statement timeout and a
// cancel when the caller leaves. A pure module on Knex, tested without HTTP.
import type { Knex } from 'knex';
import { withoutTrailingSemicolon } from './checks.js';
import type { CustomApiVendor } from './enabled.js';
import { splitArrays } from './params.js';

/** FR-027: a test run returns at most 20 rows. */
export const TEST_ROW_LIMIT = 20;

const CODE = /^[A-Za-z0-9_]{1,40}$/;

/** A failed statement: the database error (for the log and the test run) and its filtered code (the only part a caller of `/api/*` sees). */
export class CustomApiRunError extends Error {
	constructor(
		readonly databaseCode: string,
		override readonly cause: unknown,
	) {
		super(cause instanceof Error ? cause.message : String(cause));
	}
}

/** R9: the error's `code` when it looks like one, else ERROR, as `errorCode` of status.ts. */
export function databaseCode(error: unknown): string {
	const code = (error as { code?: unknown } | null | undefined)?.code;
	return typeof code === 'string' && CODE.test(code) ? code : 'ERROR';
}

/** FR-021: -1 and larger numbers come down to QUERY_LIMIT_MAX when it is set, like /items; null = no limit. */
export function effectiveLimit(rowLimit: number, env: Record<string, unknown>): number | null {
	const max = Number(env['QUERY_LIMIT_MAX']);
	const hasMax = env['QUERY_LIMIT_MAX'] !== undefined && max >= 0 && Number.isFinite(max);

	if (rowLimit === -1) return hasMax ? max : null;
	return hasMax ? Math.min(rowLimit, max) : rowLimit;
}

export interface SelectRun {
	sql: string;
	/** The checked values, `current_user`, `current_role`; arrays are split here (M-10). */
	bindings: Record<string, unknown>;
	limit: number | null;
	/** Seconds; -1 = no timeout. */
	timeout: number;
	signal?: AbortSignal;
}

/**
 * The rows of the select. Throws CustomApiRunError for any database error, `TIMEOUT` as its code when the statement
 * ran out of time. Postgres and MySQL: a READ ONLY transaction (M-1). SQLite, where Knex's readOnly does not block a
 * write (M-8): `PRAGMA query_only` on the transaction's connection, set off again before the connection goes back to
 * the pool; a connection where that fails is thrown away.
 */
export async function runSelect(
	knex: Knex,
	vendor: CustomApiVendor,
	run: SelectRun,
): Promise<Record<string, unknown>[]> {
	const split = splitArrays(withoutTrailingSemicolon(run.sql), run.bindings);
	// M-9: new lines around the SQL of the admin, or a trailing `--` comment would swallow the closing parenthesis.
	const wrapped = `select * from (\n${split.sql}\n) as t` + (run.limit === null ? '' : ' limit :__limit');
	const bindings = run.limit === null ? split.bindings : { ...split.bindings, __limit: run.limit };
	const ms = run.timeout === -1 ? null : run.timeout * 1000;

	let timedOut = false;
	let cancelled = false;

	try {
		return await knex.transaction(
			async (trx) => {
				const conn: any = await trx.client.acquireConnection();

				const cancel = () => {
					cancelled = true;
					if (vendor === 'sqlite') conn.interrupt();
					else void knex.client.cancelQuery(conn).catch(() => undefined);
				};

				if (run.signal?.aborted) throw new Error('The caller left before the statement ran');
				run.signal?.addEventListener('abort', cancel, { once: true });

				let timer: NodeJS.Timeout | undefined;

				try {
					if (vendor === 'postgres' && ms !== null) {
						await trx.raw("select set_config('statement_timeout', ?, true)", [String(ms)]);
					}

					if (vendor === 'sqlite') await trx.raw('PRAGMA query_only = ON');

					try {
						let query = trx.raw(wrapped, bindings);
						// M-2: without the extended protocol a statement with no binding may carry several commands.
						if (vendor === 'postgres') query = query.options({ queryMode: 'extended' });
						if (vendor === 'mysql' && ms !== null) query = query.timeout(ms, { cancel: true });

						if (vendor === 'sqlite' && ms !== null) {
							timer = setTimeout(() => {
								timedOut = true;
								conn.interrupt();
							}, ms);
						}

						return rowsOf(vendor, await query);
					} finally {
						clearTimeout(timer);

						if (vendor === 'sqlite') {
							await trx.raw('PRAGMA query_only = OFF').catch((error: unknown) => {
								conn.__knex__disposed = error;
							});
						}
					}
				} finally {
					run.signal?.removeEventListener('abort', cancel);
				}
			},
			vendor === 'sqlite' ? undefined : { readOnly: true },
		);
	} catch (error) {
		const name = (error as { name?: unknown })?.name;
		const pgTimeout = vendor === 'postgres' && databaseCode(error) === '57014' && !cancelled;
		throw new CustomApiRunError(
			timedOut || pgTimeout || name === 'KnexTimeoutError' ? 'TIMEOUT' : databaseCode(error),
			error,
		);
	}
}

export function rowsOf(vendor: CustomApiVendor, result: any): Record<string, unknown>[] {
	if (vendor === 'postgres') return result.rows;
	if (vendor === 'mysql') return result[0];
	return result;
}
