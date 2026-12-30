// Backoffice (spec 046, D-252): migration 20261231A on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261231A-add-default-save-action.js';

const TABLE = 'directus_settings';
const COLUMN = 'bo_default_save_action';

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
});

afterEach(async () => {
	await db.destroy();
});

const column = async () => (await createInspector(db).columnInfo(TABLE)).find((c) => c.name === COLUMN);
const fieldRows = () => db.select('*').from('directus_fields').where({ collection: TABLE, field: COLUMN });

test('version and name', () => {
	expect(version).toBe('20261231A');
	expect(name).toBe('Add Default Save Action');
});

test('adds a nullable string column without a default; the settings row there is reads as not chosen', async () => {
	await db.insert({ project_name: 'Acme' }).into(TABLE);

	await up(db);

	expect(await column()).toMatchObject({ is_nullable: true, default_value: null, max_length: 255 });
	expect(await db.select(COLUMN).from(TABLE).first()).toEqual({ [COLUMN]: null });
});

test('adds one directus_fields row: a clearable select of the three actions, en-US and vi-VN labels, no note', async () => {
	await up(db);

	const rows = await fieldRows();
	expect(rows).toHaveLength(1);

	const [row] = rows;
	expect(row).toMatchObject({ interface: 'select-dropdown', width: 'half', special: null, note: null, sort: null });
	expect(Boolean(row.hidden)).toBe(false);
	expect(Boolean(row.readonly)).toBe(false);
	expect(JSON.parse(row.options)).toEqual({
		placeholder: '$t:save_and_quit',
		allowNone: true,
		choices: [
			{ text: '$t:save_and_quit', value: 'save-and-quit' },
			{ text: '$t:save_and_stay', value: 'save-and-stay' },
			{ text: '$t:save_and_create_new', value: 'save-and-create-new' },
		],
	});
	expect(JSON.parse(row.translations)).toEqual([
		{ language: 'en-US', translation: 'Default Save Action' },
		{ language: 'vi-VN', translation: 'Hành động mặc định khi lưu' },
	]);
});

test('runs again without error, without a second row, and keeps the chosen value', async () => {
	await db.insert({ project_name: 'Acme' }).into(TABLE);
	await up(db);
	await db(TABLE).update({ [COLUMN]: 'save-and-stay' });

	await up(db);

	expect(await fieldRows()).toHaveLength(1);
	expect(await db.select(COLUMN).from(TABLE).first()).toEqual({ [COLUMN]: 'save-and-stay' });
});

// Two processes without a shared lock run up at once (like CI 40298326039 for 20261026A).
test('concurrent runs: a column another process added first is no error, the first of two field rows stays', async () => {
	await db.schema.alterTable(TABLE, (table) => table.string(COLUMN));
	const hasColumn = vi.spyOn(db.schema, 'hasColumn').mockResolvedValueOnce(false);
	const row = { collection: TABLE, field: COLUMN, interface: 'input' };
	await db.insert([row, row]).into('directus_fields');
	const [first] = await db.select('id').from('directus_fields').where({ field: COLUMN }).orderBy('id');

	await up(db);
	hasColumn.mockRestore();

	expect((await fieldRows()).map((r) => r.id)).toEqual([first.id]);
	expect(await column()).toBeDefined();
});

test('a column created before (schema apply) is kept and the field row is added', async () => {
	await db.schema.alterTable(TABLE, (table) => table.string(COLUMN, 100));

	await up(db);

	expect((await column())!.max_length).toBe(100);
	expect(await fieldRows()).toHaveLength(1);
});
