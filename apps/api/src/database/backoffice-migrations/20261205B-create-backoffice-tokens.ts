// Backoffice (spec 037, D-221.3): the named API tokens of users (data-model.md). Only the sha256 hex of a token value
// and its last 4 characters are stored, never the value. No foreign key, so DR sees no constraint on directus_users;
// rows of a user DR deleted no longer authenticate (the lookup joins an active user). No directus_fields rows (hidden
// system collection, like backoffice_passkeys).
// Re-runnable, and safe when two processes without a shared lock run it at once.
import type { Knex } from 'knex';

export const version = '20261205B';
export const name = 'Create Backoffice Tokens';

const TABLE = 'backoffice_tokens';

export async function up(knex: Knex): Promise<void> {
	if (await knex.schema.hasTable(TABLE)) return;

	try {
		await knex.schema.createTable(TABLE, (table) => {
			table.uuid('id').primary().notNullable();
			table.uuid('user').notNullable().index('backoffice_tokens_user_index');
			table.string('name', 255).notNullable();
			table.string('token_hash', 64).notNullable().unique('backoffice_tokens_token_hash_unique');
			table.string('hint', 8).notNullable();
			table.timestamp('date_created').notNullable().defaultTo(knex.fn.now());
			// Explicitly nullable: MySQL 5.7 without explicit_defaults_for_timestamp gives a second timestamp NOT NULL.
			table.timestamp('expires').nullable();
			table.timestamp('last_used').nullable();
		});
	} catch (error) {
		// Another process without a shared lock created it first (CI 40298326039).
		if (!(await knex.schema.hasTable(TABLE))) throw error;
	}
}
