// Backoffice (spec 046, D-252): directus_settings.bo_default_save_action, what the Save button of the Content item page
// does: 'save-and-quit', 'save-and-stay' or 'save-and-create-new'. Nullable string, no default: null means not chosen, and
// the app reads it, like any other string, as save and quit. No CHECK: DR writes the column as a plain field. Its
// directus_fields row (select, en-US/vi-VN label, no note: a note has no translations, so the web app sets it) keeps the
// Data Model of both apps from listing it as "Database Only" and shows it in the Project Settings form of both apps.
// Re-runnable, and safe when two processes without a shared lock run it at once (like 20261026A).
import type { Knex } from 'knex';

export const version = '20261231A';
export const name = 'Add Default Save Action';

const TABLE = 'directus_settings';
const COLUMN = 'bo_default_save_action';

export async function up(knex: Knex): Promise<void> {
	if (!(await knex.schema.hasColumn(TABLE, COLUMN))) {
		try {
			await knex.schema.alterTable(TABLE, (table) => {
				table.string(COLUMN).nullable();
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
				interface: 'select-dropdown',
				width: 'half',
				// Strings, not objects: every vendor's driver stores them as the JSON of the columns. The `$t:` keys are strings
				// both apps have.
				options: JSON.stringify({
					placeholder: '$t:save_and_quit',
					allowNone: true,
					choices: [
						{ text: '$t:save_and_quit', value: 'save-and-quit' },
						{ text: '$t:save_and_stay', value: 'save-and-stay' },
						{ text: '$t:save_and_create_new', value: 'save-and-create-new' },
					],
				}),
				translations: JSON.stringify([
					{ language: 'en-US', translation: 'Default Save Action' },
					{ language: 'vi-VN', translation: 'Hành động mặc định khi lưu' },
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
