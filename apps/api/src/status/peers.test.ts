// Backoffice (spec 040, D-224.2, research R17–R19, contracts/tests.md "Bổ sung D-224.2"): asking every instance on the
// bus. The other instances are played by the test on a local bus; the instance list (registry) and readStatus are mocked.
import { hostname } from 'node:os';
import { type Bus, createBus } from '@backoffice/memory';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { redisConfigAvailable } from '../redis/index.js';
import { getSchema } from '../schema/get-database-schema.js';
import { onServerShutdown } from '../shutdown.js';
import { BACKOFFICE_VERSION } from '../version.js';
import { PEER_WAIT_MS, readClusterStatus, startStatusPeers } from './peers.js';
import { HEARTBEAT_MS, listEntries, removeEntry, writeEntry } from './registry.js';
import { readStatus } from './status.js';

const state = vi.hoisted(() => ({ bus: undefined as unknown as Bus }));

vi.mock('../bus/index.js', () => ({ useBus: () => state.bus }));
vi.mock('../redis/index.js', () => ({ redisConfigAvailable: vi.fn() }));
vi.mock('../database/index.js', () => ({ default: () => 'knex' }));
vi.mock('../schema/get-database-schema.js', () => ({ getSchema: vi.fn() }));
vi.mock('../shutdown.js', () => ({ onServerShutdown: vi.fn() }));
vi.mock('@backoffice/utils/node', async (importOriginal) => ({
	...(await importOriginal<typeof import('@backoffice/utils/node')>()),
	processId: () => 'self',
}));
// The real status.js loads the whole service tree; `worst` is the same one-liner (status.test.ts covers it).
vi.mock('./status.js', () => {
	const rank = { ok: 0, warn: 1, error: 2 } as const;
	type Level = keyof typeof rank;
	return {
		readStatus: vi.fn(),
		worst: (levels: Level[]) => levels.reduce<Level>((a, b) => (rank[b] > rank[a] ? b : a), 'ok'),
	};
});
vi.mock('./registry.js', () => ({
	HEARTBEAT_MS: 10_000,
	writeEntry: vi.fn(async () => undefined),
	removeEntry: vi.fn(async () => undefined),
	listEntries: vi.fn(),
}));

const ASK = 'backoffice-status:ask';
const ANSWER = 'backoffice-status:answer';

const sections = (level: 'ok' | 'warn' | 'error') => ({ app: { status: level }, flows: { status: 'ok' } });
const OWN = { status: 'ok', instance: hostname(), sections: sections('ok') };
const context = { knex: 'caller-knex', schema: { caller: true }, accountability: { admin: true, user: 'u' } } as any;

const entry = (id: string, name: string, last_seen_ms = 0) => ({ id, name, version: '1.4.0', last_seen_ms });
const answer = (id: string, from: string, name: string, level: 'ok' | 'warn' | 'error' = 'ok') => ({
	id,
	from,
	name,
	version: '1.4.0',
	data: { status: level, instance: name, sections: sections(level) },
});

/** Plays other instances: answers every question with the given answers. */
function others(...replies: [from: string, name: string, level?: 'ok' | 'warn' | 'error'][]) {
	const asks: unknown[] = [];
	void state.bus.subscribe(ASK, (ask: any) => {
		asks.push(ask);
		for (const [from, name, level] of replies) void state.bus.publish(ANSWER, answer(ask.id, from, name, level));
	});
	return asks;
}

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers();
	state.bus = createBus({ type: 'local' });
	vi.mocked(redisConfigAvailable).mockReturnValue(true);
	vi.mocked(readStatus).mockResolvedValue(OWN as any);
	vi.mocked(getSchema).mockResolvedValue({ system: true } as any);
	vi.mocked(listEntries).mockResolvedValue([entry('self', hostname())]);
});

afterEach(() => {
	vi.useRealTimers();
});

describe('startStatusPeers (R19)', () => {
	test('without Redis: no entry, no timer, no channel, no shutdown task', async () => {
		vi.mocked(redisConfigAvailable).mockReturnValue(false);
		startStatusPeers();
		await state.bus.publish(ASK, { id: 'q0', origin: 'b' });
		await vi.advanceTimersByTimeAsync(3 * HEARTBEAT_MS);

		expect(writeEntry).not.toHaveBeenCalled();
		expect(readStatus).not.toHaveBeenCalled();
		expect(onServerShutdown).not.toHaveBeenCalled();
	});

	test('with Redis: the entry is written now and every 10 s, and removed by the shutdown task', async () => {
		startStatusPeers();
		await flush();
		expect(writeEntry).toHaveBeenCalledTimes(1);

		await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
		expect(writeEntry).toHaveBeenCalledTimes(2);

		await vi.mocked(onServerShutdown).mock.calls[0]![0]();
		expect(removeEntry).toHaveBeenCalledOnce();
		await vi.advanceTimersByTimeAsync(3 * HEARTBEAT_MS);
		expect(writeEntry).toHaveBeenCalledTimes(2);
	});
});

describe('answering a question (R17)', () => {
	test('a question of another instance is answered once, with the status read in the system context', async () => {
		startStatusPeers();
		const answers: unknown[] = [];
		void state.bus.subscribe(ANSWER, (a) => answers.push(a));

		await state.bus.publish(ASK, { id: 'q1', origin: 'b' });
		await flush();
		await state.bus.publish(ASK, { id: 'q1', origin: 'b' });
		await flush();

		expect(readStatus).toHaveBeenCalledOnce();
		expect(readStatus).toHaveBeenCalledWith({ knex: 'knex', schema: { system: true }, accountability: null });
		// Exactly the fields of the contract: the data is the filtered status, nothing else travels on the bus.
		expect(answers).toEqual([{ id: 'q1', from: 'self', name: hostname(), version: BACKOFFICE_VERSION, data: OWN }]);
	});

	test('malformed questions and questions of this instance are not answered', async () => {
		startStatusPeers();

		for (const ask of [{ id: 'bad id!', origin: 'b' }, { id: 'q2' }, 'q3', null, { id: 'q4', origin: 'self' }])
			await state.bus.publish(ASK, ask);
		await flush();

		expect(readStatus).not.toHaveBeenCalled();
	});

	test('an instance that cannot read its schema answers nothing', async () => {
		vi.mocked(getSchema).mockRejectedValue(new Error('db down'));
		startStatusPeers();
		const answers: unknown[] = [];
		void state.bus.subscribe(ANSWER, (a) => answers.push(a));

		await state.bus.publish(ASK, { id: 'q5', origin: 'b' });
		await flush();

		expect(answers).toEqual([]);
	});
});

describe('readClusterStatus (R17, R18)', () => {
	test('without Redis: only this instance, nobody asked, the lot-1 keys unchanged', async () => {
		vi.mocked(redisConfigAvailable).mockReturnValue(false);

		expect(await readClusterStatus(context)).toEqual({
			...OWN,
			peers_unreachable: false,
			instances: [
				{
					id: 'self',
					name: hostname(),
					version: BACKOFFICE_VERSION,
					coordinator: true,
					answered: true,
					status: 'ok',
					sections: OWN.sections,
				},
			],
		});
		expect(readStatus).toHaveBeenCalledWith(context);
		expect(listEntries).not.toHaveBeenCalled();
	});

	test('every listed instance answers: done before the wait, sorted by name, overall is the worst', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockResolvedValue([entry('self', hostname()), entry('b', 'zz-node'), entry('c', '00-node')]);
		const asks = others(['b', 'zz-node', 'warn'], ['c', '00-node']);

		const status = await readClusterStatus(context);

		expect(asks).toEqual([{ id: expect.stringMatching(/^[A-Za-z0-9_-]{1,32}$/), origin: 'self' }]);
		expect(status.status).toBe('warn');
		expect(status.instance).toBe(hostname());
		expect(status.sections).toBe(OWN.sections);
		expect(status.peers_unreachable).toBe(false);
		expect(status.instances.map((i) => [i.id, i.coordinator, i.answered, i.status])).toEqual([
			['c', false, true, 'ok'],
			['self', true, true, 'ok'],
			['b', false, true, 'warn'],
		]);
		expect(status.instances[2]).toEqual({
			id: 'b',
			name: 'zz-node',
			version: '1.4.0',
			coordinator: false,
			answered: true,
			status: 'warn',
			sections: sections('warn'),
		});
	});

	test('a silent instance is "no answer" (error) after 6 s; a late answer is ignored', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockResolvedValue([entry('self', hostname()), entry('b', 'zz-node', 4_000)]);
		const asks = others();
		let status: Awaited<ReturnType<typeof readClusterStatus>> | undefined;

		void readClusterStatus(context).then((s) => (status = s));
		await vi.advanceTimersByTimeAsync(PEER_WAIT_MS - 1);
		expect(status).toBeUndefined();

		await vi.advanceTimersByTimeAsync(1);
		expect(status!.status).toBe('error');
		expect(status!.instances[1]).toEqual({
			id: 'b',
			name: 'zz-node',
			version: '1.4.0',
			coordinator: false,
			answered: false,
			status: 'error',
			last_seen_ms: 4_000,
		});

		await state.bus.publish(ANSWER, answer((asks[0] as any).id, 'b', 'zz-node'));
		expect(status!.instances[1]!.answered).toBe(false);
	});

	test('an instance not yet listed is kept when it answers in time; one answer per instance', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockResolvedValue([entry('self', hostname()), entry('b', 'zz-node')]);
		others(['x', '00-new-node', 'error'], ['b', 'zz-node'], ['b', 'zz-node', 'error'], ['self', 'fake']);

		const status = await readClusterStatus(context);

		expect(status.instances.map((i) => [i.id, i.status])).toEqual([
			['x', 'error'],
			['self', 'ok'],
			['b', 'ok'],
		]);
		expect(status.status).toBe('error');
	});

	test('the list failing: peers_unreachable, only this instance, overall error', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockRejectedValue(new Error('ECONNREFUSED'));

		const status = await readClusterStatus(context);

		expect(status.peers_unreachable).toBe(true);
		expect(status.status).toBe('error');
		expect(status.instances.map((i) => i.id)).toEqual(['self']);
	});

	test('the question failing to go out: peers_unreachable', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockResolvedValue([entry('self', hostname()), entry('b', 'zz-node')]);
		vi.spyOn(state.bus, 'publish').mockRejectedValue(new Error('closed'));

		const status = await readClusterStatus(context);

		expect(status.peers_unreachable).toBe(true);
		expect(status.instances.map((i) => i.id)).toEqual(['self']);
	});

	test('a list read that hangs ends at the wait limit as peers_unreachable', async () => {
		startStatusPeers();
		vi.mocked(listEntries).mockReturnValue(new Promise(() => undefined));
		let status: Awaited<ReturnType<typeof readClusterStatus>> | undefined;

		void readClusterStatus(context).then((s) => (status = s));
		await vi.advanceTimersByTimeAsync(PEER_WAIT_MS);

		expect(status!.peers_unreachable).toBe(true);
		expect(status!.instances.map((i) => i.id)).toEqual(['self']);
	});
});
