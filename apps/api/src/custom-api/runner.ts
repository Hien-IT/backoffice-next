// Backoffice (spec 042, FR-020..FR-037, research R9, R13, measured M-1..M-12): the select of a GET endpoint, run in a
// transaction the database keeps read-only and wrapped to cap the rows, and the steps of a POST or PATCH endpoint in
// one transaction; both with a statement timeout and a cancel when the caller leaves. A pure module on Knex, tested
// without HTTP.
import { createError, isBackofficeError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { firstKeyword, withoutTrailingSemicolon } from './checks.js';
import type { CustomApiVendor } from './enabled.js';
import { splitArrays } from './params.js';
import type { EndpointStep } from './types.js';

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

type Exec = (sql: string, bindings: Record<string, unknown>) => Promise<any>;

/**
 * One transaction with a statement timeout and a cancel when the caller leaves; `work` runs its statements through
 * `exec`. Throws CustomApiRunError for any database error: `TIMEOUT` when a statement ran out of time, `CLIENT_CLOSED`
 * when the caller left. Errors of `work` itself (DR errors such as a rejected step) pass unchanged.
 * Read-only on Postgres and MySQL: a READ ONLY transaction (M-1). On SQLite, where Knex's readOnly does not block a write
 * (M-8): `PRAGMA query_only` on the transaction's connection, set off again before the connection goes back to the
 * pool; a connection where that fails is thrown away.
 */
async function inTransaction<T>(
	knex: Knex,
	vendor: CustomApiVendor,
	options: { readOnly: boolean; timeout: number; signal?: AbortSignal | undefined },
	work: (exec: Exec) => Promise<T>,
): Promise<T> {
	const ms = options.timeout === -1 ? null : options.timeout * 1000;
	const queryOnly = vendor === 'sqlite' && options.readOnly;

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

				if (options.signal?.aborted) {
					cancelled = true;
					throw new Error('The caller left before the statement ran');
				}

				options.signal?.addEventListener('abort', cancel, { once: true });

				try {
					// A local setting: it holds for every statement of this transaction only (M-3).
					if (vendor === 'postgres' && ms !== null) {
						await trx.raw("select set_config('statement_timeout', ?, true)", [String(ms)]);
					}

					if (queryOnly) await trx.raw('PRAGMA query_only = ON');

					try {
						return await work(async (sql, bindings) => {
							let query = trx.raw(sql, bindings);
							// M-2: without the extended protocol a statement with no binding may carry several commands.
							if (vendor === 'postgres') query = query.options({ queryMode: 'extended' });
							if (vendor === 'mysql' && ms !== null) query = query.timeout(ms, { cancel: true });

							let timer: NodeJS.Timeout | undefined;

							if (vendor === 'sqlite' && ms !== null) {
								timer = setTimeout(() => {
									timedOut = true;
									conn.interrupt();
								}, ms);
							}

							try {
								return await query;
							} finally {
								clearTimeout(timer);
							}
						});
					} finally {
						if (queryOnly) {
							await trx.raw('PRAGMA query_only = OFF').catch((error: unknown) => {
								conn.__knex__disposed = error;
							});
						}
					}
				} finally {
					options.signal?.removeEventListener('abort', cancel);
				}
			},
			options.readOnly && vendor !== 'sqlite' ? { readOnly: true } : undefined,
		);
	} catch (error) {
		if (isBackofficeError(error)) throw error;

		const name = (error as { name?: unknown })?.name;
		const pgTimeout = vendor === 'postgres' && databaseCode(error) === '57014';

		throw new CustomApiRunError(
			cancelled
				? 'CLIENT_CLOSED'
				: timedOut || pgTimeout || name === 'KnexTimeoutError'
					? 'TIMEOUT'
					: databaseCode(error),
			error,
		);
	}
}

/** The rows of the select of a GET endpoint (FR-020..FR-025), in a read-only transaction. */
export async function runSelect(
	knex: Knex,
	vendor: CustomApiVendor,
	run: SelectRun,
): Promise<Record<string, unknown>[]> {
	const split = splitArrays(withoutTrailingSemicolon(run.sql), run.bindings);
	// M-9: new lines around the SQL of the admin, or a trailing `--` comment would swallow the closing parenthesis.
	const wrapped = `select * from (\n${split.sql}\n) as t` + (run.limit === null ? '' : ' limit :__limit');
	const bindings = run.limit === null ? split.bindings : { ...split.bindings, __limit: run.limit };

	return inTransaction(knex, vendor, { readOnly: true, timeout: run.timeout, signal: run.signal }, async (exec) =>
		rowsOf(vendor, await exec(wrapped, bindings)),
	);
}

interface StepExtensions {
	step: string;
}

// D-237.5 (approved 2026-12-19): three Backoffice-only codes, defined here and not in the ErrorCode list of the port.
export const StepRejectedError = createError<StepExtensions>(
	'CUSTOM_API_STEP_REJECTED',
	({ step }) => `Step "${step}" was rejected.`,
	400,
);

export const StepNoRowError = createError<StepExtensions>(
	'CUSTOM_API_STEP_NO_ROW',
	({ step }) => `Step "${step}" returned no row.`,
	400,
);

export const StepMissingColumnError = createError<StepExtensions>(
	'CUSTOM_API_STEP_MISSING_COLUMN',
	({ step }) => `Step "${step}" did not return every output column.`,
	400,
);

export interface WriteRun {
	steps: readonly EndpointStep[];
	/** The checked values, `current_user`, `current_role`. */
	bindings: Record<string, unknown>;
	/** Cuts the rows of the last step (FR-036). */
	limit: number | null;
	/** Seconds, for each step; -1 = no timeout. */
	timeout: number;
	signal?: AbortSignal;
}

export interface StepCount {
	step: string;
	/** Rows affected by an insert or update, rows returned by a select. */
	rows: number;
}

export type WriteResult = Record<string, unknown>[] | { affected: number };

/**
 * FR-030..FR-037, R13: the steps of a POST or PATCH endpoint in order, in one transaction (no retry, unlike
 * utils/transaction.ts). An insert or update outside `min_rows`..`max_rows`, or a step with outputs and no row or a
 * missing column, rolls everything back with a D-237.5 error. Every step that ran is pushed to `counts` (for the log,
 * also on rollback). The answer is the rows of the last step, else `{ affected }` for an insert or update, else `[]`.
 */
export async function runWrite(
	knex: Knex,
	vendor: CustomApiVendor,
	run: WriteRun,
	counts: StepCount[] = [],
): Promise<WriteResult> {
	return inTransaction(knex, vendor, { readOnly: false, timeout: run.timeout, signal: run.signal }, async (exec) => {
		const bindings = { ...run.bindings };
		let result: WriteResult = [];

		for (const step of run.steps) {
			const split = splitArrays(withoutTrailingSemicolon(step.sql), bindings);
			const raw = await exec(split.sql, split.bindings);
			const keyword = firstKeyword(step.sql);
			const writes = keyword === 'insert' || keyword === 'update';
			const rows = writeRows(vendor, raw);
			// M-4: pg rowCount, mysql2 affectedRows; SQLite has neither on a raw query.
			const affected = writes ? await affectedRows(vendor, raw, exec) : rows.length;

			counts.push({ step: step.name, rows: affected });

			const min = step.min_rows ?? 0;
			const max = step.max_rows ?? 1;

			if (writes && (affected < min || (max !== -1 && affected > max))) {
				throw new StepRejectedError({ step: step.name });
			}

			if (step.outputs.length > 0) {
				const first = rows[0];
				if (!first) throw new StepNoRowError({ step: step.name });

				for (const column of step.outputs) {
					if (!(column in first)) throw new StepMissingColumnError({ step: step.name });
					bindings[`${step.name}_${column}`] = first[column];
				}
			}

			if (rows.length > 0) result = run.limit === null ? rows : rows.slice(0, run.limit);
			else result = writes ? { affected } : [];
		}

		return result;
	});
}

function writeRows(vendor: CustomApiVendor, raw: any): Record<string, unknown>[] {
	if (vendor === 'mysql') return Array.isArray(raw[0]) ? raw[0] : [];
	if (vendor === 'postgres') return raw.rows ?? [];
	return Array.isArray(raw) ? raw : [];
}

async function affectedRows(vendor: CustomApiVendor, raw: any, exec: Exec): Promise<number> {
	if (vendor === 'postgres') return Number(raw.rowCount ?? 0);
	if (vendor === 'mysql') return Number(raw[0]?.affectedRows ?? 0);
	const [row] = await exec('select changes() as n', {});
	return Number(row?.n ?? 0);
}

export function rowsOf(vendor: CustomApiVendor, result: any): Record<string, unknown>[] {
	if (vendor === 'postgres') return result.rows;
	if (vendor === 'mysql') return result[0];
	return result;
}
