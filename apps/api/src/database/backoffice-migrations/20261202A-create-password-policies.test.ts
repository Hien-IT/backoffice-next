// Backoffice (spec 035, D-218.5, T003): migration 20261202A on SQLite in memory, on the tables the seeds create.
import { createInspector } from '@backoffice/schema';
import knex, { type Knex } from 'knex';
import { afterEach, beforeEach, expect, test } from 'vitest';
import runSeed from '../seeds/run.js';
import { name, up, version } from './20261202A-create-password-policies.js';

const POLICIES = 'backoffice_password_policies';
const HISTORY = 'backoffice_password_history';

let db: Knex;

beforeEach(async () => {
	db = knex({ client: 'sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
	await runSeed(db);
	// The seeds predate directus_policies (a DR migration creates it); Backoffice migrations run after those.
	if (!(await db.schema.hasTable('directus_policies'))) {
		await db.schema.createTable('directus_policies', (t) => {
			t.uuid('id').primary();
			t.string('name');
		});
	}
});

afterEach(async () => {
	await db.destroy();
});

const fieldRows = (collection: string) =>
	db
		.select('field', 'special', 'interface', 'width', 'note', 'translations', 'hidden', 'readonly')
		.from('directus_fields')
		.where({ collection, field: 'bo_password_policy' });

const columns = async (table: string) => (await createInspector(db).columnInfo(table)).map((c) => c.name).sort();

test('version and name', () => {
	expect(version).toBe('20261202A');
	expect(name).toBe('Create Password Policies');
});

test('creates the policy table with the rule columns, a unique name and no date column', async () => {
	await up(db);

	expect(await columns(POLICIES)).toEqual(
		[
			'expiry_days',
			'history_count',
			'id',
			'min_age_days',
			'min_length',
			'name',
			'regex',
			'require_lowercase',
			'require_number',
			'require_special',
			'require_uppercase',
		].sort(),
	);

	await db.insert({ id: '00000000-0000-4000-8000-000000000001', name: 'PCI-DSS' }).into(POLICIES);
	await expect(
		db.insert({ id: '00000000-0000-4000-8000-000000000002', name: 'PCI-DSS' }).into(POLICIES),
	).rejects.toThrow();

	const row = await db.select('*').from(POLICIES).first();
	expect(Number(row.require_uppercase)).toBe(0);
	expect(row.min_length).toBeNull();
	expect(row.regex).toBeNull();
});

test('creates the history table: increments id, indexed user, hash, date_created defaulting to now', async () => {
	await up(db);

	expect(await columns(HISTORY)).toEqual(['date_created', 'id', 'password', 'user']);

	await db.insert({ user: '00000000-0000-4000-8000-000000000001', password: '$argon2id$x' }).into(HISTORY);
	await db.insert({ user: '00000000-0000-4000-8000-000000000001', password: '$argon2id$y' }).into(HISTORY);
	const rows = await db.select('id', 'date_created').from(HISTORY).orderBy('id');
	expect(rows.map((r) => r.id)).toEqual([1, 2]);
	expect(rows[0].date_created).not.toBeNull();

	const info = (await createInspector(db).columnInfo(HISTORY)).find((c) => c.name === 'date_created');
	expect(info?.is_nullable).toBe(false);
});

test('adds a nullable bo_password_policy column to directus_settings and directus_policies with their field rows', async () => {
	await up(db);

	for (const collection of ['directus_settings', 'directus_policies']) {
		const info = (await createInspector(db).columnInfo(collection)).find((c) => c.name === 'bo_password_policy');
		expect(info?.is_nullable).toBe(true);

		const rows = await fieldRows(collection);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ interface: 'input', width: 'half' });
		expect(rows[0].special).toBeNull();
		expect(rows[0].note).toBeNull();
		expect(Boolean(rows[0].hidden)).toBe(false);
		expect(Boolean(rows[0].readonly)).toBe(false);
		const translations = JSON.parse(rows[0].translations);
		expect(translations.map((t: { language: string }) => t.language)).toEqual(['en-US', 'vi-VN']);
	}

	expect(JSON.parse((await fieldRows('directus_settings'))[0].translations)[0].translation).toBe(
		'Default Password Policy',
	);
	expect(JSON.parse((await fieldRows('directus_policies'))[0].translations)[0].translation).toBe('Password Policy');
});

test('runs again without error or new rows', async () => {
	await up(db);
	await up(db);

	expect(await fieldRows('directus_settings')).toHaveLength(1);
	expect(await fieldRows('directus_policies')).toHaveLength(1);
});

test('finishes a run that stopped after the first table', async () => {
	await db.schema.createTable(POLICIES, (table) => {
		table.uuid('id').primary();
		table.string('name', 255).notNullable();
	});

	await up(db);

	expect(await db.schema.hasTable(HISTORY)).toBe(true);
	expect(await db.schema.hasColumn('directus_policies', 'bo_password_policy')).toBe(true);
});

test('keeps the first of two duplicate field rows', async () => {
	await up(db);
	await db
		.insert({ collection: 'directus_policies', field: 'bo_password_policy', interface: 'input' })
		.into('directus_fields');

	await up(db);

	expect(await fieldRows('directus_policies')).toHaveLength(1);
});
