// Backoffice (spec 036, D-220): directus_sessions.bo_date_created and bo_last_used, the sign-in time of a session and
// its last sign-in or refresh at Backoffice, shown on the Sessions card of the user page. Nullable timestamps: DR writes
// session rows without them (rows DR creates or refreshes by cookie read as null). Their directus_fields rows (hidden,
// read-only, labelled) keep the Data Model of both apps from listing them as "Database Only", like 20261101A does for
// bo_passkey. Re-runnable, and safe when two processes without a shared lock run it at once.
import type { Knex } from 'knex';

export const version = '20261205A';
export const name = 'Add Session Dates';

const TABLE = 'directus_sessions';

const FIELDS = [
	{ field: 'bo_date_created', en: 'Signed In', vi: 'Đăng nhập lúc' },
	{ field: 'bo_last_used', en: 'Last Used', vi: 'Dùng lần cuối' },
];

export async function up(knex: Knex): Promise<void> {
	for (const { field } of FIELDS) {
		if (await knex.schema.hasColumn(TABLE, field)) continue;

		try {
			await knex.schema.alterTable(TABLE, (table) => {
				// Explicitly nullable: MySQL 5.7 without explicit_defaults_for_timestamp gives a timestamp NOT NULL.
				table.timestamp(field).nullable();
			});
		} catch (error) {
			// Another process without a shared lock added it first.
			if (!(await knex.schema.hasColumn(TABLE, field))) throw error;
		}
	}

	for (const { field, en, vi } of FIELDS) {
		const where = { collection: TABLE, field };

		if ((await knex.select('id').from('directus_fields').where(where)).length === 0) {
			await knex
				.insert({
					...where,
					interface: 'datetime',
					readonly: true,
					hidden: true,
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
