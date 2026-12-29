// Feature 010 (research R10, contracts/parity.md §2): shared helpers of the system collection parity files. Reads go to
// both apps at once with same(); writes run as scenarios (Directus, then Backoffice) and compare the responses and the
// rows each app wrote, read from the host with SELECT only (SQLite works on Linux CI).
import knex, { type Knex } from 'knex';
import { hostDb } from '../auth/db-effects.js';
import { setupDbPort } from '../config.js';
import { type AppName, appRequest } from '../directus-api.js';
import { logs } from '../docker.js';
import { assertParity, type ParityOptions, type ParityRequest, parity } from '../parity.js';

import { type Snapshot, snapshotOf } from '../auth/scenario.js';
import type { Captured } from '../parity.js';

export { admin, call, idsOf } from '../files/helpers.js';
export { BROWSER } from '../history/helpers.js';

/** parity() failing on any difference that is not accepted (D-09.8 and D-14 removed when the feature closed). */
export async function same(req: ParityRequest, options: ParityOptions = {}) {
	const result = await parity(req, options);
	assertParity(result);
	return result;
}

/** The tables of this feature with the column that tells new rows apart (serial ids grow, other keys are new). */
const TABLES = {
	presets: { table: 'directus_presets', key: 'id', serial: true },
	notifications: { table: 'directus_notifications', key: 'id', serial: true },
	shares: { table: 'directus_shares', key: 'id', serial: false },
	sessions: { table: 'directus_sessions', key: 'token', serial: false },
	translations: { table: 'directus_translations', key: 'id', serial: false },
	dashboards: { table: 'directus_dashboards', key: 'id', serial: false },
	panels: { table: 'directus_panels', key: 'id', serial: false },
	files: { table: 'directus_files', key: 'id', serial: false },
} as const;

export type SystemTable = keyof typeof TABLES;
export type SystemRows = Record<SystemTable, Record<string, unknown>[]>;

async function marker(name: SystemTable): Promise<number | Set<string>> {
	const { table, key, serial } = TABLES[name];
	if (serial) return Number((await hostDb().max({ m: key }).from(table).first())?.['m'] ?? 0);
	return new Set((await hostDb().select(key).from(table)).map((row) => String(row[key])));
}

/** Runs `fn` and returns its result with the rows of `tables` created while it ran (rows updated in place are not). */
export async function systemEffects<T>(
	tables: SystemTable[],
	fn: () => Promise<T>,
): Promise<{ result: T; rows: Partial<SystemRows> }> {
	const before = new Map(await Promise.all(tables.map(async (t) => [t, await marker(t)] as const)));
	const result = await fn();
	const rows: Partial<SystemRows> = {};

	for (const name of tables) {
		const { table, key } = TABLES[name];
		const mark = before.get(name)!;

		const all =
			typeof mark === 'number'
				? await hostDb().select('*').from(table).where(key, '>', mark).orderBy(key)
				: (await hostDb().select('*').from(table)).filter((row) => !mark.has(String(row[key])));

		rows[name] = all;
	}

	return { result, rows };
}

const TIME_KEYS = new Set([
	'timestamp',
	'date_created',
	'date_updated',
	'date_start',
	'date_end',
	'expires',
	'uploaded_on',
	'modified_on',
	'created_on',
	'last_access',
	'last_page',
]);

/**
 * Comparable form of rows or responses. `ids` names the ids of the run (`{ share: 'uuid' }` → `<share>`); times keep
 * only whether they are set; argon2 hashes, session tokens and file names on disk become markers of their kind, since
 * salts and generated values differ between the two runs (FR-100). Hashes are compared by verifying them instead.
 */
export function comparable<T>(value: T, ids: Record<string, string | number> = {}): T {
	const exact = new Map(Object.entries(ids).map(([name, id]) => [String(id), `<${name}>`]));

	const walk = (v: unknown, key?: string): unknown => {
		if (key !== undefined && TIME_KEYS.has(key)) return v == null ? null : '<time>';
		if (v === null || v === undefined) return v ?? null;
		if (Array.isArray(v)) return v.map((item) => walk(item));

		if (typeof v === 'object') {
			return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, inner]) => [k, walk(inner, k)]));
		}

		if (typeof v === 'string') {
			if (exact.has(v)) return exact.get(v);
			if (v.startsWith('$argon2')) return '<argon2>';
			if (key === 'token' && /^[\w-]{64}$/.test(v)) return '<token>';
			if (key === 'filename_disk') return '<filename_disk>';
			return v;
		}

		if (typeof v === 'number' && exact.has(String(v))) return exact.get(String(v));
		return v;
	};

	return walk(value) as T;
}

/** Payload of a JWT without the claims that differ between two logins (FR-100). */
export function jwtPayload(token: string): Record<string, unknown> {
	const {
		iat: _iat,
		exp: _exp,
		session: _session,
		...rest
	} = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8'));

	return rest;
}

/** Whether `plain` matches `hash` according to POST /utils/hash/verify of `app` (cross check of argon2 hashes). */
export async function verifyHashAt(app: AppName, hash: string, plain: string): Promise<boolean> {
	return (await appRequest(app, 'POST', '/utils/hash/verify', { string: plain, hash })).data === true;
}

/** Number of lines of the container log of `service` that contain `needle` (count before and after a step). */
export function warnLines(service: string, needle: string): number {
	return logs(service)
		.split('\n')
		.filter((line) => line.includes(needle)).length;
}

/**
 * warnLines() after a step that should bring the log to `expected` lines. Docker writes a line a moment after the
 * response (CI run 52562732490 read 0 of 2), so this waits for them for up to 5 s. Too few lines still fail the test,
 * and the last read, a moment later, also sees a line too many (`expected` may be the count before the step).
 */
export async function warnLinesAfter(service: string, needle: string, expected: number): Promise<number> {
	const wait = () => new Promise((resolve) => setTimeout(resolve, 250));
	const end = Date.now() + 5_000;

	while (warnLines(service, needle) < expected && Date.now() < end) await wait();
	await wait();
	return warnLines(service, needle);
}

let setup: Knex | undefined;

/** The own Postgres of the setup pair (profile `setup`, research R11). */
export function setupDb(): Knex {
	setup ??= knex({
		client: 'pg',
		connection: { database: 'directus', user: 'postgres', password: 'secret', host: '127.0.0.1', port: setupDbPort },
	});

	return setup;
}

export async function closeSetupDb(): Promise<void> {
	await setup?.destroy();
	setup = undefined;
}

/**
 * Snapshot of a response for a transcript, like snap() of feature 007, but ids are replaced only where a whole value
 * equals one (serial ids are small numbers: as substrings they would hit uuids, statuses and headers).
 */
export function snap(captured: Captured, path: string, ids: Record<string, string | number> = {}): Snapshot {
	return comparable(snapshotOf(path, captured), ids);
}
