// Backoffice (spec 038, D-222): migration 20261205C on SQLite in memory, on the tables the seeds and 20261202A create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { up as upPolicies } from './20261202A-create-password-policies.js';
import { name, up, version } from './20261205C-add-login-lockout.js';
import { BACKOFFICE_MIGRATIONS } from './index.js';

const POLICIES = 'backoffice_password_policies';
const RULES = ['lockout_attempts', 'lockout_minutes'];

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
	// The seeds predate directus_policies (a DR migration creates it); 20261202A adds a column to it.
	await db.schema.createTable('directus_policies', (t) => t.uuid('id').primary());
	await upPolicies(db);
});

afterEach(async () => {
	await db.destroy();
});

const fieldRows = () =>
	db
		.select('field', 'special', 'interface', 'width', 'note', 'translations', 'hidden', 'readonly')
		.from('directus_fields')
		.where({ collection: 'directus_users', field: 'bo_locked_until' });

const nullable = async (table: string) =>
	Object.fromEntries((await createInspector(db).columnInfo(table)).map((c) => [c.name, c.is_nullable]));

test('version and name; listed after 20261205B', () => {
	expect(version).toBe('20261205C');
	expect(name).toBe('Add Login Lockout');
	expect(BACKOFFICE_MIGRATIONS.map((m) => m.version).slice(-3, -1)).toEqual(['20261205B', '20261205C']);
});

test('adds three nullable columns; existing rows read as null', async () => {
	await db.insert({ id: '00000000-0000-4000-8000-000000000001', email: 'a@example.com' }).into('directus_users');
	await db.insert({ id: '00000000-0000-4000-8000-000000000002', name: 'Old' }).into(POLICIES);

	await up(db);

	const policies = await nullable(POLICIES);
	for (const column of RULES) expect(policies[column], column).toBe(true);
	expect((await nullable('directus_users'))['bo_locked_until']).toBe(true);

	expect(await db.select(RULES).from(POLICIES)).toEqual([{ lockout_attempts: null, lockout_minutes: null }]);
	expect(await db.select('bo_locked_until').from('directus_users')).toEqual([{ bo_locked_until: null }]);
});

test('adds one hidden, read-only directus_fields row with en-US and vi-VN labels; none for the policy columns', async () => {
	await up(db);

	const rows = (await fieldRows()).map((r) => ({
		...r,
		translations: JSON.parse(r.translations),
		hidden: Boolean(r.hidden),
		readonly: Boolean(r.readonly),
	}));

	expect(rows).toEqual([
		{
			field: 'bo_locked_until',
			special: 'cast-timestamp',
			interface: 'datetime',
			width: 'half',
			note: null,
			translations: [
				{ language: 'en-US', translation: 'Locked Until' },
				{ language: 'vi-VN', translation: 'Khóa tới' },
			],
			hidden: true,
			readonly: true,
		},
	]);

	expect(await db.select('id').from('directus_fields').where({ collection: POLICIES })).toEqual([]);
});

test('runs again without error and without duplicate rows', async () => {
	await up(db);
	await up(db);

	expect(await fieldRows()).toHaveLength(1);
});

// Two processes without a shared lock run up at once (like CI 40298326039 for 20261026A).
test('concurrent runs: a column another process added first and duplicate field rows are not errors', async () => {
	await db.schema.alterTable(POLICIES, (table) => table.integer('lockout_attempts').nullable());
	const hasColumn = vi.spyOn(db.schema, 'hasColumn').mockResolvedValueOnce(false);
	const dup = { collection: 'directus_users', field: 'bo_locked_until', interface: 'datetime' };
	await db.insert([dup, dup]).into('directus_fields');

	await up(db);
	hasColumn.mockRestore();

	expect(Object.keys(await nullable(POLICIES))).toEqual(expect.arrayContaining(RULES));
	expect(await fieldRows()).toHaveLength(1);
});
