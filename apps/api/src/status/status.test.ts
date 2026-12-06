// Backoffice (spec 040, D-224, contracts/tests.md "Unit API"): readStatus with every source mocked (knex, the three
// health probes, checkMigrations, pending(), ExtensionsService.readAll, FlowManager.loadedCount, Redis).
import { hostname } from 'node:os';
import { useEnv } from '@backoffice/env';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getDatabaseClient } from '../database/index.js';
import { checkMigrations } from '../database/validate-migrations.js';
import { useLogger } from '../logger/index.js';
import { redisConfigAvailable, useRedis } from '../redis/index.js';
import { type HealthCheck, testCache, testDatabase, testStorage } from '../services/server.service.js';
import { BACKOFFICE_VERSION } from '../version.js';
import { readStatus, SECTION_TIMEOUT_MS } from './status.js';

const mocks = vi.hoisted(() => ({
	pending: vi.fn(),
	readAll: vi.fn(),
	loadedCount: vi.fn(),
}));

vi.mock('@backoffice/env');
vi.mock('../logger/index.js');
vi.mock('../redis/index.js');
vi.mock('../database/validate-migrations.js');
vi.mock('../database/index.js', () => ({ getDatabaseClient: vi.fn() }));
vi.mock('../services/server.service.js', () => ({ testDatabase: vi.fn(), testCache: vi.fn(), testStorage: vi.fn() }));
vi.mock('../flows.js', () => ({ getFlowManager: () => ({ loadedCount: mocks.loadedCount }) }));
vi.mock('../services/backoffice-indexes.service.js', () => ({
	BackofficeIndexesService: vi.fn(function () {
		return { pending: mocks.pending };
	}),
}));
vi.mock('../services/extensions.service.js', () => ({
	ExtensionsService: vi.fn(function () {
		return { readAll: mocks.readAll };
	}),
}));

const SECTIONS = ['app', 'database', 'migrations', 'indexes', 'cache', 'redis', 'storage', 'extensions', 'flows'];

const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };
const redis = { ping: vi.fn(), info: vi.fn() };
let flowRows: Record<string, unknown>[];
const raw = vi.fn();

function builder() {
	const b: any = {
		select: () => b,
		count: () => b,
		where: () => b,
		groupBy: () => b,
		then: (resolve: any, reject: any) => Promise.resolve(flowRows).then(resolve, reject),
	};
	return b;
}

const knex: any = Object.assign(vi.fn(builder), { raw });

const check = (
	status: HealthCheck['status'],
	observedValue: number | string,
	extra: Record<string, unknown> = {},
): HealthCheck[] => [
	{ status, componentType: 'datastore', observedValue, observedUnit: 'ms', threshold: 150, ...extra },
];

const index = (name: string, error: string | null = null) => ({
	id: name,
	collection: 'orders',
	name,
	fields: ['code'],
	type: 'btree',
	unique: true,
	status: 'failed',
	error,
	date_created: '2026-12-06T00:00:00.000Z',
	missing: null,
});

const extension = (folder: string, enabled: boolean, schema: unknown = {}) => ({
	id: folder,
	bundle: null,
	meta: { id: folder, folder, enabled, source: 'local', bundle: null },
	schema,
});

const read = () => readStatus({ knex, schema: {} as any, accountability: { admin: true, user: 'u' } as any });

beforeEach(() => {
	vi.mocked(useLogger).mockReturnValue(logger as any);
	vi.mocked(useEnv).mockReturnValue({
		DB_CLIENT: 'pg',
		CACHE_ENABLED: true,
		CACHE_STORE: 'redis',
		CACHE_TTL: '5m',
		STORAGE_LOCATIONS: 'local',
	});
	vi.mocked(getDatabaseClient).mockReturnValue('postgres');
	raw.mockResolvedValue({ rows: [{ server_version: '16.4' }] });
	vi.mocked(testDatabase).mockResolvedValue({
		'pg:responseTime': check('ok', 1.2),
		'pg:connectionsAvailable': check('ok', 4),
		'pg:connectionsUsed': check('ok', 1),
	});
	vi.mocked(testCache).mockResolvedValue({ 'cache:responseTime': check('ok', 0.9) } as any);
	vi.mocked(testStorage).mockResolvedValue({ 'storage:local:responseTime': check('ok', 2.3) } as any);
	vi.mocked(checkMigrations).mockResolvedValue({
		required: [],
		custom: [],
		completed: [],
		missing: [],
		extra: [],
		boRequired: ['20261026A', '20261028A'],
		boCompleted: ['20261026A', '20261028A'],
		boMissing: [],
		boExtra: [],
	});
	mocks.pending.mockResolvedValue({ creating: [], failed: [] });
	mocks.readAll.mockResolvedValue([extension('ext-a', true), extension('ext-b', false)]);
	flowRows = [
		{ trigger: 'event', count: '1' },
		{ trigger: 'schedule', count: 1 },
	];
	mocks.loadedCount.mockResolvedValue(2);
	vi.mocked(redisConfigAvailable).mockReturnValue(true);
	vi.mocked(useRedis).mockReturnValue(redis as any);
	redis.ping.mockResolvedValue('PONG');
	redis.info.mockResolvedValue('# Memory\r\nused_memory:5242880\r\nused_memory_human:5.00M\r\n');
});

afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe('a healthy system (US1)', () => {
	test('nine sections in the FR-002 order, overall ok, instance is the hostname', async () => {
		const status = await read();

		expect(Object.keys(status.sections)).toEqual(SECTIONS);
		expect(status).toMatchObject({ status: 'ok', instance: hostname() });

		for (const name of SECTIONS) expect(status.sections[name as keyof typeof status.sections].status).toBe('ok');

		expect(status.sections).toEqual({
			app: { status: 'ok', version: BACKOFFICE_VERSION, node: process.versions.node, uptime: expect.any(Number) },
			database: {
				status: 'ok',
				vendor: 'postgres',
				version: '16.4',
				response: { status: 'ok', ms: 1.2 },
				connections: { used: 1, free: 4 },
			},
			migrations: { status: 'ok', applied: 2, total: 2, missing: [], unknown: [] },
			indexes: { status: 'ok', creating: 0, failed: 0, items: [] },
			cache: { status: 'ok', enabled: true, store: 'redis', ttl: '5m', write: { status: 'ok', ms: 0.9 } },
			redis: { status: 'ok', configured: true, ping: { status: 'ok', ms: expect.any(Number) }, memory_bytes: 5242880 },
			storage: { status: 'ok', locations: [{ name: 'local', status: 'ok', ms: 2.3 }] },
			extensions: { status: 'ok', installed: 2, enabled: 1, missing: [], missing_total: 0 },
			flows: { status: 'ok', active: 2, loaded: 2, by_trigger: { event: 1, schedule: 1 } },
		});
		expect(logger.warn).not.toHaveBeenCalled();
	});
});

describe('levels (SC-006)', () => {
	test.each<[string, () => void, string, Record<string, unknown>]>([
		[
			'a missing migration is error',
			() =>
				vi.mocked(checkMigrations).mockResolvedValue({
					boRequired: ['A', 'B'],
					boMissing: ['B'],
					boExtra: [],
					missing: ['dr-only'],
				} as any),
			'migrations',
			{ status: 'error', applied: 1, total: 2, missing: ['B'], unknown: [] },
		],
		[
			'an unknown migration is warn',
			() => vi.mocked(checkMigrations).mockResolvedValue({ boRequired: ['A'], boMissing: [], boExtra: ['Z'] } as any),
			'migrations',
			{ status: 'warn', applied: 1, total: 1, unknown: ['Z'] },
		],
		[
			'a failed index is warn',
			() => mocks.pending.mockResolvedValue({ creating: [], failed: [index('orders_code_unique')] }),
			'indexes',
			{ status: 'warn', failed: 1, items: [{ collection: 'orders', name: 'orders_code_unique' }] },
		],
		[
			'an index being created is ok with its count',
			() => mocks.pending.mockResolvedValue({ creating: [{ ...index('a'), status: 'creating' }], failed: [] }),
			'indexes',
			{ status: 'ok', creating: 1, failed: 0 },
		],
		[
			'a failing cache write is error',
			() =>
				vi.mocked(testCache).mockResolvedValue({
					'cache:responseTime': check('error', 3, { output: { code: 'ECONNREFUSED' } }),
				} as any),
			'cache',
			{ status: 'error', write: { status: 'error', ms: 3, error: 'ECONNREFUSED' } },
		],
		[
			'a cache slower than its threshold is warn',
			() => vi.mocked(testCache).mockResolvedValue({ 'cache:responseTime': check('warn', 200) } as any),
			'cache',
			{ status: 'warn', write: { status: 'warn', ms: 200 } },
		],
		[
			'a failing ping is error',
			() => redis.ping.mockRejectedValue(new Error('Connection is closed.')),
			'redis',
			{ status: 'error', configured: true, ping: { status: 'error', ms: null, error: 'ERROR' } },
		],
		[
			'a failing info gives memory_bytes null and keeps the level',
			() => redis.info.mockRejectedValue(new Error('NOPERM')),
			'redis',
			{ status: 'ok', memory_bytes: null },
		],
		[
			'info without used_memory gives memory_bytes null',
			() => redis.info.mockResolvedValue('# Memory\r\n'),
			'redis',
			{ status: 'ok', memory_bytes: null },
		],
		[
			'one failing storage location is error, the other keeps its numbers',
			() =>
				vi.mocked(testStorage).mockResolvedValue({
					'storage:local:responseTime': check('ok', 2.1),
					'storage:s3:responseTime': check('error', 1203.5, { output: { code: 'ECONNREFUSED' } }),
				} as any),
			'storage',
			{
				status: 'error',
				locations: [
					{ name: 'local', status: 'ok', ms: 2.1 },
					{ name: 's3', status: 'error', ms: 1203.5, error: 'ECONNREFUSED' },
				],
			},
		],
		[
			'a slow storage location is warn',
			() => vi.mocked(testStorage).mockResolvedValue({ 'storage:local:responseTime': check('warn', 900) } as any),
			'storage',
			{ status: 'warn', locations: [{ name: 'local', status: 'warn', ms: 900 }] },
		],
		[
			'an extension with missing files is warn',
			() => mocks.readAll.mockResolvedValue([extension('ext-a', true), extension('gone', true, null)]),
			'extensions',
			{ status: 'warn', installed: 2, enabled: 2, missing: ['gone'], missing_total: 1 },
		],
		[
			'loaded !== active is warn',
			() => mocks.loadedCount.mockResolvedValue(1),
			'flows',
			{ status: 'warn', active: 2, loaded: 1 },
		],
		[
			'no flow is ok',
			() => {
				flowRows = [];
				mocks.loadedCount.mockResolvedValue(0);
			},
			'flows',
			{ status: 'ok', active: 0, loaded: 0, by_trigger: {} },
		],
		[
			'a database that does not answer is error',
			() =>
				vi.mocked(testDatabase).mockResolvedValue({
					'pg:responseTime': check('error', 5, { output: "Can't connect to the database." }),
					'pg:connectionsAvailable': check('ok', 0),
					'pg:connectionsUsed': check('ok', 0),
				}),
			'database',
			{ status: 'error', version: null, response: { status: 'error', ms: 5, error: 'ERROR' } },
		],
	])('%s', async (_name, setup, section, expected) => {
		setup();
		const status = await read();
		expect(status.sections[section as keyof typeof status.sections]).toMatchObject(expected);
	});

	test('a disabled cache is ok without a write probe', async () => {
		vi.mocked(useEnv).mockReturnValue({ DB_CLIENT: 'pg', STORAGE_LOCATIONS: 'local' });
		expect((await read()).sections.cache).toEqual({ status: 'ok', enabled: false });
		expect(testCache).not.toHaveBeenCalled();
	});

	test('Redis not configured is ok and never opens a connection', async () => {
		vi.mocked(redisConfigAvailable).mockReturnValue(false);
		expect((await read()).sections.redis).toEqual({ status: 'ok', configured: false });
		expect(useRedis).not.toHaveBeenCalled();
	});

	test('a disabled extension is ok; a flow without trigger counts as none', async () => {
		mocks.readAll.mockResolvedValue([extension('off', false)]);
		flowRows = [{ trigger: null, count: 2 }];
		const { sections } = await read();
		expect(sections.extensions).toMatchObject({ status: 'ok', installed: 1, enabled: 0 });
		expect(sections.flows).toMatchObject({ status: 'ok', active: 2, by_trigger: { none: 2 } });
	});

	test('overall: error beats warn, warn beats ok', async () => {
		mocks.pending.mockResolvedValue({ creating: [], failed: [index('x')] });
		expect((await read()).status).toBe('warn');

		vi.mocked(checkMigrations).mockResolvedValue({ boRequired: ['A'], boMissing: ['A'], boExtra: [] } as any);
		expect((await read()).status).toBe('error');
	});

	test('lists stop at 20 with the real totals', async () => {
		mocks.pending.mockResolvedValue({
			creating: [],
			failed: Array.from({ length: 25 }, (_, i) => index(`i${i}`)),
		});
		mocks.readAll.mockResolvedValue(Array.from({ length: 25 }, (_, i) => extension(`e${i}`, true, null)));

		const { sections } = await read();
		expect(sections.indexes).toMatchObject({ failed: 25 });
		expect(sections.indexes.items).toHaveLength(20);
		expect(sections.extensions).toMatchObject({ missing_total: 25 });
		expect(sections.extensions.missing).toHaveLength(20);
	});
});

describe('database version (R5)', () => {
	test.each<[string, unknown, RegExp | null, string | null]>([
		['postgres', { rows: [{ server_version: '16.4' }] }, /SHOW server_version/, '16.4'],
		['cockroachdb', { rows: [{ server_version: '13.0.0' }] }, /SHOW server_version/, '13.0.0'],
		['redshift', { rows: [{ server_version: '8.0.2' }] }, /SHOW server_version/, '8.0.2'],
		['mysql', [[{ version: '8.0.36' }], []], /VERSION\(\)/, '8.0.36'],
		['sqlite', [{ version: '3.45.1' }], /sqlite_version\(\)/, '3.45.1'],
		['mssql', [{ version: '16.0.1000.6' }], /SERVERPROPERTY\('ProductVersion'\)/, '16.0.1000.6'],
		['oracle', undefined, null, null],
	])('%s', async (vendor, result, sql, version) => {
		vi.mocked(getDatabaseClient).mockReturnValue(vendor as any);
		raw.mockResolvedValue(result);

		expect((await read()).sections.database).toMatchObject({ status: 'ok', vendor, version });
		if (sql) expect(raw).toHaveBeenCalledWith(expect.stringMatching(sql));
		else expect(raw).not.toHaveBeenCalled();
	});

	test('a failing query gives null and keeps the section; a long value is cut to 100 characters', async () => {
		raw.mockRejectedValueOnce(new Error('permission denied'));
		expect((await read()).sections.database).toMatchObject({ status: 'ok', version: null });

		raw.mockResolvedValueOnce({ rows: [{ server_version: 'x'.repeat(300) }] });
		expect((await read()).sections.database.version).toHaveLength(100);
	});
});

describe('nothing secret, only filtered codes (US2, R3, FR-019a)', () => {
	const host = 'db-internal.invalid';
	const user = 'secretuser';
	const password = ['s3cr', 'et-', 'pa55'].join('');

	const driverError = (code?: unknown) =>
		Object.assign(new Error(`connect ECONNREFUSED ${host}:5432 for user "${user}" with ${password}`), { code });

	test.each<[unknown, string]>([
		['ECONNREFUSED', 'ECONNREFUSED'],
		['ER_ACCESS_DENIED_ERROR', 'ER_ACCESS_DENIED_ERROR'],
		[undefined, 'ERROR'],
		['bad code!', 'ERROR'],
		['A'.repeat(41), 'ERROR'],
		[42, 'ERROR'],
	])('a section that throws with code %j answers %s and no message', async (code, expected) => {
		mocks.readAll.mockRejectedValue(driverError(code));
		const status = await read();

		expect(status.sections.extensions).toEqual({ status: 'error', error: expected });
		expect(JSON.stringify(status)).not.toMatch(new RegExp(`${host}|${user}|${password}|stack`));
	});

	test('the output of a health probe only gives its code', async () => {
		vi.mocked(testStorage).mockResolvedValue({
			'storage:s3:responseTime': check('error', 4, { output: driverError('ENOTFOUND') }),
		} as any);
		const status = await read();

		expect(status.sections.storage.locations[0]).toEqual({ name: 's3', status: 'error', ms: 4, error: 'ENOTFOUND' });
		expect(JSON.stringify(status)).not.toContain(host);
	});

	test('a failed index carries only its collection and name, never the stored driver message (FR-010)', async () => {
		mocks.pending.mockResolvedValue({
			creating: [],
			failed: [index('orders_code_unique', `could not connect to ${host}`)],
		});
		const status = await read();

		expect(Object.keys(status.sections.indexes.items[0]!)).toEqual(['collection', 'name']);
		expect(JSON.stringify(status)).not.toContain(host);
	});

	test('no env value, connection part or path leaks, healthy or with every section failing (SC-003)', async () => {
		const secrets = {
			SECRET: ['jwt-', 'secret-', '7f3a'].join(''),
			DB_PASSWORD: password,
			DB_HOST: host,
			DB_USER: user,
			DB_DATABASE: 'secretdb-name',
			REDIS: `redis://redisuser:${password}@redis-host.internal:6380/2`,
			REDIS_PASSWORD: ['redis-', 'pa55'].join(''),
			STORAGE_S3_KEY: 'AKIA-TEST-KEY-123',
			STORAGE_S3_SECRET: ['s3-', 'secret-', 'xyz'].join(''),
			STORAGE_S3_BUCKET: 'bucket-secret-name',
			STORAGE_S3_ENDPOINT: 'https://minio-internal.invalid:9000',
			ADMIN_PASSWORD: ['admin-', 'pa55'].join(''),
			STORAGE_LOCAL_ROOT: '/srv/secret-uploads',
			EXTENSIONS_PATH: '/srv/secret-extensions',
			DB_FILENAME: '/srv/secret-db/data.sqlite',
		};
		const values = [...Object.values(secrets), 'redisuser', 'redis-host.internal', 'minio-internal.invalid'];

		vi.mocked(useEnv).mockReturnValue({ ...secrets, DB_CLIENT: 'pg', CACHE_ENABLED: true, STORAGE_LOCATIONS: 'local' });
		const leaks = (status: unknown) => values.filter((value) => JSON.stringify(status).includes(value));
		expect(leaks(await read())).toEqual([]);

		const fail = () =>
			Promise.reject(Object.assign(new Error(values.join(' ')), { code: 'ECONNREFUSED', stack: values.join('\n') }));
		vi.mocked(testDatabase).mockImplementation(fail);
		vi.mocked(testCache).mockImplementation(fail);
		vi.mocked(testStorage).mockImplementation(fail);
		vi.mocked(checkMigrations).mockImplementation(fail);
		mocks.pending.mockImplementation(fail);
		mocks.readAll.mockImplementation(fail);
		mocks.loadedCount.mockImplementation(fail);
		redis.ping.mockImplementation(fail);

		const failed = await read();
		expect(failed.status).toBe('error');
		expect(leaks(failed)).toEqual([]);
		expect(leaks(logger.warn.mock.calls)).toEqual([]);
	});

	test('no key names the compatible app, no releaseId or serviceId (FR-006a)', async () => {
		const keys: string[] = [];
		const walk = (value: unknown) => {
			if (!value || typeof value !== 'object') return;
			for (const [key, child] of Object.entries(value)) {
				keys.push(key);
				walk(child);
			}
		};
		walk(await read());

		expect(keys.filter((key) => /directus|releaseId|serviceId/i.test(key))).toEqual([]);
	});

	test('one warn line per failing section with its name and code, nothing else; warn and ok sections log nothing', async () => {
		vi.mocked(testStorage).mockResolvedValue({
			'storage:s3:responseTime': check('error', 4, { output: driverError('ENOTFOUND') }),
		} as any);
		mocks.pending.mockResolvedValue({ creating: [], failed: [index('x')] });
		mocks.readAll.mockRejectedValue(driverError());

		await read();

		expect(logger.warn.mock.calls).toEqual([
			['[status] storage in ERROR state: ENOTFOUND'],
			['[status] extensions in ERROR state: ERROR'],
		]);
		expect(logger.error).not.toHaveBeenCalled();
	});
});

describe('one section does not take the page down (US3, R12)', () => {
	test('a hanging section times out at 5000 ms on its own; the other eight answer', async () => {
		vi.useFakeTimers();
		vi.mocked(testStorage).mockReturnValue(new Promise(() => undefined));

		let done = false;
		const pending = read().then((status) => {
			done = true;
			return status;
		});

		await vi.advanceTimersByTimeAsync(SECTION_TIMEOUT_MS - 1);
		expect(done).toBe(false);
		await vi.advanceTimersByTimeAsync(1);

		const status = await pending;
		expect(status.sections.storage).toEqual({ status: 'error', error: 'TIMEOUT' });
		for (const name of SECTIONS.filter((n) => n !== 'storage')) {
			expect(status.sections[name as keyof typeof status.sections].status).toBe('ok');
		}
		expect(logger.warn.mock.calls).toEqual([['[status] storage in ERROR state: TIMEOUT']]);
	});

	test('a section that throws synchronously only fails itself', async () => {
		vi.mocked(checkMigrations).mockImplementation(() => {
			throw Object.assign(new Error('boom'), { code: 'EACCES' });
		});
		const status = await read();

		expect(status.sections.migrations).toEqual({ status: 'error', error: 'EACCES' });
		expect(status.sections.database.status).toBe('ok');
	});
});
