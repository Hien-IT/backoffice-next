// Backoffice (spec 042, D-237.2): the Custom API endpoints admins define with SQL (data-model.md), one row per method and
// path. No foreign key (policies is a JSON list of directus_policies ids, user_created/user_updated plain uuids), no
// directus_fields rows (hidden system collection). The JSON columns are nullable because MySQL takes no default on json;
// the service always writes arrays. Re-runnable, and safe when two processes without a shared lock run it at once.
import type { Knex } from 'knex';

export const version = '20261219A';
export const name = 'Create Backoffice Endpoints';

const TABLE = 'backoffice_endpoints';

export async function up(knex: Knex): Promise<void> {
	if (await knex.schema.hasTable(TABLE)) return;

	try {
		await knex.schema.createTable(TABLE, (table) => {
			table.uuid('id').primary().notNullable();
			table.string('name', 255).notNullable();
			table.string('method', 8).notNullable();
			table.string('path', 255).notNullable();
			// The path with every :name replaced by ":"; unique so two admins saving /a/:x and /a/:y at once cannot both win.
			table.string('path_shape', 255).notNullable();
			table.string('status', 16).notNullable().defaultTo('active');
			table.json('params').nullable();
			table.text('sql').nullable();
			table.json('steps').nullable();
			table.json('policies').nullable();
			table.integer('row_limit').notNullable().defaultTo(100);
			table.integer('timeout').notNullable().defaultTo(5);
			table.timestamp('date_created').notNullable().defaultTo(knex.fn.now());
			table.uuid('user_created').nullable();
			// Explicitly nullable: MySQL 5.7 without explicit_defaults_for_timestamp gives a second timestamp NOT NULL.
			table.timestamp('date_updated').nullable();
			table.uuid('user_updated').nullable();
			table.unique(['method', 'path'], { indexName: 'backoffice_endpoints_method_path_unique' });
			table.unique(['method', 'path_shape'], { indexName: 'backoffice_endpoints_method_path_shape_unique' });
		});
	} catch (error) {
		// Another process without a shared lock created it first (CI 40298326039).
		if (!(await knex.schema.hasTable(TABLE))) throw error;
	}
}
