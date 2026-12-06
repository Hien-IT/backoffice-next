// Backoffice (spec 040, D-224, research R2–R12): the status of the instance that answers GET /backoffice/status.
// Nine sections read in parallel, each under its own time limit; a failed section or probe only carries a filtered
// error code, never a message or a stack (FR-019: driver messages carry host, port and user). Admin only, checked by
// the controller before anything here runs.
import { hostname } from 'node:os';
import { performance } from 'node:perf_hooks';
import { useEnv } from '@backoffice/env';
import type { Accountability, SchemaOverview } from '@backoffice/types';
import type { Knex } from 'knex';
import { nanoid } from 'nanoid';
import { getDatabaseClient } from '../database/index.js';
import { checkMigrations } from '../database/validate-migrations.js';
import { getFlowManager } from '../flows.js';
import { useLogger } from '../logger/index.js';
import { redisConfigAvailable, useRedis } from '../redis/index.js';
import { BackofficeIndexesService } from '../services/backoffice-indexes.service.js';
import { ExtensionsService } from '../services/extensions.service.js';
import { type HealthCheck, testCache, testDatabase, testStorage } from '../services/server.service.js';
import { BACKOFFICE_VERSION } from '../version.js';

export const SECTION_TIMEOUT_MS = 5000;
const LIST_MAX = 20;
const CODE = /^[A-Za-z0-9_]{1,40}$/;

export type Level = 'ok' | 'warn' | 'error';

export interface Probe {
	status: Level;
	ms: number | null;
	error?: string;
}

export interface StatusContext {
	knex: Knex;
	schema: SchemaOverview;
	/** null: the system context of an instance answering another one (D-224.2, R17). */
	accountability: Accountability | null;
}

const RANK: Record<Level, number> = { ok: 0, warn: 1, error: 2 };
export const worst = (levels: Level[]): Level => levels.reduce<Level>((a, b) => (RANK[b] > RANK[a] ? b : a), 'ok');

/** R3: the error's `code` when it looks like one, else ERROR; never its message. */
export function errorCode(err: unknown): string {
	const code = (err as { code?: unknown } | null | undefined)?.code;
	return typeof code === 'string' && CODE.test(code) ? code : 'ERROR';
}

/** A health check as a probe: the `output` of the check only gives its code (R3). */
function probe(check: HealthCheck): Probe {
	return {
		status: check.status,
		ms: typeof check.observedValue === 'number' ? check.observedValue : null,
		...(check.status === 'error' ? { error: errorCode(check.output) } : {}),
	};
}

async function app() {
	return {
		status: 'ok' as Level,
		version: BACKOFFICE_VERSION,
		node: process.versions.node,
		uptime: Math.floor(process.uptime()),
	};
}

// R5: vendors CI does not run (cockroachdb, redshift, mssql) are unverified; a failure falls back to null.
const VERSION_SQL: Partial<Record<string, string>> = {
	postgres: 'SHOW server_version',
	cockroachdb: 'SHOW server_version',
	redshift: 'SHOW server_version',
	mysql: 'SELECT VERSION() AS version',
	sqlite: 'SELECT sqlite_version() AS version',
	mssql: "SELECT CAST(SERVERPROPERTY('ProductVersion') AS nvarchar(128)) AS version",
};

async function databaseVersion(knex: Knex, vendor: string): Promise<string | null> {
	const sql = VERSION_SQL[vendor];
	if (!sql) return null;

	try {
		const result = await knex.raw(sql);
		// pg: { rows }, mysql2: [rows, fields], sqlite3 and mssql: rows.
		const rows = Array.isArray(result?.rows) ? result.rows : Array.isArray(result?.[0]) ? result[0] : result;
		const value = Array.isArray(rows) && rows[0] ? Object.values(rows[0])[0] : null;
		return value === null || value === undefined ? null : String(value).slice(0, 100);
	} catch {
		return null;
	}
}

async function database(knex: Knex) {
	const client = useEnv()['DB_CLIENT'];
	const checks = await testDatabase();
	const response = probe(checks[`${client}:responseTime`]![0]!);
	const vendor = getDatabaseClient(knex);
	const count = (key: string) => Number(checks[`${client}:${key}`]?.[0]?.observedValue ?? 0);

	return {
		status: response.status,
		vendor,
		version: response.status === 'error' ? null : await databaseVersion(knex, vendor),
		response,
		connections: { used: count('connectionsUsed'), free: count('connectionsAvailable') },
	};
}

/** FR-009: the Backoffice migrations only. */
async function migrations(knex: Knex) {
	const { boRequired, boMissing, boExtra } = await checkMigrations(knex);
	const status: Level = boMissing.length > 0 ? 'error' : boExtra.length > 0 ? 'warn' : 'ok';
	return {
		status,
		applied: boRequired.length - boMissing.length,
		total: boRequired.length,
		missing: boMissing,
		unknown: boExtra,
	};
}

/** FR-010: failed rows by collection and name only; the stored driver message stays on the Data Model page. */
async function indexes(context: StatusContext) {
	const { creating, failed } = await new BackofficeIndexesService(context).pending();
	return {
		status: (failed.length > 0 ? 'warn' : 'ok') as Level,
		creating: creating.length,
		failed: failed.length,
		items: failed.slice(0, LIST_MAX).map(({ collection, name }) => ({ collection, name })),
	};
}

async function cache(checkID: string) {
	const env = useEnv();
	if (env['CACHE_ENABLED'] !== true) return { status: 'ok' as Level, enabled: false };

	const write = probe((await testCache(checkID))['cache:responseTime']![0]!);
	return {
		status: write.status,
		enabled: true,
		store: env['CACHE_STORE'] as string | undefined,
		ttl: env['CACHE_TTL'] as string | undefined,
		write,
	};
}

/** R8: ping and INFO memory on the shared connection; no SCAN, no DBSIZE. */
async function redis() {
	if (!redisConfigAvailable()) return { status: 'ok' as Level, configured: false };

	const client = useRedis();
	const start = performance.now();

	try {
		await client.ping();
	} catch (err) {
		return { status: 'error' as Level, configured: true, ping: { status: 'error', ms: null, error: errorCode(err) } };
	}

	const ping: Probe = { status: 'ok', ms: +(performance.now() - start).toFixed(3) };
	let memory: number | null = null;

	try {
		const match = /^used_memory:(\d+)/m.exec(await client.info('memory'));
		memory = match ? Number(match[1]) : null;
	} catch {
		memory = null;
	}

	return { status: 'ok' as Level, configured: true, ping, memory_bytes: memory };
}

async function storage(checkID: string) {
	const locations = Object.entries(await testStorage(checkID)).map(([key, checks]) => ({
		name: key.slice('storage:'.length, -':responseTime'.length),
		...probe(checks[0]!),
	}));

	return { status: worst(locations.map((l) => l.status)), locations };
}

/** R9: top-level rows only; a row whose files are gone has no schema. */
async function extensions(context: StatusContext) {
	const rows = (await new ExtensionsService(context).readAll()).filter((row) => row.bundle === null);
	const missing = rows.filter((row) => row.schema === null).map((row) => row.meta.folder);

	return {
		status: (missing.length > 0 ? 'warn' : 'ok') as Level,
		installed: rows.length,
		enabled: rows.filter((row) => row.meta.enabled).length,
		missing: missing.slice(0, LIST_MAX),
		missing_total: missing.length,
	};
}

/** R10: active flows by trigger against the flows this instance has loaded. */
async function flows(knex: Knex) {
	const rows: { trigger: string | null; count: number | string }[] = await knex('directus_flows')
		.select('trigger')
		.count('* as count')
		.where('status', 'active')
		.groupBy('trigger');

	const byTrigger: Record<string, number> = {};
	for (const row of rows) byTrigger[row.trigger ?? 'none'] = Number(row.count);

	const active = Object.values(byTrigger).reduce((a, b) => a + b, 0);
	const loaded = await getFlowManager().loadedCount();

	return { status: (loaded === active ? 'ok' : 'warn') as Level, active, loaded, by_trigger: byTrigger };
}

// shortcut: the work under a timed-out section is not cancelled (Knex, ioredis, storage have no common abort); it ends
// on the driver's own timeout.
function withTimeout<T>(work: () => Promise<T>): Promise<T> {
	let timer: NodeJS.Timeout | undefined;
	const timeout = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject({ code: 'TIMEOUT' }), SECTION_TIMEOUT_MS);
	});

	return Promise.race([Promise.resolve().then(work), timeout]).finally(() => clearTimeout(timer));
}

/** The code logged for an error section: its own, else the first failing probe's (FR-019a). */
function loggedCode(section: Record<string, unknown>): string {
	if (typeof section['error'] === 'string') return section['error'];

	for (const value of Object.values(section)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			const error = (item as { error?: unknown } | null)?.error;
			if (typeof error === 'string') return error;
		}
	}

	return 'ERROR';
}

export async function readStatus(context: StatusContext) {
	const checkID = nanoid(5);

	// FR-002 order.
	const readers = {
		app: () => app(),
		database: () => database(context.knex),
		migrations: () => migrations(context.knex),
		indexes: () => indexes(context),
		cache: () => cache(checkID),
		redis: () => redis(),
		storage: () => storage(checkID),
		extensions: () => extensions(context),
		flows: () => flows(context.knex),
	};

	type Sections = { [K in keyof typeof readers]: Awaited<ReturnType<(typeof readers)[K]>> };
	const names = Object.keys(readers) as (keyof typeof readers)[];
	const results = await Promise.allSettled(names.map((name) => withTimeout<unknown>(readers[name])));
	const logger = useLogger();
	const sections = {} as Record<string, { status: Level } & Record<string, unknown>>;

	names.forEach((name, i) => {
		const result = results[i]!;
		const section =
			result.status === 'fulfilled'
				? (result.value as { status: Level })
				: { status: 'error' as Level, error: errorCode(result.reason) };

		sections[name] = section;
		if (section.status === 'error') logger.warn(`[status] ${name} in ERROR state: ${loggedCode(section)}`);
	});

	return {
		status: worst(Object.values(sections).map((section) => section.status)),
		instance: hostname(),
		// A failed section is only { status, error }; callers treat every other field as optional.
		sections: sections as unknown as Sections,
	};
}
