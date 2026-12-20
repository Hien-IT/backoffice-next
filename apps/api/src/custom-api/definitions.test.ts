// Backoffice (spec 042, T027, research R5): the per-process copy of the active endpoints, cleared through the bus and
// read again after 60 s.
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { up } from '../database/backoffice-migrations/20261219A-create-backoffice-endpoints.js';
import { _resetDefinitions, CHANNEL, getActiveEndpoints, MAX_AGE_MS, reloadDefinitions } from './definitions.js';

const bus = vi.hoisted(() => ({
	handlers: new Map<string, (message: unknown) => void>(),
	published: [] as unknown[],
}));

const warn = vi.hoisted(() => vi.fn());
vi.mock('../logger/index.js', () => ({ useLogger: () => ({ warn }) }));

vi.mock('../bus/index.js', () => ({
	useBus: () => ({
		subscribe: (channel: string, handler: (message: unknown) => void) => bus.handlers.set(channel, handler),
		publish: async (channel: string, message: unknown) => bus.published.push([channel, message]),
	}),
}));

let db: Knex;

const row = (path: string, status = 'active') => ({
	id: crypto.randomUUID(),
	name: path,
	method: 'GET',
	path,
	path_shape: path,
	status,
	params: '[{"name":"x","in":"query","type":"string"}]',
	sql: 'select 1',
	policies: '[]',
});

beforeEach(async () => {
	_resetDefinitions();
	bus.handlers.clear();
	bus.published = [];
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await up(db);
	await db('backoffice_endpoints').insert([row('/a'), row('/b', 'inactive')]);
});

afterEach(async () => {
	vi.useRealTimers();
	await db.destroy();
});

test('only active rows, JSON columns parsed, numbers as numbers', async () => {
	const endpoints = await getActiveEndpoints(db, 'sqlite');

	expect(endpoints).toHaveLength(1);
	expect(endpoints[0]).toMatchObject({
		path: '/a',
		params: [{ name: 'x' }],
		policies: [],
		steps: null,
		row_limit: 100,
		timeout: 5,
	});
});

test('a row that breaks the save rules (written past the service) is not served, with a warning', async () => {
	await db('backoffice_endpoints').insert([
		{ ...row('/del'), sql: 'delete from orders' },
		{ ...row('/secret'), sql: 'select password from directus_users' },
	]);
	warn.mockClear();

	expect((await getActiveEndpoints(db, 'sqlite')).map((e) => e.path)).toEqual(['/a']);
	expect(warn).toHaveBeenCalledTimes(2);
	expect(warn.mock.calls.join(' ')).toContain('/del');
	expect(warn.mock.calls.join(' ')).not.toContain('delete from');
});

test('kept until a reload message, from this process or another replica', async () => {
	const first = await getActiveEndpoints(db, 'sqlite');
	await db('backoffice_endpoints').insert(row('/c'));

	expect(await getActiveEndpoints(db, 'sqlite')).toBe(first);

	bus.handlers.get(CHANNEL)!({ type: 'reload' });
	expect((await getActiveEndpoints(db, 'sqlite')).map((e) => e.path)).toEqual(['/a', '/c']);

	await db('backoffice_endpoints').where({ path: '/c' }).delete();
	await reloadDefinitions();
	expect(bus.published).toEqual([[CHANNEL, { type: 'reload' }]]);
	expect((await getActiveEndpoints(db, 'sqlite')).map((e) => e.path)).toEqual(['/a']);
});

test('G-8: a lost message keeps the old copy at most 60 s', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	await getActiveEndpoints(db, 'sqlite');
	await db('backoffice_endpoints').insert(row('/c'));

	vi.setSystemTime(Date.now() + MAX_AGE_MS - 1);
	expect(await getActiveEndpoints(db, 'sqlite')).toHaveLength(1);

	vi.setSystemTime(Date.now() + 2);
	expect(await getActiveEndpoints(db, 'sqlite')).toHaveLength(2);
});

test('a reload during a read does not keep what that read saw', async () => {
	const reading = getActiveEndpoints(db, 'sqlite');
	bus.handlers.get(CHANNEL)!({ type: 'reload' });
	await reading;

	await db('backoffice_endpoints').insert(row('/c'));
	expect(await getActiveEndpoints(db, 'sqlite')).toHaveLength(2);
});
