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

const word = (name: string) => new RegExp(`(^|[^a-z0-9_$])${name}([^a-z0-9_$]|$)`);

export type BlocklistIssue = { type: 'custom_api_sql_secret_table' | 'custom_api_sql_secret_column'; invalid: string };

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

	return issues;
}
