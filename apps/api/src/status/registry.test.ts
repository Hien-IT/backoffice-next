// Backoffice (spec 040, D-224.2, research R16, contracts/tests.md "Bổ sung D-224.2"): the instance list in Redis, one
// expiring key per instance plus a set of ids, on a fake Redis client.
import { hostname } from 'node:os';
import { useEnv } from '@backoffice/env';
import { beforeEach, expect, test, vi } from 'vitest';
import { useRedis } from '../redis/index.js';
import { BACKOFFICE_VERSION } from '../version.js';
import { ENTRY_TTL_MS, listEntries, removeEntry, writeEntry } from './registry.js';

vi.mock('@backoffice/env');
vi.mock('../redis/index.js');
vi.mock('@backoffice/utils/node', () => ({ processId: () => 'self' }));

type Command = [string, ...unknown[]];

let commands: Command[][];
let results: [Error | null, unknown][];
let exec: ReturnType<typeof vi.fn>;
const redis = { pipeline: vi.fn(), smembers: vi.fn(), srem: vi.fn() };

function pipeline() {
	const batch: Command[] = [];
	commands.push(batch);
	const p: any = new Proxy(
		{},
		{
			get: (_target, name: string) =>
				name === 'exec'
					? exec
					: (...args: unknown[]) => {
							batch.push([name, ...args]);
							return p;
						},
		},
	);
	return p;
}

beforeEach(() => {
	vi.clearAllMocks();
	commands = [];
	results = [];
	exec = vi.fn(async () => results);
	redis.pipeline.mockImplementation(pipeline);
	vi.mocked(useRedis).mockReturnValue(redis as any);
	vi.mocked(useEnv).mockReturnValue({});
});

test('writeEntry sets the expiring entry and adds the id to the set in one pipeline', async () => {
	await writeEntry();

	expect(commands).toEqual([
		[
			[
				'set',
				'backoffice:status:directus:bus:instance:self',
				JSON.stringify({ name: hostname(), version: BACKOFFICE_VERSION }),
				'PX',
				ENTRY_TTL_MS,
			],
			['sadd', 'backoffice:status:directus:bus:instances', 'self'],
		],
	]);
	expect(exec).toHaveBeenCalledOnce();
});

test('the keys follow REDIS_BUS_NAMESPACE, so instances of another bus are not listed', async () => {
	vi.mocked(useEnv).mockReturnValue({ REDIS_BUS_NAMESPACE: 'other:bus' });
	redis.smembers.mockResolvedValue([]);

	await writeEntry();
	await listEntries();

	expect(commands[0]![1]).toEqual(['sadd', 'backoffice:status:other:bus:instances', 'self']);
	expect(redis.smembers).toHaveBeenCalledWith('backoffice:status:other:bus:instances');
});

test('a Redis error while writing the entry never throws (the Redis section reports it)', async () => {
	exec.mockRejectedValue(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }));
	await expect(writeEntry()).resolves.toBeUndefined();
});

test('listEntries returns live entries with the age of their last write by the Redis clock, and drops expired ids', async () => {
	redis.smembers.mockResolvedValue(['b', 'gone', 'a']);
	results = [
		[null, JSON.stringify({ name: 'node-b', version: '1.4.0' })],
		[null, 27_600],
		[null, null],
		[null, -2],
		[null, JSON.stringify({ name: 'node-a', version: '1.3.0' })],
		[null, 30_000],
	];

	expect(await listEntries()).toEqual([
		{ id: 'b', name: 'node-b', version: '1.4.0', last_seen_ms: 2_400 },
		{ id: 'a', name: 'node-a', version: '1.3.0', last_seen_ms: 0 },
	]);
	expect(commands[0]).toEqual([
		['get', 'backoffice:status:directus:bus:instance:b'],
		['pttl', 'backoffice:status:directus:bus:instance:b'],
		['get', 'backoffice:status:directus:bus:instance:gone'],
		['pttl', 'backoffice:status:directus:bus:instance:gone'],
		['get', 'backoffice:status:directus:bus:instance:a'],
		['pttl', 'backoffice:status:directus:bus:instance:a'],
	]);
	expect(redis.srem).toHaveBeenCalledWith('backoffice:status:directus:bus:instances', 'gone');
});

test('an empty set reads nothing more; a failing read throws to the caller', async () => {
	redis.smembers.mockResolvedValue([]);
	expect(await listEntries()).toEqual([]);
	expect(redis.pipeline).not.toHaveBeenCalled();
	expect(redis.srem).not.toHaveBeenCalled();

	redis.smembers.mockRejectedValue(new Error('down'));
	await expect(listEntries()).rejects.toThrow('down');
});

test('removeEntry deletes the entry and its id', async () => {
	await removeEntry();

	expect(commands).toEqual([
		[
			['del', 'backoffice:status:directus:bus:instance:self'],
			['srem', 'backoffice:status:directus:bus:instances', 'self'],
		],
	]);
});
