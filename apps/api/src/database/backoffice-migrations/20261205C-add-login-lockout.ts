// Backoffice (spec 038, D-222): temporary account lockout after failed logins.
// - backoffice_password_policies.lockout_attempts and lockout_minutes: nullable integers, a rule only when both are
//   above 0. No directus_fields rows, like every column of a backoffice_* table (spec 035).
// - directus_users.bo_locked_until: the moment a lock ends; null or in the past means not locked. Its directus_fields
//   row (hidden, read-only, labelled) keeps the Data Model of both apps from listing it as "Database Only". DR never
//   reads the column (D-222.1).
// Re-runnable, and safe when two processes without a shared lock run it at once.
import type { Knex } from 'knex';

export const version = '20261205C';
export const name = 'Add Login Lockout';

const POLICIES = 'backoffice_password_policies';
const USERS = 'directus_users';
const FIELD = 'bo_locked_until';

async function addColumn(knex: Knex, table: string, column: string, build: (t: Knex.AlterTableBuilder) => void) {
	if (await knex.schema.hasColumn(table, column)) return;

	try {
		await knex.schema.alterTable(table, build);
	} catch (error) {
		// Another process without a shared lock added it first.
		if (!(await knex.schema.hasColumn(table, column))) throw error;
	}
}

export async function up(knex: Knex): Promise<void> {
	for (const column of ['lockout_attempts', 'lockout_minutes']) {
		await addColumn(knex, POLICIES, column, (table) => table.integer(column).nullable());
	}

	// Explicitly nullable: MySQL 5.7 without explicit_defaults_for_timestamp gives a timestamp NOT NULL.
	await addColumn(knex, USERS, FIELD, (table) => table.timestamp(FIELD).nullable());

	const where = { collection: USERS, field: FIELD };

	if ((await knex.select('id').from('directus_fields').where(where)).length === 0) {
		await knex
			.insert({
				...where,
				// Like the flag DR gives a timestamp field on SQLite (DateHelperSQLite.fieldFlagForField): without it the
				// SQLite column reads as dateTime, a local time without a zone. No effect on the other vendors.
				special: 'cast-timestamp',
				interface: 'datetime',
				readonly: true,
				hidden: true,
				width: 'half',
				// A string, not an object: every vendor's driver stores it as the JSON of the column.
				translations: JSON.stringify([
					{ language: 'en-US', translation: 'Locked Until' },
					{ language: 'vi-VN', translation: 'Khóa tới' },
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
