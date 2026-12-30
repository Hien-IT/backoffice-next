// Backoffice (spec 042, D-237.2): migration 20261219A on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261219A-create-backoffice-endpoints.js';
import { BACKOFFICE_MIGRATIONS } from './index.js';

const TABLE = 'backoffice_endpoints';

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
});

afterEach(async () => {
	await db.destroy();
});

const row = (over: Record<string, unknown> = {}) => ({
	id: '0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21',
	name: 'Orders',
	method: 'GET',
	path: '/orders/:status',
	path_shape: '/orders/:',
	...over,
});

test('version and name; listed after 20261205C', () => {
	expect(version).toBe('20261219A');
	expect(name).toBe('Create Backoffice Endpoints');
	expect(BACKOFFICE_MIGRATIONS.map((m) => m.version).slice(8, 10)).toEqual(['20261205C', '20261219A']);
});

test('creates backoffice_endpoints with the columns and nullability of the data model', async () => {
	await up(db);

	const columns = await createInspector(db).columnInfo(TABLE);
	const nullable = Object.fromEntries(columns.map((c) => [c.name, c.is_nullable]));

	expect(Object.keys(nullable).sort()).toEqual(
		[
			'id',
			'name',
			'method',
			'path',
			'path_shape',
			'status',
			'params',
			'sql',
			'steps',
			'policies',
			'row_limit',
			'timeout',
			'date_created',
			'user_created',
			'date_updated',
			'user_updated',
		].sort(),
	);

	expect(nullable).toMatchObject({
		name: false,
		method: false,
		path: false,
		path_shape: false,
		status: false,
		params: true,
		sql: true,
		steps: true,
		policies: true,
		row_limit: false,
		timeout: false,
		date_created: false,
		user_created: true,
		date_updated: true,
		user_updated: true,
	});
});

test('defaults: status active, row_limit 100, timeout 5, date_created set', async () => {
	await up(db);
	await db.insert(row()).into(TABLE);

	const [stored] = await db.select('*').from(TABLE);

	expect(stored).toMatchObject({ status: 'active', row_limit: 100, timeout: 5, date_updated: null });
	expect(stored.date_created).toBeTruthy();
});

test('(method, path) and (method, path_shape) are unique, no foreign key', async () => {
	await up(db);

	expect(await createInspector(db).foreignKeys(TABLE)).toEqual([]);

	await db.insert(row()).into(TABLE);
	// Same method and path.
	await expect(db.insert(row({ id: 'a', path_shape: '/x' })).into(TABLE)).rejects.toThrow();
	// Same method and shape (/orders/:state).
	await expect(db.insert(row({ id: 'b', path: '/orders/:state' })).into(TABLE)).rejects.toThrow();
	// Another method takes the same path.
	await expect(db.insert(row({ id: 'c', method: 'POST' })).into(TABLE)).resolves.toBeDefined();
});

test('runs again without error and keeps the rows', async () => {
	await up(db);
	await db.insert(row()).into(TABLE);

	await up(db);

	expect(await db.count('* as count').from(TABLE)).toEqual([{ count: 1 }]);
});

test('touches no directus_* table and adds no directus_fields row', async () => {
	const before = await db.count('* as count').from('directus_fields');

	await up(db);

	expect(await db.count('* as count').from('directus_fields')).toEqual(before);
});

// CI 40298326039: two processes without a shared lock run up at once (no Redis).
test('concurrent runs: a table another process created first is not an error', async () => {
	await up(db);
	const hasTable = vi.spyOn(db.schema, 'hasTable').mockResolvedValueOnce(false);

	await expect(up(db)).resolves.toBeUndefined();
	hasTable.mockRestore();
});
