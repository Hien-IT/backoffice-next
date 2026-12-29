// PARITY_SUITE (FR-102, T082): `full` runs every parity file; `reduced` (MySQL and SQLite on every PR) runs the
// server files below, where the cases that stop containers or need a profile pair only run in `full`.
export const REDUCED_FILES = [
	...['ping', 'health', 'info', 'errors', 'methods', 'conditional', 'status'].map((f) => `src/server/${f}.test.ts`),
	// Feature 002 (FR-040): the SchemaOverview comparison runs on every vendor of every push.
	'src/schema/overview.test.ts',
	// Feature 003: dates, JSON and booleans written by the auth flows differ per vendor (research R11).
	...['login', 'login-db', 'refresh', 'logout', 'password'].map((f) => `src/auth/${f}.test.ts`),
	// Feature 004 (SC-001): the reduced permission matrix, the accountability of US1 and the CRUD flows whose dates and
	// JSON differ per vendor.
	...['matrix-reduced', 'accountability', 'users', 'roles', 'write-rules'].map((f) => `src/permissions/${f}.test.ts`),
	// Feature 005: the /items flows, whose dates, JSON and keys differ per vendor.
	'src/items/crud.test.ts',
	// Spec 023: json path filters (Postgres, SQLite) and the vendor gate (MySQL).
	'src/items/json-path.test.ts',
	// Spec 024: the collection toggles at the API (D-188).
	'src/items/collection-toggles.test.ts',
	// Spec 025: the import and export permissions of backoffice_permissions (D-189).
	'src/permissions/backoffice-permissions.test.ts',
	// Spec 029: passkey login on every vendor (backoffice_passkeys columns, bo_passkey on sessions; D-207).
	'src/auth/passkey.test.ts',
	// Spec 034: temporary passwords; MySQL and SQLite give the flag as 1/0 (D-217).
	'src/auth/temporary-password.test.ts',
	// Spec 035: password policies; booleans 1/0, timestamps and the history rows differ per vendor (D-218).
	'src/auth/password-policies.test.ts',
	// Spec 036: sign-in sessions; session timestamps (epoch numbers on SQLite) and booleans differ per vendor (D-220).
	'src/auth/sessions.test.ts',
	// Spec 037: named API tokens; timestamps (epoch numbers on SQLite) differ per vendor (D-221).
	'src/auth/api-tokens.test.ts',
	// Spec 038: temporary lockout; the lock end (epoch number on SQLite) and the policy columns differ per vendor (D-222).
	'src/auth/lockout.test.ts',
	// Spec 030: composite indexes on every vendor (trigram and EXPLAIN on Postgres only; D-210).
	'src/schema/indexes.test.ts',
	// Spec 041: type and length changes of existing fields on every pair of the vendor (PATCH /fields, D-234).
	'src/schema/field-type-change.test.ts',
	// Spec 027: UUID v7 for the special uuid fields of user collections; sort order per vendor (D-192).
	'src/items/uuid-v7.test.ts',
	// Spec 028: $FIELD(b) compares two fields of the same collection on every vendor (plain SQL, D-203).
	'src/items/field-compare.test.ts',
	// Spec 005 D-209: hidden fields of user collections left out of wildcard reads on every vendor (boolean column).
	'src/items/hidden-fields.test.ts',
	// Spec 005 D-270: several conditions under _some and _none, also in a permission rule, on every vendor.
	'src/items/filter-quantifiers.test.ts',
	// Spec 044: _ieq, _nieq, _nicontains; LOWER and the collation differ per vendor (D-250).
	'src/items/insensitive-operators.test.ts',
	// Feature 006: the HTTP contract of /collections, /fields, /relations (DDL differs per vendor, research R5).
	'src/schema-management/crud.test.ts',
	'src/schema-management/relations.test.ts',
	// Feature 007: the HTTP contract of /files, /folders, /assets (rows and storage objects differ per vendor).
	'src/files/{files,folders,assets}.test.ts',
	// Feature 008 (spec FR-061): one case per route, cross use, ?version= and mentions (history rows differ per vendor);
	// the cases marked full-only inside these files and retention, e2e-app run in `full` only.
	'src/history/{activity,revisions,versions,version-read,comments,cross-use}.test.ts',
	// Feature 009 (spec FR-061): one flow per trigger, each operation on its resolve branch, crud, logs, reload; the
	// cases marked full-only, schedule (its own pair, started by the file) and e2e-app run in `full` only.
	'src/flows/{crud,webhook,manual,event,operations,logs,reload}.test.ts',
	// Feature 010 (spec FR-101): one file per system collection and the small /utils routes; import-export, extensions
	// registry cases, setup (own Postgres, Postgres only) and e2e-app run in `full` only.
	'src/system/{settings,presets,notifications,shares,translations,insights,extensions,utils-misc}.test.ts',
	// Feature 011 (spec FR-060): reads, writes, system operations and the introspection of admin and user A; errors,
	// cache, the nointro pair and e2e-app run in `full` only.
	'src/graphql/{read,write,system,schema}.test.ts',
	// Spec 020 (contracts/tests.md §3): the extensions list, hooks and endpoints of the fixture extensions.
	'src/extensions/{list,hooks,endpoints}.test.ts',
	// Spec 021: profile `bootstrap` (SQLite runs it with the reduced suite) and the vendor gate (MySQL).
	'src/bootstrap/**/*.test.ts',
	// Spec 032: the environment sync routes on the main pair (Directus 404, Backoffice 200/403/401).
	'src/sync/route.test.ts',
	// Spec 042 (FR-069): Custom API on every vendor of every push; the files skip on vendors outside Postgres, MySQL,
	// SQLite but routes.test.ts (503).
	'src/custom-api/{routes,definitions,read,access,cache,write,policy-delete}.test.ts',
];

export const FULL_FILES = [
	'src/{server,startup,observability,schema,auth,permissions}/**/*.test.ts',
	'src/{db-unchanged,readonly-account,redis-down}.test.ts',
	// Feature 005: /items and export on the main pair.
	'src/items/{crud,export,json-path,collection-toggles,uuid-v7,field-compare,hidden-fields,filter-quantifiers,insensitive-operators}.test.ts',
	// Feature 006: data model routes, DDL compared in sequence on the shared DB, cross use (research R5, R6).
	'src/schema-management/**/*.test.ts',
	// Feature 007: files, folders, assets, import, TUS on both storage locations (research R8).
	'src/files/**/*.test.ts',
	// Feature 008: activity, revisions, versions, comments, retention (its own pair, started by the file), e2e-app.
	'src/history/**/*.test.ts',
	// Feature 009: flows and operations, the scheduled flows pair (started by schedule.test.ts), e2e-app.
	'src/flows/**/*.test.ts',
	// Feature 010: settings, presets, notifications, shares, translations, insights, extensions, utils, import-export,
	// setup (its own pair), e2e-app.
	'src/system/**/*.test.ts',
	// Feature 011: GraphQL reads, writes, system operations, introspection and SDL, errors, e2e-app (cache.test.ts runs
	// in the cache suite, it skips without its pair).
	'src/graphql/**/*.test.ts',
	// Feature 013 (contracts/tests.md §7, SC-009): the interfaces fixture set seeded and exported through both apps of the
	// main pair, one after the other (Postgres with PostGIS keeps the geometry fields).
	'src/web/**/*.test.ts',
	// Spec 020: the fixture extensions at the main pair (list, toggle, GraphQL, hooks, endpoints, operations, sandbox),
	// the multi-node cases and the install pair (profile `extensions`).
	'src/extensions/**/*.test.ts',
	// Spec 021: profile `bootstrap` (each file skips without the profile) and the vendor gate on the main pair (MySQL).
	'src/bootstrap/**/*.test.ts',
	// Spec 032: the environment sync routes on the main pair and profile `sync` (each file but route.test.ts skips
	// without the profile).
	'src/sync/**/*.test.ts',
	// Spec 042: Custom API on the main pair, the flag-off case on the assets-limit pair.
	'src/custom-api/**/*.test.ts',
	// Spec 033 (FR-055): the GraphQL examples of the documentation area against the schema of the Backoffice API (no
	// comparison with Directus).
	'src/docs/**/*.test.ts',
];

/** Feature 004 (spec SC-001): the full matrix runs alone, one shard per CI job (PARITY_MATRIX_SHARD). */
export const MATRIX_FILES = ['src/permissions/matrix.test.ts'];

/**
 * Feature 005 (research R5): the response cache configurations and the WebSocket pair (job parity-cache, profiles
 * cache-mem, cache-mem-purge, cache-redis, cache-redis-purge, websocket).
 */
export const CACHE_FILES = [
	'src/items/{cache-blackbox,cache-cross,cache-redis-down,bus}.test.ts',
	// Feature 011 (FR-004, R-31): the GraphQL response cache on the cache-redis-purge pair.
	'src/graphql/cache.test.ts',
];

/**
 * Feature 005 (research R6): the port of directus/tests/blackbox items, query and relational files. Run by
 * scripts/parity.mjs with src/items/blackbox/vitest.blackbox.config.ts, once per app (PARITY_BLACKBOX_APP).
 */
export const BLACKBOX_FILES = ['src/items/blackbox/**/*.test.ts'];

/** Not in `full`: the full matrix has its own target, and Postgres already runs matrix shards. */
export const FULL_EXCLUDED_FILES = ['src/permissions/matrix.test.ts', 'src/permissions/matrix-reduced.test.ts'];

export type Suite = 'full' | 'reduced' | 'matrix' | 'blackbox' | 'cache';

export function parseSuite(value = process.env['PARITY_SUITE']): Suite {
	if (value === undefined || value === '' || value === 'full') return 'full';
	if (value === 'reduced') return 'reduced';
	if (value === 'matrix' || value === 'blackbox' || value === 'cache') return value;
	throw new Error(`PARITY_SUITE must be "full", "reduced", "matrix", "blackbox" or "cache", got "${value}"`);
}

export function suiteFiles(suite: Suite): string[] {
	if (suite === 'reduced') return REDUCED_FILES;
	if (suite === 'matrix') return MATRIX_FILES;
	if (suite === 'blackbox') return BLACKBOX_FILES;
	if (suite === 'cache') return CACHE_FILES;
	return FULL_FILES;
}

export function suiteExcludedFiles(suite: Suite): string[] {
	return suite === 'full' ? FULL_EXCLUDED_FILES : [];
}
