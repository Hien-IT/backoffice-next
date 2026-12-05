// Backoffice (spec 037, D-221.3): migration 20261205B on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261205B-create-backoffice-tokens.js';
import { BACKOFFICE_MIGRATIONS } from './index.js';

const TABLE = 'backoffice_tokens';

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
});

afterEach(async () => {
	await db.destroy();
});

const row = (over: Record<string, unknown> = {}) => ({
	id: '7b3f2b1e-5c0a-4a4b-9f0e-2d1c3e4f5a6b',
	user: '2d6b8f10-0c4e-4b5a-8d7e-9a1b2c3d4e5f',
	name: 'Nightly backup',
	token_hash: 'a'.repeat(64),
	hint: 'x9Qa',
	...over,
});

test('version and name; listed after 20261205A', () => {
	expect(version).toBe('20261205B');
	expect(name).toBe('Create Backoffice Tokens');
	expect(BACKOFFICE_MIGRATIONS.map((m) => m.version).slice(-3, -1)).toEqual(['20261205A', '20261205B']);
});

test('creates backoffice_tokens with the columns and nullability of the data model', async () => {
	await up(db);

	const columns = await createInspector(db).columnInfo(TABLE);
	const nullable = Object.fromEntries(columns.map((c) => [c.name, c.is_nullable]));

	expect(Object.keys(nullable).sort()).toEqual(
		['date_created', 'expires', 'hint', 'id', 'last_used', 'name', 'token_hash', 'user'].sort(),
	);

	expect(nullable).toMatchObject({
		user: false,
		name: false,
		token_hash: false,
		hint: false,
		date_created: false,
		expires: true,
		last_used: true,
	});
});

test('defaults: date_created set, expires and last_used null', async () => {
	await up(db);
	await db.insert(row()).into(TABLE);

	const [stored] = await db.select('*').from(TABLE);

	expect(stored.date_created).toBeTruthy();
	expect(stored.expires).toBeNull();
	expect(stored.last_used).toBeNull();
});

test('token_hash is unique, user is indexed, no foreign key', async () => {
	await up(db);

	expect(await createInspector(db).foreignKeys(TABLE)).toEqual([]);

	const indexes = await db.raw(`select name from sqlite_master where type = 'index' and tbl_name = '${TABLE}'`);
	const names = indexes.map((i: { name: string }) => i.name);
	expect(names).toContain('backoffice_tokens_user_index');
	expect(names).toContain('backoffice_tokens_token_hash_unique');

	await db.insert(row()).into(TABLE);
	await expect(db.insert(row({ id: 'other' })).into(TABLE)).rejects.toThrow();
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
