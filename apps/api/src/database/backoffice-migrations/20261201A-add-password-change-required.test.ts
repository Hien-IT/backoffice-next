// Backoffice (spec 034, D-217): migration 20261201A on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261201A-add-password-change-required.js';

const COLUMN = 'bo_password_change_required';

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
});

afterEach(async () => {
	await db.destroy();
});

const fieldRows = () =>
	db
		.select('field', 'special', 'interface', 'width', 'note', 'translations', 'hidden', 'readonly', 'sort')
		.from('directus_fields')
		.where({ collection: 'directus_users', field: COLUMN });

test('version and name', () => {
	expect(version).toBe('20261201A');
	expect(name).toBe('Add Password Change Required');
});

test('adds a nullable boolean column defaulting to false; existing users read as off', async () => {
	await db.insert({ id: '00000000-0000-4000-8000-000000000001', email: 'a@example.com' }).into('directus_users');

	await up(db);

	const info = (await createInspector(db).columnInfo('directus_users')).find((c) => c.name === COLUMN);
	expect(info).toBeDefined();
	expect(info!.is_nullable).toBe(true);
	expect(String(info!.default_value)).toMatch(/^(false|0|'0')$/);

	const [row] = await db.select(COLUMN).from('directus_users').where({ email: 'a@example.com' });
	// false, 0 or null all mean off (data-model).
	expect(Boolean(Number(row[COLUMN]))).toBe(false);
});

test('adds one directus_fields row: boolean interface, half width, no note, en-US and vi-VN labels', async () => {
	await up(db);

	const rows = (await fieldRows()).map((r) => ({ ...r, translations: JSON.parse(r.translations) }));

	expect(rows).toEqual([
		{
			field: COLUMN,
			special: 'cast-boolean',
			interface: 'boolean',
			width: 'half',
			note: null,
			translations: [
				{ language: 'en-US', translation: 'Require Password Change at Login' },
				{ language: 'vi-VN', translation: 'Bắt đổi mật khẩu khi đăng nhập' },
			],
			hidden: expect.anything(),
			readonly: expect.anything(),
			sort: null,
		},
	]);
	expect(Boolean(rows[0]!.hidden)).toBe(false);
	expect(Boolean(rows[0]!.readonly)).toBe(false);
});

test('runs again without error and without a duplicate row', async () => {
	await up(db);
	await up(db);

	expect(await fieldRows()).toHaveLength(1);
});

// Two processes without a shared lock run up at once (like CI 40298326039 for 20261026A).
test('concurrent runs: a column another process added first and duplicate field rows are not errors', async () => {
	await db.schema.alterTable('directus_users', (table) => table.boolean(COLUMN).defaultTo(false));
	const hasColumn = vi.spyOn(db.schema, 'hasColumn').mockResolvedValueOnce(false);
	const row = { collection: 'directus_users', field: COLUMN, interface: 'boolean' };
	await db.insert([row, row]).into('directus_fields');

	await up(db);
	hasColumn.mockRestore();

	const rows = await db.select('id').from('directus_fields').where({ collection: 'directus_users', field: COLUMN });
	expect(rows).toHaveLength(1);
	const columns = (await createInspector(db).columnInfo('directus_users')).map((c) => c.name);
	expect(columns).toContain(COLUMN);
});

test('a column created before (schema apply) is kept and the field row is added', async () => {
	await db.schema.alterTable('directus_users', (table) => table.boolean(COLUMN).defaultTo(true));

	await up(db);

	const info = (await createInspector(db).columnInfo('directus_users')).find((c) => c.name === COLUMN);
	expect(String(info!.default_value)).toMatch(/^(true|1|'1')$/);
	expect(await fieldRows()).toHaveLength(1);
});
