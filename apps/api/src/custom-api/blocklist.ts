// Backoffice (spec 042, FR-044..FR-046, research R9b): a guard against mistakes when a definition is saved, not a hard
// boundary (G-6: a view or a function that runs SQL can still reach these tables). The secret tables are fixed; the
// secret columns are every system field with `special: conceal`, plus `directus_users.auth_data`, so a concealed
// field added later is blocked without a change here.
import { systemFieldRows } from '@backoffice/system-data';

export const SECRET_TABLES = [
	'directus_sessions',
	'backoffice_tokens',
	'backoffice_passkeys',
	'backoffice_password_history',
] as const;

export function secretColumns(): Map<string, string[]> {
	const columns = new Map<string, string[]>([['directus_users', ['auth_data']]]);

	for (const row of systemFieldRows) {
		if (!row.special?.includes('conceal')) continue;
		columns.set(row.collection, [...(columns.get(row.collection) ?? []), row.field]);
	}

	return columns;
}

/**
 * What a superuser may use and an ordinary role may not, on Postgres 16 (owner 2026-12-21, after the OWASP run: the
 * compose role is a superuser): the functions `public` may not execute and the catalogs it may not select (measured
 * with has_function_privilege / has_table_privilege), `set_config`, and the functions that run SQL from a string, which
 * would hide every name here. Regex fragments. A guard like the tables above: an extension function is not listed.
 */
export const SUPERUSER_ONLY = [
	'pg_read_file',
	'pg_read_binary_file',
	'pg_ls_\\w+',
	'pg_stat_file',
	'lo_import',
	'lo_export',
	'pg_current_logfile',
	'pg_config',
	'pg_hba_file_rules',
	'pg_ident_file_mappings',
	'pg_show_all_file_settings',
	'pg_file_settings',
	'pg_reload_conf',
	'pg_rotate_logfile',
	'pg_promote',
	'pg_switch_wal',
	'pg_create_restore_point',
	'pg_backup_\\w+',
	'pg_wal_replay_\\w+',
	'pg_replication_origin_\\w+',
	'pg_show_replication_origin_status',
	'pg_log_\\w+',
	'pg_stat_reset\\w*',
	'pg_stat_have_stats',
	'pg_get_backend_memory_contexts',
	'pg_backend_memory_contexts',
	'pg_get_shmem_allocations',
	'pg_shmem_allocations',
	'pg_authid',
	'pg_shadow',
	'pg_user_mapping',
	'pg_largeobject',
	'pg_statistic',
	'pg_statistic_ext_data',
	'pg_subscription',
	'set_config',
	'\\w+_to_xml\\w*',
	'ts_stat',
	'dblink\\w*',
] as const;

const word = (name: string) => new RegExp(`(^|[^a-z0-9_$])${name}([^a-z0-9_$]|$)`);

export type BlocklistIssue = {
	type: 'custom_api_sql_secret_table' | 'custom_api_sql_secret_column' | 'custom_api_sql_forbidden';
	invalid: string;
};

/**
 * Read on the text as written, case ignored, by whole word: a secret table refuses the SQL; a table with secret
 * columns refuses it when the SQL also has a `*` anywhere or the name of one of those columns (`count(*)` too).
 */
export function checkBlocklist(sql: string): BlocklistIssue[] {
	const text = sql.toLowerCase();
	const issues: BlocklistIssue[] = [];

	for (const table of SECRET_TABLES) {
		if (word(table).test(text)) issues.push({ type: 'custom_api_sql_secret_table', invalid: table });
	}

	for (const [table, columns] of secretColumns()) {
		if (!word(table).test(text)) continue;

		const hit = text.includes('*') ? '*' : columns.find((column) => word(column).test(text));
		if (hit)
			issues.push({ type: 'custom_api_sql_secret_column', invalid: hit === '*' ? `${table}.*` : `${table}.${hit}` });
	}

	for (const name of SUPERUSER_ONLY) {
		const hit = new RegExp(`(?<![a-z0-9_$])${name}(?![a-z0-9_$])`).exec(text);
		if (hit) issues.push({ type: 'custom_api_sql_forbidden', invalid: hit[0] });
	}

	return issues;
}
