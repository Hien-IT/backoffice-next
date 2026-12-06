// Backoffice (spec 040, D-224.2, research R16): the list of running instances in Redis, so the status page can name an
// instance that does not answer. One expiring key per instance, written every 10 s with a 30 s life, plus a set of ids;
// the keys follow the bus namespace, so instances of another bus are not listed. DR never reads or writes them.
import { hostname } from 'node:os';
import { useEnv } from '@backoffice/env';
import { processId } from '@backoffice/utils/node';
import { useRedis } from '../redis/index.js';
import { BACKOFFICE_VERSION } from '../version.js';

export const HEARTBEAT_MS = 10_000;
export const ENTRY_TTL_MS = 30_000;

export interface InstanceEntry {
	id: string;
	name: string;
	version: string;
	/** Time since the last write, by the Redis clock (PTTL), so clocks of the machines do not matter. */
	last_seen_ms: number;
}

function keys() {
	const prefix = `backoffice:status:${(useEnv()['REDIS_BUS_NAMESPACE'] as string | undefined) ?? 'directus:bus'}`;
	return { set: `${prefix}:instances`, entry: (id: string) => `${prefix}:instance:${id}` };
}

function parse(value: unknown): { name: string; version: string } | null {
	try {
		const { name, version } = JSON.parse(value as string);
		return typeof name === 'string' && typeof version === 'string' ? { name, version } : null;
	} catch {
		return null;
	}
}

/** Writes this instance's entry; a Redis error is left to the Redis section of the status. */
export async function writeEntry(): Promise<void> {
	const { set, entry } = keys();
	const id = processId();

	try {
		await useRedis()
			.pipeline()
			.set(entry(id), JSON.stringify({ name: hostname(), version: BACKOFFICE_VERSION }), 'PX', ENTRY_TTL_MS)
			.sadd(set, id)
			.exec();
	} catch {
		// Nothing to do: the next write tries again.
	}
}

/** The live entries; ids whose key has expired leave the set. Throws when Redis cannot be read. */
export async function listEntries(): Promise<InstanceEntry[]> {
	const { set, entry } = keys();
	const redis = useRedis();
	const ids = await redis.smembers(set);
	if (ids.length === 0) return [];

	const pipeline = redis.pipeline();
	for (const id of ids) pipeline.get(entry(id)).pttl(entry(id));
	const results = (await pipeline.exec()) ?? [];

	const entries: InstanceEntry[] = [];
	const expired: string[] = [];

	ids.forEach((id, i) => {
		const [getError, value] = results[2 * i] ?? [];
		const ttl = Number(results[2 * i + 1]?.[1]);

		if (!getError && value === null) {
			expired.push(id);
			return;
		}

		const parsed = parse(value);
		if (parsed) entries.push({ id, ...parsed, last_seen_ms: Math.min(ENTRY_TTL_MS, Math.max(0, ENTRY_TTL_MS - ttl)) });
	});

	// shortcut: an instance that writes its entry between the reads above and this SREM is missing from the list until
	// its next write (at most 10 s); a Lua script would close that gap if it ever matters.
	if (expired.length > 0) await redis.srem(set, ...expired);

	return entries;
}

/** Removes this instance's entry on a clean stop (the shutdown task swallows a Redis error). */
export async function removeEntry(): Promise<void> {
	const { set, entry } = keys();
	const id = processId();
	await useRedis().pipeline().del(entry(id)).srem(set, id).exec();
}
