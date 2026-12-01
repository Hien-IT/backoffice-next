// Backoffice (spec 034, D-217): directus_users.bo_password_change_required, the "must change the password at the next
// sign-in" flag a user editor turns on next to the Password field. Nullable boolean, default false; null (rows DR or a
// vendor left empty) and 0 mean off. Its directus_fields row (boolean toggle, en-US/vi-VN label, no note: a note has no
// translations) keeps the Data Model of both apps from listing it as "Database Only" and shows the toggle on the user
// form of both apps. Re-runnable, and safe when two processes without a shared lock run it at once (like 20261026A).
import type { Knex } from 'knex';

export const version = '20261201A';
export const name = 'Add Password Change Required';

const TABLE = 'directus_users';
const COLUMN = 'bo_password_change_required';

export async function up(knex: Knex): Promise<void> {
	if (!(await knex.schema.hasColumn(TABLE, COLUMN))) {
		try {
			await knex.schema.alterTable(TABLE, (table) => {
				table.boolean(COLUMN).defaultTo(false);
			});
		} catch (error) {
			// Another process without a shared lock added it first.
			if (!(await knex.schema.hasColumn(TABLE, COLUMN))) throw error;
		}
	}

	const where = { collection: TABLE, field: COLUMN };

	if ((await knex.select('id').from('directus_fields').where(where)).length === 0) {
		await knex
			.insert({
				...where,
				// MySQL and SQLite store booleans as numbers: cast-boolean gives true/false like the DR fields.
				special: 'cast-boolean',
				interface: 'boolean',
				width: 'half',
				// A string, not an object: every vendor's driver stores it as the JSON of the column.
				translations: JSON.stringify([
					{ language: 'en-US', translation: 'Require Password Change at Login' },
					{ language: 'vi-VN', translation: 'Bắt đổi mật khẩu khi đăng nhập' },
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
