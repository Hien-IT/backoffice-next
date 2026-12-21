// Backoffice (spec 042, FR-020..FR-037, research R9, R13, measured M-1..M-12): the select of a GET endpoint, run in a
// transaction the database keeps read-only and wrapped to cap the rows, and the steps of a POST or PATCH endpoint in
// one transaction; both with a statement timeout and a cancel when the caller leaves. A pure module on Knex, tested
// without HTTP.
import { createError, isBackofficeError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { bindingNames, firstKeyword, withoutTrailingSemicolon } from './checks.js';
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
					else {
						// The cancel is not awaited: if the statement ends first, the pool must not hand this connection to
						// another request the cancel could still hit (Knex drops a disposed connection on its next acquire).
						conn.__knex__disposed = 'cancelled';
						void knex.client.cancelQuery(conn).catch(() => undefined);
					}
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
						const result = await work(async (sql, bindings) => {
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

						// OWASP run 2026-12-21: a statement can change a session setting (`set_config(..., false)`), which
						// outlives the commit on the pooled connection (measured: default_transaction_read_only = on failed
						// every later write and login). A rollback undoes it itself. RESET ALL leaves the role (measured) and
						// drops the search path Knex set when it opened the connection, so that one is set again.
						// shortcut: temporary tables and advisory locks stay (DISCARD ALL cannot run in a transaction);
						// close the connection after each call if those ever matter.
						if (vendor === 'postgres') {
							await trx.raw('reset all; reset role; reset session authorization');
							await (trx.client as any).setSchemaSearchPath(conn);
						}

						return result;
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

/**
 * The statement that runs for a GET select, cut by `:__limit` when `limited`. M-9: new lines around the SQL of the
 * admin, or a trailing `--` comment would swallow the closing parenthesis. MariaDB 11.4 drops the `order by` of a
 * derived table (audit 2026-12-21, measured; MySQL 8.4 keeps it), so on the mysql client a `select` is cut by a limit on
 * the parenthesised statement, which both keep in order. shortcut: a `with` statement keeps the derived table, so
 * MariaDB may return it unordered (`(with ...) limit` is a syntax error there); the owner chose a guide limit (G-11)
 * over refusing it at save, revisit if MariaDB users need it.
 */
export function selectSql(vendor: CustomApiVendor, sql: string, limited: boolean): string {
	if (vendor === 'mysql' && firstKeyword(sql) === 'select') return limited ? `(\n${sql}\n) limit :__limit` : sql;
	return `select * from (\n${sql}\n) as t` + (limited ? ' limit :__limit' : '');
}

/** The rows of the select of a GET endpoint (FR-020..FR-025), in a read-only transaction. */
export async function runSelect(
	knex: Knex,
	vendor: CustomApiVendor,
	run: SelectRun,
): Promise<Record<string, unknown>[]> {
	const split = splitArrays(withoutTrailingSemicolon(run.sql), run.bindings);
	const wrapped = selectSql(vendor, split.sql, run.limit !== null);
	const bindings = run.limit === null ? split.bindings : { ...split.bindings, __limit: run.limit };

	return inTransaction(knex, vendor, { readOnly: true, timeout: run.timeout, signal: run.signal }, async (exec) =>
		rowsOf(vendor, await exec(wrapped, bindings)),
	);
}

interface MissingValueExtensions {
	/** 1-based, in the script of the endpoint. */
	statement: number;
	name: string;
}

// D-237.5 (approved 2026-12-19, owner change 2026-12-21): a Backoffice-only code, defined here and not in the ErrorCode
// list of the port. Without the affected-row range and the output columns the other two codes are gone.
export const StepMissingColumnError = createError<MissingValueExtensions>(
	'CUSTOM_API_STEP_MISSING_COLUMN',
	({ statement, name }) => `Statement ${statement} uses :${name}, which no earlier statement returned.`,
	400,
);

export interface WriteRun {
	/** The statements of the script, in order (`splitStatements`). */
	statements: readonly string[];
	/** The checked values, `current_user`, `current_role`. */
	bindings: Record<string, unknown>;
	/** Cuts the rows of the last statement (FR-036). */
	limit: number | null;
	/** Seconds, for each statement; -1 = no timeout. */
	timeout: number;
	signal?: AbortSignal;
}

export interface StepCount {
	/** 1-based. */
	statement: number;
	/** Rows affected by an insert or update, rows returned by a select. */
	rows: number;
}

export type WriteResult = Record<string, unknown>[] | { affected: number };

/**
 * FR-030..FR-037, R13, owner change 2026-12-21: the statements of a POST or PATCH endpoint in order, in one transaction
 * (no retry, unlike utils/transaction.ts). The columns of the first row a statement returns are values for the later
 * ones under their own names, except a parameter or reserved name, which keeps the caller's value. A statement that
 * uses a name nothing gave a value rolls everything back with the D-237.5 error. Each statement only gets the values it
 * names, so Knex never reads a `::cast` as a returned column. Every statement that ran is pushed to `counts` (for the
 * log, also on rollback). The answer is the rows of the last statement, else `{ affected }` for an insert or update,
 * else `[]`.
 */
export async function runWrite(
	knex: Knex,
	vendor: CustomApiVendor,
	run: WriteRun,
	counts: StepCount[] = [],
): Promise<WriteResult> {
	return inTransaction(knex, vendor, { readOnly: false, timeout: run.timeout, signal: run.signal }, async (exec) => {
		const fixed = new Set(Object.keys(run.bindings));
		const values: Record<string, unknown> = { ...run.bindings };
		let result: WriteResult = [];

		for (const [index, sql] of run.statements.entries()) {
			const used: Record<string, unknown> = {};

			for (const name of bindingNames(sql)) {
				if (!(name in values)) throw new StepMissingColumnError({ statement: index + 1, name });
				used[name] = values[name];
			}

			const split = splitArrays(withoutTrailingSemicolon(sql), used);
			const raw = await exec(split.sql, split.bindings);
			const keyword = firstKeyword(sql);
			const writes = keyword === 'insert' || keyword === 'update';
			const rows = writeRows(vendor, raw);
			// M-4: pg rowCount, mysql2 affectedRows; SQLite has neither on a raw query.
			const affected = writes ? await affectedRows(vendor, raw, exec) : rows.length;

			counts.push({ statement: index + 1, rows: affected });

			for (const [column, value] of Object.entries(rows[0] ?? {})) {
				if (!fixed.has(column)) values[column] = asBinding(value);
			}

			if (rows.length > 0) result = run.limit === null ? rows : rows.slice(0, run.limit);
			else result = writes ? { affected } : [];
		}

		return result;
	});
}

/**
 * A returned JSON value (pg json/jsonb, a parsed mysql2 JSON column) is bound as its text like a `json` parameter
 * (params.ts), never split like a list parameter. Dates and buffers stay as the driver gave them.
 */
export function asBinding(value: unknown): unknown {
	return value !== null && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)
		? JSON.stringify(value)
		: value;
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
