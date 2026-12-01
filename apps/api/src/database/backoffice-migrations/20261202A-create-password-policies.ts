// Backoffice (spec 035, D-218.5, data-model.md): named password policies and the password history of local users.
// - backoffice_password_policies: one rule set per row; id uuid v4 written by the service (system collection, 027).
//   No date column: nothing reads it and it would make two environments differ in Environment Sync (research R1).
// - backoffice_password_history: one argon2 hash copy of a user per row, at most 10 per user (the service trims). The
//   id order is the write order; no foreign key, like backoffice_passkeys. The hash column is concealed through a
//   system field in libs/system-data (research R13), so it has no directus_fields row.
// - bo_password_policy on directus_settings (system default) and directus_policies (per access policy): a uuid, no
//   foreign key; null or an id with no row means none. Their directus_fields rows keep the Data Model of both apps from
//   listing them as "Database Only"; the Backoffice app shows them as selects, DR as plain inputs (D-218.3).
// Re-runnable, and safe when two processes without a shared lock run it at once.
import type { Knex } from 'knex';

export const version = '20261202A';
export const name = 'Create Password Policies';

const POLICIES = 'backoffice_password_policies';
const HISTORY = 'backoffice_password_history';
const COLUMN = 'bo_password_policy';

const FIELDS = [
	{ collection: 'directus_settings', en: 'Default Password Policy', vi: 'Password policy mặc định' },
	{ collection: 'directus_policies', en: 'Password Policy', vi: 'Password policy' },
];

async function createTable(knex: Knex, table: string, build: (t: Knex.CreateTableBuilder) => void): Promise<void> {
	if (await knex.schema.hasTable(table)) return;

	try {
		await knex.schema.createTable(table, build);
	} catch (error) {
		// Another process without a shared lock created it first.
		if (!(await knex.schema.hasTable(table))) throw error;
	}
}

export async function up(knex: Knex): Promise<void> {
	await createTable(knex, POLICIES, (table) => {
		table.uuid('id').primary().notNullable();
		table.string('name', 255).notNullable().unique('backoffice_password_policies_name_unique');
		table.integer('min_length').nullable();
		table.boolean('require_uppercase').nullable().defaultTo(false);
		table.boolean('require_lowercase').nullable().defaultTo(false);
		table.boolean('require_number').nullable().defaultTo(false);
		table.boolean('require_special').nullable().defaultTo(false);
		table.integer('expiry_days').nullable();
		table.integer('min_age_days').nullable();
		table.integer('history_count').nullable();
		table.text('regex').nullable();
	});

	await createTable(knex, HISTORY, (table) => {
		table.increments('id').primary();
		table.uuid('user').notNullable().index('backoffice_password_history_user_index');
		table.string('password', 255).notNullable();
		// A default so MySQL 5.7 does not give the first timestamp ON UPDATE CURRENT_TIMESTAMP; the service writes it.
		table.timestamp('date_created').notNullable().defaultTo(knex.fn.now());
	});

	for (const { collection, en, vi } of FIELDS) {
		if (!(await knex.schema.hasColumn(collection, COLUMN))) {
			try {
				await knex.schema.alterTable(collection, (table) => {
					table.uuid(COLUMN).nullable();
				});
			} catch (error) {
				if (!(await knex.schema.hasColumn(collection, COLUMN))) throw error;
			}
		}

		const where = { collection, field: COLUMN };

		if ((await knex.select('id').from('directus_fields').where(where)).length === 0) {
			await knex
				.insert({
					...where,
					interface: 'input',
					width: 'half',
					// A string, not an object: every vendor's driver stores it as the JSON of the column.
					translations: JSON.stringify([
						{ language: 'en-US', translation: en },
						{ language: 'vi-VN', translation: vi },
					]),
				})
				.into('directus_fields');
		}

		// Two processes without a shared lock may both have inserted it: keep the first row.
		const rows = await knex.select('id').from('directus_fields').where(where).orderBy('id');

		if (rows.length > 1) {
			await knex('directus_fields')
				.whereIn(
					'id',
					rows.slice(1).map((r) => r.id),
				)
				.delete();
		}
	}
}
