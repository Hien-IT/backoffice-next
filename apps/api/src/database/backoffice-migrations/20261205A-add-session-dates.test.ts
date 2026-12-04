// Backoffice (spec 036, D-220): migration 20261205A on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261205A-add-session-dates.js';

const COLUMNS = ['bo_date_created', 'bo_last_used'];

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
		.select('field', 'special', 'interface', 'width', 'note', 'translations', 'hidden', 'readonly')
		.from('directus_fields')
		.where({ collection: 'directus_sessions' })
		.whereIn('field', COLUMNS)
		.orderBy('field');

test('version and name', () => {
	expect(version).toBe('20261205A');
	expect(name).toBe('Add Session Dates');
});

test('adds two nullable columns; existing session rows read as null', async () => {
	const user = '00000000-0000-4000-8000-000000000001';
	await db.insert({ id: user, email: 'a@example.com' }).into('directus_users');
	await db
		.insert({ token: 't'.repeat(64), user, expires: new Date(Date.now() + 60_000), ip: '127.0.0.1' })
		.into('directus_sessions');

	await up(db);

	const info = await createInspector(db).columnInfo('directus_sessions');

	for (const column of COLUMNS) {
		const col = info.find((c) => c.name === column);
		expect(col, column).toBeDefined();
		expect(col!.is_nullable).toBe(true);
	}

	const [row] = await db.select(COLUMNS).from('directus_sessions');
	expect(row).toEqual({ bo_date_created: null, bo_last_used: null });
});

test('adds two hidden, read-only directus_fields rows with en-US and vi-VN labels', async () => {
	await up(db);

	const rows = (await fieldRows()).map((r) => ({
		...r,
		translations: JSON.parse(r.translations),
		hidden: Boolean(r.hidden),
		readonly: Boolean(r.readonly),
	}));

	const row = (field: string, en: string, vi: string) => ({
		field,
		special: null,
		interface: 'datetime',
		width: 'half',
		note: null,
		translations: [
			{ language: 'en-US', translation: en },
			{ language: 'vi-VN', translation: vi },
		],
		hidden: true,
		readonly: true,
	});

	expect(rows).toEqual([
		row('bo_date_created', 'Signed In', 'Đăng nhập lúc'),
		row('bo_last_used', 'Last Used', 'Dùng lần cuối'),
	]);
});

test('runs again without error and without duplicate rows', async () => {
	await up(db);
	await up(db);

	expect(await fieldRows()).toHaveLength(2);
});

// Two processes without a shared lock run up at once (like CI 40298326039 for 20261026A).
test('concurrent runs: a column another process added first and duplicate field rows are not errors', async () => {
	await db.schema.alterTable('directus_sessions', (table) => table.timestamp('bo_date_created').nullable());
	const hasColumn = vi.spyOn(db.schema, 'hasColumn').mockResolvedValueOnce(false);
	const dup = { collection: 'directus_sessions', field: 'bo_last_used', interface: 'datetime' };
	await db.insert([dup, dup]).into('directus_fields');

	await up(db);
	hasColumn.mockRestore();

	const columns = (await createInspector(db).columnInfo('directus_sessions')).map((c) => c.name);
	expect(columns).toEqual(expect.arrayContaining(COLUMNS));
	const rows = await fieldRows();
	expect(rows.map((r) => r.field)).toEqual(COLUMNS);
});

test('one column created before (schema apply) is kept; the other column and both field rows are added', async () => {
	await db.schema.alterTable('directus_sessions', (table) => table.timestamp('bo_last_used').nullable());

	await up(db);

	const columns = (await createInspector(db).columnInfo('directus_sessions')).map((c) => c.name);
	expect(columns).toEqual(expect.arrayContaining(COLUMNS));
	expect(await fieldRows()).toHaveLength(2);
});
