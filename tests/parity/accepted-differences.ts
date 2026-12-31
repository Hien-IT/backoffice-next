// Accepted differences from Directus 11.17.4 (FR-101). Every `id` must exist in the "Khác biệt so với
// Directus" table of specs/<feature>-*/spec.md; temporary entries carry the feature that removes them.

export type Matcher = string | number | boolean | null | RegExp | { absent: true } | { any: true };

export type AcceptedDifference = {
	id: string;
	/** Spec that introduced the entry, e.g. '001'; ids are unique within that spec only. */
	feature: string;
	/** Feature number that removes a temporary difference ("Gỡ khi" column). */
	removeAt?: string;
	/** 'doc': outside HTTP responses (logs, packages, migrations, startup); the comparer ignores it. */
	kind: 'http' | 'doc';
	/** 'METHOD /path', '* /path' (any method), '*' in a path for any characters, or '*' for every endpoint. */
	endpoints?: string[];
	/** Endpoints left out of `endpoints`, same syntax. */
	excludeEndpoints?: string[];
	/** `any`: every difference of the matching responses (use with `when`); a RegExp pointer matches many paths. */
	location?: { status: true } | { header: string } | { jsonPointer: string | RegExp } | { any: true };
	/** Only for responses where Directus (or Backoffice) answered this status / error code (e.g. D-10: 401 on an invalid token). */
	when?: { directusStatus?: number; directusCode?: string; backofficeCode?: string };
	directus?: Matcher;
	backoffice?: Matcher;
	reason: string;
};

const route = (...paths: string[]) => paths.flatMap((p) => [`* ${p}`, `* ${p}/*`]);

const TFA_GENERATE = ['* /users/me/tfa/generate', '* /users/me/tfa/generate/'];

export const acceptedDifferences: AcceptedDifference[] = [
	{
		id: 'D-01',
		feature: '001',
		kind: 'http',
		endpoints: ['*'],
		location: { header: 'x-powered-by' },
		directus: 'Directus',
		backoffice: 'Backoffice',
		reason: 'Rebranding (Principle IX).',
	},
	{
		id: 'D-02',
		feature: '001',
		kind: 'http',
		endpoints: ['GET /server/specs/oas'],
		// Feature 004: logged-in users see the schemas of system collections, whose field descriptions are rebranded too.
		location: { jsonPointer: /^\/(servers\/\d+|tags\/\d+|paths\/.+|components\/schemas\/.+)\/description$/ },
		directus: /Directus/,
		backoffice: /Backoffice/,
		reason: 'Rebranding of the OpenAPI descriptions (Principle IX).',
	},
	{ id: 'D-03', feature: '001', kind: 'doc', reason: 'Log messages about the app say Backoffice (Principle IX).' },
	{ id: 'D-04', feature: '001', kind: 'doc', reason: 'Internal packages are @backoffice/* (Principle IX).' },
	{ id: 'D-05', feature: '001', kind: 'doc', reason: 'Migration mismatch stops the API (Principle II).' },
	{
		id: 'D-06',
		feature: '001',
		kind: 'doc',
		reason: 'Missing and unknown migrations are checked, custom ones accepted (Principle II).',
	},
	{
		id: 'D-07',
		feature: '001',
		kind: 'http',
		endpoints: ['GET /server/health'],
		location: { jsonPointer: '/checks/email:connection' },
		reason: 'No mail transport (Principle X); visible to admins only, from feature 003/004.',
	},
	{
		id: 'D-08',
		feature: '001',
		kind: 'http',
		endpoints: route('/admin'),
		location: { any: true },
		reason: 'The web app runs in its own container (Principle VII).',
	},
	{
		id: 'D-13',
		feature: '001',
		kind: 'http',
		endpoints: ['GET /server/health'],
		location: { any: true },
		when: { directusStatus: 500 },
		reason:
			'Health does not build the schema; differs only with the database down and no schema in memory (CACHE_SCHEMA=false or an empty cache). Other routes build it like Directus since feature 002.',
	},
	{
		id: 'D-16',
		feature: '001',
		kind: 'doc',
		reason: 'Storage drivers other than local and s3 stop the API (Principle XI).',
	},
	{
		id: 'D-17',
		feature: '001',
		kind: 'http',
		endpoints: route('/mcp', '/ai', '/deployments', '/websocket'),
		location: { any: true },
		reason: 'WebSocket, extensions, AI/MCP and deployments are out of scope (Principle XI).',
	},
	{
		id: 'D-17',
		feature: '001',
		kind: 'http',
		endpoints: ['GET /server/info', 'SEARCH /server/info'],
		location: { jsonPointer: /^\/data\/(mcp_enabled|ai_enabled|websocket)(\/.*)?$/ },
		reason: 'mcp_enabled, ai_enabled and websocket are always false: no AI, MCP or WebSocket (Principle XI).',
	},
	{
		id: 'D-17',
		feature: '001',
		kind: 'http',
		endpoints: ['GET /server/info', 'SEARCH /server/info', 'HEAD /server/info'],
		location: { header: 'etag' },
		// The body check above still compares every other key of a GET /server/info.
		reason: 'The ETag of the logged-in /server/info, whose three flags read false.',
	},
	{ id: 'D-18', feature: '001', kind: 'doc', reason: 'Additional startup and credential log lines.' },
	{
		id: 'D-19',
		feature: '001',
		kind: 'doc',
		reason: 'One Node process per container under tini, no PM2 (spec 021: the image runs bootstrap, then start).',
	},
	{
		id: 'D-21',
		feature: '001',
		kind: 'doc',
		reason:
			'proxy-addr 2.0.8 (security patch): IPv4-mapped IPv6 addresses behind a trusted proxy; no parity request uses one.',
	},
	// Feature 003
	{ id: 'D-23', feature: '003', kind: 'doc', reason: 'No password reset email: a log line without token or link.' },
	{
		id: 'D-24',
		feature: '003',
		kind: 'http',
		endpoints: ['GET /auth', 'GET /auth/', 'HEAD /auth'],
		location: { jsonPointer: /^\/data(\/|$)/ },
		reason: 'saml providers are not listed (Principle XI); providers.test.ts checks the rest of the list.',
	},
	{
		id: 'D-24',
		feature: '003',
		kind: 'http',
		endpoints: ['GET /auth', 'GET /auth/', 'HEAD /auth'],
		location: { header: 'etag' },
		reason: 'The ETag of the shorter provider list.',
	},
	{
		id: 'D-24',
		feature: '003',
		kind: 'http',
		endpoints: route('/auth/login/saml'),
		location: { any: true },
		reason: 'No saml routes (Principle XI).',
	},
	{
		id: 'D-24',
		feature: '003',
		kind: 'http',
		endpoints: ['POST /auth/refresh', 'POST /auth/logout'],
		when: { backofficeCode: 'INVALID_PROVIDER_CONFIG' },
		location: { any: true },
		reason: 'Sessions of saml users: INVALID_PROVIDER_CONFIG like Directus without the provider (FR-078).',
	},
	{
		id: 'D-25',
		feature: '003',
		kind: 'http',
		endpoints: TFA_GENERATE,
		location: { jsonPointer: '/data/otpauth_url' },
		directus: /issuer=Directus$/,
		backoffice: /issuer=Backoffice$/,
		reason: 'TFA issuer label when project_name is empty (Principle IX).',
	},
	// Feature 004
	{ id: 'D-27', feature: '004', kind: 'doc', reason: 'No invitation email: a warn log line naming the recipient.' },
	{ id: 'D-28', feature: '004', kind: 'doc', reason: 'No verification email after registration: a warn log line.' },
	{
		id: 'D-31',
		feature: '004',
		kind: 'doc',
		// Narrowed by features 007 to 010 (files, folders, comments, notifications, versions, flows, operations, shares,
		// translations, dashboards, panels, settings have their services: utils/get-service.ts). Permanent since 010
		// (approved 2026-10-14): only the three deployment collections remain, deployment is out of scope (D-17).
		reason: 'Nested writes into the deployment collections go through ItemsService (no deployment service, D-17).',
	},
	{
		id: 'D-32',
		feature: '006',
		// The parity tests never send this request to Directus: it drops the system table of the shared database
		// (measured on 11.17.4, spec 006 T010). schema-management/crud.test.ts checks the 403 of the new app alone.
		kind: 'doc',
		reason: 'DELETE /collections/<system collection> answers 403 instead of dropping the table (Principle II).',
	},
	{
		id: 'D-33',
		feature: '008',
		kind: 'doc',
		// Permanent since feature 009 (Clarifications 2026-10-13, approved 2026-10-14): no email is sent, like D-34.
		reason: 'No mention email: NotificationsService writes a warning line instead of the mail (Principle X).',
	},
	// Feature 009
	{
		id: 'D-34',
		feature: '009',
		kind: 'doc',
		reason: 'No flow mail: the mail operation writes a warning line after the rate limiter (Principle X).',
	},
	{
		id: 'D-35',
		feature: '009',
		kind: 'doc',
		reason: 'No extensions.* or email.send events: no extension manager and no mail service (Principle XI).',
	},
	// Feature 010
	{
		id: 'D-36',
		feature: '010',
		kind: 'doc',
		reason: 'No share invitation email: SharesService.invite writes a warning line per address (Principle X).',
	},
	{
		id: 'D-38',
		feature: '010',
		kind: 'doc',
		reason: 'No project owner report to COMPLIANCE_URL: a warning line, project_status null as after a sent report.',
	},
	{
		id: 'D-174',
		feature: '019',
		kind: 'http',
		endpoints: ['* /extensions', '* /extensions/*', '* /graphql/system'],
		excludeEndpoints: ['* /extensions/sources/*'],
		location: { jsonPointer: /\/schema\/path$/ },
		// The matchers are checked one by one: each pins the whole shape, the extension folder name being free.
		directus: /^\/directus\/node_modules\/\.directus\/extensions\/[^/]+$/,
		backoffice: /^\/backoffice\/node_modules\/\.directus\/extensions\/[^/]+$/,
		reason:
			'The API image works in /backoffice (D-174): the synced extension folder is under its own working directory, the rest of the path is the same.',
	},
	{
		id: 'D-174',
		feature: '019',
		kind: 'http',
		endpoints: ['GET /extensions', 'GET /extensions/*'],
		excludeEndpoints: ['* /extensions/sources/*'],
		location: { header: 'etag' },
		reason: 'The weak ETag of an /extensions body that differs only by the schema.path prefix of D-174.',
	},
	{
		id: 'D-137',
		feature: '020',
		kind: 'http',
		endpoints: ['GET /extensions/sources/*', 'HEAD /extensions/sources/*'],
		location: { any: true },
		when: { directusStatus: 200 },
		reason:
			'The app chunks keep the shared dependencies as bare specifiers for the import map of the new web app; Directus imports /admin/assets/<dep>.<hash>.entry.js (other bytes, ETag and chunk names).',
	},
	{
		id: 'D-138',
		feature: '020',
		kind: 'doc',
		reason: 'Embed hooks are registered but the new web app does not inject them.',
	},
	{
		id: 'D-141',
		feature: '020',
		kind: 'doc',
		reason:
			'No `directus` package or mail transport for extensions; the deployment and WebSocket services do not exist (the CLI and its cli.before/cli.after events came with spec 021).',
	},
	{
		id: 'D-142',
		feature: '020',
		kind: 'doc',
		reason:
			'App shell stacking (sidebar, header and overlays at z-99999), --header-bar-height outside the scroller, Reka modal dialogs disable pointer events on body; minor visual leftovers of the CSS audit.',
	},
	{
		id: 'D-143',
		feature: '020',
		kind: 'doc',
		reason: 'The Roles and Policies lists have no sticky table header.',
	},
	{
		id: 'D-144',
		feature: '020',
		kind: 'doc',
		reason: 'App extension modules are grouped under one Extensions row of the sidebar (module_bar order and state).',
	},
	// Spec 021
	{
		id: 'D-145',
		feature: '021',
		kind: 'doc',
		reason:
			'bootstrap, database install and database migrate:* run on Postgres and SQLite only; the other vendors are installed and migrated by the Directus 11.17.4 image.',
	},
	{
		id: 'D-146',
		feature: '021',
		kind: 'doc',
		reason: 'init lists PostgreSQL / Redshift and SQLite only and runs no npm install (the drivers are in the image).',
	},
	{
		id: 'D-147',
		feature: '021',
		kind: 'doc',
		reason:
			'CLI branding: program `backoffice`, its version, Backoffice in new log lines, the .env template and the init and schema apply messages.',
	},
	{
		id: 'D-149',
		feature: '021',
		kind: 'doc',
		reason:
			'No update check before each CLI command (the cli.js of the Directus image asks the npm registry and prints an "Update available!" box).',
	},
	{
		id: 'D-164',
		feature: '021',
		kind: 'doc',
		reason:
			'A new project is named Backoffice: bootstrap writes PROJECT_NAME or "Backoffice", init sets "Backoffice" (Directus keeps its column default "Directus").',
	},
	{
		id: 'D-180',
		feature: '022',
		kind: 'doc',
		reason:
			'Backoffice migrations: bootstrap and init run them on every vendor under a shared lock, tracked in backoffice_migrations (never directus_migrations); the bootstrap dump leaves out their bo_* columns and directus_fields rows, the CLI log compare their lines (src/bootstrap/dump.ts, normalize.ts).',
	},
	{
		id: 'D-181',
		feature: '022',
		kind: 'doc',
		reason:
			'backoffice_migrations is a hidden system collection in Backoffice (403 on /items, not in GraphQL) and a table with meta null in Directus; /collections and /fields are compared without backoffice_* collections (normalizeBody in src/normalizers.ts).',
	},
	{
		id: 'D-184',
		feature: '023',
		kind: 'http',
		// Only the collections of src/items/json-path.test.ts, and only where Directus refused the request.
		endpoints: ['GET /items/parity_json_path_*', 'SEARCH /items/parity_json_path_*'],
		location: { any: true },
		when: { directusStatus: 403, directusCode: 'FORBIDDEN' },
		reason:
			'Filters on a path in a json field, json(field, path[, type]): Backoffice filters (Postgres json/jsonb, SQLite; 400 on other vendors), Directus answers 403 because its path check reads "field, path, type" as a field name (spec 023 T002). Also covers sort=json(...) (D-184.2).',
	},
	{
		id: 'D-184.1',
		feature: '023',
		kind: 'doc',
		reason:
			'A bookmark with a json path is saved in the shared directus_presets; the Directus app opening it gets 403.',
	},
	{
		id: 'D-184.2',
		feature: '023',
		kind: 'doc',
		reason:
			'sort=json(field, path[, type]) sorts at Backoffice (403 at Directus); fields=json(field, path, type) returns the typed value at Backoffice (null at Directus); compared per app in src/items/json-path.test.ts.',
	},
	{
		id: 'D-185',
		feature: '023',
		kind: 'http',
		endpoints: ['POST /permissions', 'PATCH /permissions', 'PATCH /permissions/*'],
		location: { any: true },
		when: { backofficeCode: 'INVALID_PAYLOAD' },
		reason:
			'A permission whose row filter or validation uses a json path is refused at Backoffice (400), saved at Directus.',
	},
	{
		id: 'D-186',
		feature: '023',
		kind: 'doc',
		reason:
			'GraphQL items scope: <collection>_filter has <f>_json: json_path_filter_operators for json fields at Backoffice only; introspection, SDL and server_specs_graphql are compared without that type and those input fields (withoutBackofficeIntrospection, withoutBackofficeSdl in src/normalizers.ts), with no ETag compare and types by name when one side has it (src/parity.ts).',
	},
	{
		id: 'D-187',
		feature: '023',
		kind: 'doc',
		reason:
			'The web filter of the Content page and the item drawer lists "JSON path" under json fields (path and type form, rule chip Field › path (Type)); the Directus app and the other Backoffice filters (Files, Users, permissions, flows, insights, validation) do not.',
	},
	{
		id: 'D-188',
		feature: '024',
		kind: 'http',
		// Only the collections of src/items/collection-toggles.test.ts, and only where Backoffice refused the request.
		// GraphQL, /users and the writes are checked per app in that file, so no broad endpoint is accepted here.
		endpoints: [
			'GET /items/parity_toggles_*',
			'SEARCH /items/parity_toggles_*',
			'PATCH /items/parity_toggles_*',
			'DELETE /items/parity_toggles_*',
		],
		location: { any: true },
		when: { backofficeCode: 'FORBIDDEN' },
		reason:
			'A search (search, a body query, deep._search, GraphQL search) on a collection whose bo_show_search is off: Backoffice answers the collection permission error for every caller, Directus searches (spec 024). Also covers ?export= with bo_show_export off (D-188.1).',
	},
	{
		id: 'D-188.1',
		feature: '024',
		kind: 'doc',
		reason:
			'With bo_show_export off, ?export= on /items and POST /utils/export are refused by Backoffice (no file), Directus exports.',
	},
	{
		id: 'D-188.2',
		feature: '024',
		kind: 'doc',
		reason:
			'With bo_show_import off, POST /utils/import is refused by Backoffice before reading the file, Directus imports.',
	},
	{
		id: 'D-188.3',
		feature: '024',
		kind: 'doc',
		reason:
			'The web item drawer and the Search Filter of list-o2m and list-m2m hide the keyword box of a collection whose bo_show_search is off; the Directus app always shows it.',
	},
	{
		id: 'D-188.4',
		feature: '024',
		kind: 'doc',
		reason:
			'While a collection has bo_show_search off, Backoffice does not read the response cache for a GraphQL document containing "search" (MISS, full Cache-Control TTL; the body is the same), so an entry Directus wrote never answers a blocked request.',
	},
	{
		id: 'D-189',
		feature: '025',
		kind: 'http',
		// Only the import and export keys of a collection in /permissions/me and permissions_me (analyze U4, CHK007).
		endpoints: ['GET /permissions/me', 'POST /graphql/system'],
		location: { jsonPointer: /^\/data\/(permissions_me\/)?[^/]+\/(import|export)$/ },
		directus: { absent: true },
		reason:
			'/permissions/me and permissions_me of Backoffice also carry the import and export actions of backoffice_permissions per collection (spec 025); Directus has the five actions only.',
	},
	{
		id: 'D-189.1',
		feature: '025',
		kind: 'http',
		// Only the collections of src/permissions/backoffice-permissions.test.ts and /users there, where Backoffice refused.
		endpoints: [
			'GET /items/parity_bo_perm_*',
			'SEARCH /items/parity_bo_perm_*',
			'GET /users',
			'SEARCH /users',
			'POST /utils/export/parity_bo_perm_*',
			'POST /utils/import/parity_bo_perm_*',
		],
		location: { any: true },
		when: { backofficeCode: 'FORBIDDEN' },
		reason:
			'An export (?export=, SEARCH body query, POST /utils/export) or import the policies of a non-admin caller do not allow: Backoffice answers the collection permission error, Directus exports or imports (spec 025).',
	},
	{
		id: 'D-189.2',
		feature: '025',
		kind: 'doc',
		reason:
			'The response cache of /permissions/me is shared as in Directus: with both apps on one Redis, either may answer with the body the other cached (accepted 2026-10-28).',
	},
	{
		id: 'D-189.3',
		feature: '025',
		kind: 'doc',
		reason:
			'The policy permission matrix of the web app has create, read, update, delete, import, export and no share column; four columns when the API is Directus.',
	},
	{
		id: 'D-189.4',
		feature: '025',
		kind: 'doc',
		reason: 'The web app has no Shares sidebar on the item page and no /shared/:id page; the /shares API is unchanged.',
	},
	{
		id: 'D-189.5',
		feature: '025',
		kind: 'doc',
		reason:
			'backoffice_permissions is a hidden system collection in Backoffice (403 on /items, not in GraphQL) and a table with meta null in Directus; compared without backoffice_* like D-181.',
	},
	{
		id: 'D-189.6',
		feature: '025',
		kind: 'doc',
		reason: '/backoffice/permissions exists at Backoffice only (Directus 404).',
	},
	{
		id: 'D-207',
		feature: '029',
		kind: 'doc',
		reason:
			'Passkey login and management under /backoffice/auth/passkey* and /backoffice/users/*/passkeys* exist at Backoffice only (Directus 404); tested per app in src/auth/passkey.test.ts.',
	},
	{
		id: 'D-207.1',
		feature: '029',
		kind: 'doc',
		reason:
			'backoffice_passkeys is a hidden system collection in Backoffice (403 on /items, not in GraphQL) and a table with meta null in Directus; compared without backoffice_* like D-181, D-189.5.',
	},
	{
		id: 'D-207.2',
		feature: '029',
		kind: 'doc',
		reason:
			'Deleting a user at Backoffice also deletes its backoffice_passkeys rows (no foreign key); the response is the same.',
	},
	{
		id: 'D-207.3',
		feature: '029',
		kind: 'doc',
		reason: 'A passkey login asks no OTP and its token has no enforce_tfa claim; password logins are unchanged.',
	},
	{
		id: 'D-207.4',
		feature: '029',
		kind: 'doc',
		reason:
			'The web app shows a passkey sign-in button and a Passkeys card on the user page when the API is Backoffice.',
	},
	{
		id: 'D-207.5',
		feature: '029',
		kind: 'doc',
		reason:
			'With the cookie of a session a passkey created (directus_sessions.bo_passkey true), GET /policies/me/globals and policies_me_globals answer enforce_tfa false at Backoffice, true at Directus; checked per app because `when` has no request predicate.',
	},
	{
		id: 'D-192',
		feature: '027',
		kind: 'doc',
		reason:
			'Generated special uuid values of user collections are UUID v7 at Backoffice, v4 at Directus; system collections keep v4; batch create responses follow the id order (spec 027).',
	},
	// Spec 028: `$FIELD(b)` on the six comparison operators compares two fields of the same collection at Backoffice;
	// Directus takes the value as a plain string (T002: 400 on a number field, 500 on timestamp/boolean/uuid). Only the
	// collections of src/items/field-compare.test.ts, and only where Directus failed; string fields (200 at both, other
	// rows) are compared per app in that file.
	{
		id: 'D-203',
		feature: '028',
		kind: 'http',
		endpoints: ['GET /items/parity_field_compare_*', 'SEARCH /items/parity_field_compare_*'],
		location: { any: true },
		when: { directusStatus: 400, directusCode: 'INVALID_QUERY' },
		reason:
			'A $FIELD(b) value compares two fields at Backoffice; Directus casts the string to the number field and answers 400 "Invalid numeric value" (spec 028 T002).',
	},
	{
		id: 'D-203',
		feature: '028',
		kind: 'http',
		endpoints: ['GET /items/parity_field_compare_*', 'SEARCH /items/parity_field_compare_*'],
		location: { any: true },
		when: { directusStatus: 500, directusCode: 'INTERNAL_SERVER_ERROR' },
		reason:
			'A $FIELD(b) value on a timestamp, boolean or uuid field: Directus binds the string and the database rejects the cast (500, spec 028 T002).',
	},
	{
		id: 'D-203.1',
		feature: '028',
		kind: 'doc',
		reason:
			'A bookmark with $FIELD(b) is saved in the shared directus_presets (200 at Directus too); the Directus app opening it sends the same filter and gets the D-203 answer.',
	},
	{
		id: 'D-204',
		feature: '028',
		kind: 'doc',
		reason:
			'A permission whose row filter or validation compares two fields with $FIELD(b) is refused at Backoffice (400 INVALID_PAYLOAD), saved at Directus; the D-185 http entry (same endpoints and code) accepts the response difference, /backoffice/permissions is Backoffice only (D-189.6).',
	},
	{
		id: 'D-205',
		feature: '028',
		kind: 'doc',
		reason:
			'GraphQL items scope: <collection>_filter has <f>_field: field_compare_operators (values field_ref { field }) for the columns of a type group at Backoffice only; introspection, SDL and server_specs_graphql are compared without those two types and input fields (withoutBackofficeIntrospection, withoutBackofficeSdl in src/normalizers.ts), with no ETag compare and types by name when one side has them (src/parity.ts).',
	},
	{
		id: 'D-206',
		feature: '028',
		kind: 'doc',
		reason:
			'The web filter of the Content page offers a field of the same type group as the value of the six comparison operators (picker and chip, stored as $FIELD(b)); the Directus app, the item drawer and the other Backoffice filters do not.',
	},
	// Spec 005 (D-209): a field hidden in the data model of a user collection is left out of a wildcard read at
	// Backoffice (`*`, `*.*`, no `fields`, export); Directus returns it. Only the collections of
	// src/items/hidden-fields.test.ts, whose hidden field is `secret`.
	{
		id: 'D-209',
		feature: '005',
		kind: 'http',
		endpoints: ['GET /items/parity_hidden_*', 'SEARCH /items/parity_hidden_*'],
		location: { jsonPointer: /\/secret$/ },
		directus: { any: true },
		backoffice: { absent: true },
		reason:
			'A wildcard leaves out the hidden fields of a user collection at Backoffice (the primary key stays); a field named in `fields` or an alias is returned at both (spec 005 D-209).',
	},
	{
		id: 'D-209',
		feature: '005',
		kind: 'http',
		endpoints: ['GET /items/parity_hidden_*', 'SEARCH /items/parity_hidden_*'],
		location: { header: 'etag' },
		reason: 'The body of a wildcard read differs (D-209), so does its ETag.',
	},
	// Spec 005 (D-229): the keys of a PATCH/DELETE by query are read with the caller's read permission (Directus 12).
	{
		id: 'D-229',
		feature: '005',
		kind: 'doc',
		reason:
			'PATCH/DELETE with a `query` reads the matching keys with the read permission of the caller at Backoffice (a filter on a field the caller may not read answers 403, rows the caller cannot read are left alone); Directus 11 reads them unauthenticated (GHSA-2xcm-7h22-3m66, fixed in Directus 12.4). Admins see no difference. Cascades whose filter the server builds (role delete, nested o2m, field, collection and extension cleanup) still read their keys unauthenticated at Backoffice, like Directus 11.',
	},
	// Spec 030 (D-210..D-210.4): composite and trigram indexes of user collections, backoffice_indexes.
	{
		id: 'D-210',
		feature: '030',
		kind: 'doc',
		reason:
			'GET/POST/DELETE /backoffice/collections/:collection/indexes exist at Backoffice only (Directus 404); POST answers 202 and an in-process job builds the index (creating → ready | failed).',
	},
	{
		id: 'D-210.1',
		feature: '030',
		kind: 'doc',
		reason:
			'GET /fields keeps is_unique and is_indexed false for the columns of a composite index at both apps (one-column introspection); composite indexes show only in the Indexes card and the D-210 endpoint.',
	},
	{
		id: 'D-210.2',
		feature: '030',
		kind: 'doc',
		reason:
			'backoffice_indexes is a hidden system collection at Backoffice and an unmanaged table at Directus; the backoffice_* normalizers leave it out of /collections, OAS and GraphQL.',
	},
	{
		id: 'D-210.3',
		feature: '030',
		kind: 'doc',
		reason:
			'Deleting a field or a collection at Backoffice drops the Backoffice indexes with that field first (MySQL and SQLite would keep them on the remaining columns) and removes their rows; Directus leaves the rows, which GET lists as missing.',
	},
	// A composite unique violation: Directus answers one RECORD_NOT_UNIQUE whose field is "a, b" (Postgres, SQLite) or a
	// guess from the index name (MySQL); Backoffice answers one error per field of the index. Only the collections of
	// src/schema/indexes.test.ts.
	{
		id: 'D-210.4',
		feature: '030',
		kind: 'http',
		endpoints: ['POST /items/parity_idx_*', 'PATCH /items/parity_idx_*'],
		location: { jsonPointer: /^\/errors(\/.*)?$/ },
		when: { directusStatus: 400 },
		reason:
			'A composite unique violation answers one RECORD_NOT_UNIQUE per field of the index at Backoffice; Directus answers a single error (spec 030 D-210.4).',
	},
	{
		id: 'D-210.4',
		feature: '030',
		kind: 'http',
		endpoints: ['POST /items/parity_idx_*', 'PATCH /items/parity_idx_*'],
		location: { header: 'etag' },
		when: { directusStatus: 400 },
		reason: 'The body of a composite unique violation differs (D-210.4), so does its ETag.',
	},
	// Spec 031 (D-212..D-212.3): install an extension from an uploaded npm-pack tarball, source `upload`.
	{
		id: 'D-212',
		feature: '031',
		kind: 'doc',
		reason:
			'GET/POST /backoffice/extensions/upload exist at Backoffice only (Directus 404): the size limit, and the install of an npm-pack tarball into .upload/<id> of EXTENSIONS_PATH with a directus_extensions row of source upload; tests/parity/src/extensions/upload.test.ts checks each app.',
	},
	{
		id: 'D-212.1',
		feature: '031',
		kind: 'doc',
		reason:
			'Directus on the same database keeps a row of source upload, lists it as Missing (schema null), never loads it and never scans the hidden .upload folder; measured by restarting Directus in src/extensions/upload-restart.test.ts (FR-023).',
	},
	// While an uploaded package is installed, its row has a schema at Backoffice and null at Directus, and the app bundle
	// of Backoffice holds its app part. upload.test.ts removes its packages before the file ends, so the other files compare
	// the same lists.
	{
		id: 'D-212.2',
		feature: '031',
		kind: 'http',
		endpoints: ['GET /extensions', 'GET /extensions/*', 'POST /graphql/system'],
		location: { jsonPointer: /^\/data(\/extensions)?\/\d+\/schema(\/.*)?$/ },
		reason:
			'An extension of source upload is loaded at Backoffice only: its schema at Backoffice, null at Directus (spec 031 D-212.2).',
	},
	{
		id: 'D-212.3',
		feature: '031',
		kind: 'doc',
		reason:
			'DELETE /extensions/registry/uninstall/:pk also uninstalls a row of source upload at Backoffice (files of .upload/<folder> and the rows); Directus answers 400 "not installed via marketplace"; checked per app in upload.test.ts.',
	},
	// Spec 032 (D-214, D-214.1): environment sync, pull the config of another Backoffice by URL and static admin token.
	{
		id: 'D-214',
		feature: '032',
		kind: 'doc',
		reason:
			'GET /backoffice/sync, GET /backoffice/sync/state, POST /backoffice/sync/diff and POST /backoffice/sync/apply exist at Backoffice only (Directus 404), admin only; nothing is stored. tests/parity/src/sync/route.test.ts checks each app, the files of profile sync check the comparison and the apply.',
	},
	{
		id: 'D-214.1',
		feature: '032',
		kind: 'doc',
		reason:
			'The Settings page of the environment sync is in the Backoffice app only, hidden when the API is Directus (probe GET /backoffice/sync 404); E2E settings-sync.spec.ts in the three configurations.',
	},
	{
		id: 'D-214.2',
		feature: '032',
		kind: 'doc',
		reason:
			'POST /backoffice/sync/diff and /apply take an export file (`file`: the answer of GET /backoffice/sync/state of the source) instead of `url` + `token`, for a target that cannot call the source; the page exports that file. Backoffice only (Directus 404 on the routes of D-214); tests/parity/src/sync/diff.test.ts compares the file with the URL source.',
	},
	{
		id: 'D-214.3',
		feature: '032',
		kind: 'doc',
		reason:
			'GET /backoffice/sync/state takes `collections`: the export then holds the data model of those collections only, under `schema_partial` with its scope, and diff/apply with that file compare within the scope (nothing outside it at the target is a row or is ever deleted). Backoffice only (Directus 404 on the routes of D-214); unit tests apps/api/src/sync/{scope,source,diff,state,apply}.test.ts, parity tests/parity/src/sync/partial.test.ts (profile sync) and the `collections` case of sync/route.test.ts on every vendor.',
	},
	// Spec 033 (D-215): the documentation area of the app.
	{
		id: 'D-215',
		feature: '033',
		kind: 'doc',
		reason:
			'The documentation area /admin/docs (guides, API reference, configuration) and its "Documentation" item in the user menu exist in the Backoffice app only; the content is static, so it opens the same when the API is Directus. No API change; E2E docs.spec.ts in the three configurations.',
	},
	// Owner change 2026-11-18 (D-216): the ROBOTS_TXT default differs from Directus.
	{
		id: 'D-216',
		feature: '001',
		kind: 'doc',
		reason:
			'ROBOTS_TXT has no default at Backoffice (Directus "User-agent: *\\nDisallow: /"): /robots.txt answers 404 ROUTE_NOT_FOUND until it is set. The vendor env files of the parity environment set it, so the pairs answer the same; the default is checked by apps/api and libs/env unit tests.',
	},
	// Spec 034 (D-217, D-217.2, D-217.3): temporary passwords.
	{
		id: 'D-217',
		feature: '034',
		kind: 'doc',
		reason:
			'GET and POST /backoffice/users/me/password exist at Backoffice only (Directus 404): the caller reads its "must change the password" flag, and changes its own password while the flag is on without the update permission on directus_users. tests/parity/src/auth/temporary-password.test.ts checks each app.',
	},
	{
		id: 'D-217.2',
		feature: '034',
		kind: 'doc',
		reason:
			'The Directus app does not read directus_users.bo_password_change_required: a flagged user signs in there as usual and the flag stays. The API of both apps answers a flagged user like any other (only the Backoffice app blocks, like enforce_tfa); temporary-password.test.ts compares them.',
	},
	{
		id: 'D-217.3',
		feature: '034',
		kind: 'doc',
		reason:
			'The Backoffice app has a /change-password page, sends a flagged local user there before any other page, and moves the toggle right after the Password field of the user form; it reads the flag with one GET /backoffice/users/me/password per app load (Directus 404 when the API is Directus). E2E users-temporary-password.spec.ts.',
	},
	// Spec 035 (D-218..D-218.5): password policies.
	{
		id: 'D-218',
		feature: '035',
		kind: 'doc',
		reason:
			'/backoffice/password-policies (admin CRUD of the named password policies) and GET /backoffice/users/:pk/password-rules exist at Backoffice only (Directus 404); GET /backoffice/users/me/password of 034 also answers `expired` and POST runs when the password expired. tests/parity/src/auth/password-policies.test.ts checks each app.',
	},
	{
		id: 'D-218.1',
		feature: '035',
		kind: 'doc',
		reason:
			'A password for a local user that breaks a Backoffice password policy (length, character classes, regex, history, min age) is refused by Backoffice with one FAILED_VALIDATION per rule (types password_*) on every UsersService path (/users, /users/me, register, invite, reset, import, GraphQL); Directus only checks auth_password_policy, which Backoffice does not check (D-219.1). Without a password policy and without a settings regex both apps answer alike; password-policies.test.ts compares that and checks each app for the rest.',
	},
	{
		id: 'D-218.2',
		feature: '035',
		kind: 'doc',
		reason:
			'Passwords set in the Directus app or by the users passwd CLI are not checked against the password policies and not recorded at write time; Backoffice records them when the user next opens its app (hash compare) and restarts the expiry clock from there.',
	},
	{
		id: 'D-218.3',
		feature: '035',
		kind: 'doc',
		reason:
			'The Backoffice app has Settings > Password Policies, selects for the two bo_password_policy fields in the place of Auth Password Policy (hidden, D-219) and next to Enforce TFA, a rule checklist under the password field and the expiry redirect; the Directus app shows the two fields as plain inputs at the end of the forms. With a Directus API the Backoffice app gets 404 on GET /backoffice/password-policies and /backoffice/users/:pk/password-rules. E2E settings-password-policies and users-password-policy specs.',
	},
	{
		id: 'D-218.4',
		feature: '035',
		kind: 'doc',
		reason:
			'A user whose password is older than Expiry Days is sent to the change page by the Backoffice app only; the API of both apps keeps answering that user, and the Directus app does not read the expiry (like D-217.2).',
	},
	{
		id: 'D-218.5',
		feature: '035',
		kind: 'doc',
		reason:
			'backoffice_password_policies and backoffice_password_history are hidden system collections at Backoffice (403 on /items, not in GraphQL; the history hash column does not exist for the data services) and unmanaged tables at Directus; the /collections, /fields, OAS and GraphQL normalizers drop them.',
	},
	{
		id: 'D-219',
		feature: '035',
		kind: 'doc',
		reason:
			'With a Backoffice API the Backoffice app hides Auth Password Policy on Settings > Project and puts Default Password Policy in its place (owner 2026-12-02, like D-191); the value stays for the Directus app, which alone checks it (D-219.1). With a Directus API the field shows. E2E settings-project.spec.ts.',
	},
	{
		id: 'D-219.1',
		feature: '035',
		kind: 'doc',
		reason:
			'Backoffice does not check the settings regex auth_password_policy when a password is set (create, update one and many, reset, invite accept, register, POST /backoffice/users/me/password; owner 2026-12-02): only the password policies apply, and the rules read back (password-rules, the checklist) leave it out. Directus still refuses a password that does not match it (400 FAILED_VALIDATION, 500 on an invalid regex). The value stays in directus_settings for the Directus app. Parity: auth/password.test.ts, auth/password-policies.test.ts, auth/temporary-password.test.ts, permissions/invite-register.test.ts, permissions/users.test.ts and system/settings.test.ts check each app.',
	}, // Spec 036 (D-220, D-220.1): sign-in sessions.
	{
		id: 'D-220',
		feature: '036',
		kind: 'doc',
		reason:
			'GET and DELETE /backoffice/users/me/sessions(/:id) and, for admin_access only, GET and DELETE /backoffice/users/:pk/sessions(/:id) exist at Backoffice only (Directus 404): the live sessions of a user without their tokens (id = sha256 of the token), revoking one (every row of its refresh chain), every other one, or every one of another user; no activity row, never in the shared response cache. Login and refresh at Backoffice also write directus_sessions.bo_date_created and bo_last_used (migration 20261205A), null on rows Directus writes (auth/db-effects.ts leaves them out of the session rows login-db and refresh compare, owner 2026-12-05). tests/parity/src/auth/sessions.test.ts checks each app and compares what a revoke does to the cookie and refresh token at both.',
	},
	{
		id: 'D-220.1',
		feature: '036',
		kind: 'doc',
		reason:
			'The Backoffice app shows a Sessions card after the Passkeys card of the user page for the user and for an admin; it sends one GET /backoffice/users/me/sessions or /backoffice/users/:pk/sessions per page (Directus 404, card hidden when the API is Directus). E2E users-sessions.spec.ts.',
	}, // Spec 037 (D-221..D-221.3): named API tokens.
	{
		id: 'D-221',
		feature: '037',
		kind: 'doc',
		reason:
			'GET, POST, PATCH, DELETE /backoffice/users/me/tokens(/:id) and, for admin_access only, GET, POST, DELETE /backoffice/users/:pk/tokens(/:id) exist at Backoffice only (Directus 404): named API tokens of a user with an expiry; the value (bo_ + 43 base64url characters) is in the answer of the create only, the list has id, name, last 4 characters, dates; at most 20 per user; a caller authenticated by a named token lists but gets 403 on writes; no activity row, never in the shared response cache. tests/parity/src/auth/api-tokens.test.ts checks each app.',
	},
	{
		id: 'D-221.1',
		feature: '037',
		kind: 'doc',
		reason:
			'Backoffice accepts a live named token of an active user as an access token (Authorization Bearer or access_token, REST and GraphQL), looked up after the JWT and the static token of directus_users; Directus on the same database answers 401 INVALID_CREDENTIALS. Static tokens and JWTs answer the same at both apps (parity() in tests/parity/src/auth/api-tokens.test.ts).',
	},
	{
		id: 'D-221.2',
		feature: '037',
		kind: 'doc',
		reason:
			'The Backoffice app shows an API Tokens card after the Sessions card of the user page for the user and for an admin; it sends one GET /backoffice/users/me/tokens or /backoffice/users/:pk/tokens per page (Directus 404, card hidden when the API is Directus). E2E users-tokens.spec.ts.',
	},
	{
		id: 'D-221.3',
		feature: '037',
		kind: 'doc',
		reason:
			'Backoffice migration 20261205B creates backoffice_tokens, a hidden system collection at Backoffice (403 on /items, no GraphQL type, left out of the Data Model) and a table Directus does not manage (no directus_collections or directus_fields rows); the normalizers drop backoffice_* from /collections, introspection and SDL. tests/parity/src/auth/api-tokens.test.ts case 15, bootstrap/cross.test.ts.',
	}, // Spec 038 (D-222..D-222.4): temporary account lockout after failed logins.
	{
		id: 'D-222',
		feature: '038',
		kind: 'doc',
		reason:
			'A local user (provider default) temporarily locked by the lockout rule of a password policy (lockout_attempts failed logins in a row, for lockout_minutes) is refused at Backoffice like a wrong password (401 INVALID_CREDENTIALS after LOGIN_STALL_TIME) on POST /auth/login, GraphQL auth_login and the passkey login, also with the right password, until the lock ends, an admin unlocks or a new password is set; an attempt during the lock neither extends it nor counts towards auth_login_attempts; sessions, static tokens and named API tokens keep working; without a lockout rule and a lock every login answer is the Directus one. Directus has no temporary lock. tests/parity/src/auth/lockout.test.ts checks each app.',
	},
	{
		id: 'D-222.1',
		feature: '038',
		kind: 'doc',
		reason:
			'Directus on the same database does not read directus_users.bo_locked_until and does not count by the lockout rule: a user locked at Backoffice signs in at Directus (200), and that login does not clear the lock of Backoffice. tests/parity/src/auth/lockout.test.ts.',
	},
	{
		id: 'D-222.2',
		feature: '038',
		kind: 'doc',
		reason:
			'POST /backoffice/users/:pk/unlock exists at Backoffice only (Directus 404), for admin_access only: clears the lock end and the failed login counter, 204 also when the user is not locked, no activity row, never in the shared response cache. tests/parity/src/auth/lockout.test.ts checks each app.',
	},
	{
		id: 'D-222.3',
		feature: '038',
		kind: 'doc',
		reason:
			'The Backoffice app shows two lockout fields on the password policy form and, for an admin, a lock notice with an Unlock button on the user page, only when the API is Backoffice; the login form does not change. E2E users-lockout.spec.ts and settings-password-policies.spec.ts.',
	},
	{
		id: 'D-222.4',
		feature: '038',
		kind: 'doc',
		reason:
			'PATCH /users/:id (REST, GraphQL, import) with bo_locked_until in the payload answers 400 INVALID_PAYLOAD at Backoffice, like tfa_secret: the lock end only changes through a lock, the unlock route, a new password or a successful login; Directus writes it like any field of directus_users (200). Migration 20261205C adds the column with a hidden, read-only directus_fields row. tests/parity/src/auth/lockout.test.ts.',
	}, // Spec 040 (D-224, D-224.1): system status page.
	{
		id: 'D-224',
		feature: '040',
		kind: 'doc',
		reason:
			'GET /backoffice/status exists at Backoffice only (Directus 404), for admin_access only (401 without a user, share session included; 403 for others): an overall level, the hostname of the instance that answered and nine sections (app, database, migrations, indexes, cache, redis, storage, extensions, flows), each ok, warn or error; failures only carry a filtered error code, never a message, secret, host or path; never in the shared response cache; writes only the test file and cache key of /server/health. /server/health, /server/info and /server/ping answer as before. tests/parity/src/server/status.test.ts checks each app, deploy/status.test.ts the replicas.',
	},
	{
		id: 'D-224.1',
		feature: '040',
		kind: 'doc',
		reason:
			'The Backoffice app shows a System Status row in the Settings menu and a read-only page at /settings/status with a Refresh button, only when the API is Backoffice (the probe of Environment Sync, 032) and the viewer is admin; the page never reloads by itself. E2E settings-status.spec.ts.',
	},
	{
		id: 'D-224.2',
		feature: '040',
		kind: 'doc',
		reason:
			'GET /backoffice/status also lists every instance (Directus has no such route): the instance that answers asks the others on the shared bus (channels backoffice-status:ask and backoffice-status:answer) and waits up to 6 s; each one reads its own nine sections and answers with the same filtered status. A list of running instances in Redis (backoffice:status:<bus namespace>:instance:<id>, 30 s life, written every 10 s, plus a set of ids) names the ones that do not answer (answered: false, status error, last_seen_ms). The overall status is the worst of every instance, error when the list cannot be read (peers_unreachable). No lock, table or column; Directus never reads, writes or answers these keys and channels. tests/parity/src/server/status.test.ts, deploy/status.test.ts.',
	}, // Spec 041 (D-234): field type change on the Data Model page.
	{
		id: 'D-234',
		feature: '041',
		kind: 'doc',
		reason:
			'The Backoffice app opens the Type and Length controls of an existing regular field in Settings > Data Model (Directus keeps them locked) when the API is Backoffice and the database is Postgres, MySQL or SQLite: the Type list holds the current type and the targets of tests/fixtures/field-type-change/pairs.json for the vendor; a confirmation names the old and new type, the data loss of the pair, the dropped default, interface, display and indexes; locked controls show a reason; a refused change keeps the drawer open with the database message. It sends the requests Directus also accepts (PATCH /fields with type and schema, PATCH /fields or the 030 index routes for the dropped indexes); /fields answers as at Directus. tests/parity/src/schema/field-type-change.test.ts compares both apps on every pair.',
	},
	// Owner change 2026-12-16 (D-236): the import of a file from a URL is off by default.
	{
		id: 'D-236',
		feature: '007',
		kind: 'doc',
		reason:
			'The import of a file from a URL is off at Backoffice until BACKOFFICE_FILES_IMPORT_URL_ENABLED=true (Directus has no switch): POST /files/import and the GraphQL import_file answer 403 FORBIDDEN before anything is fetched, GET /server/info adds files.importFromUrl: false for a signed-in user and skips the shared response cache, and the app hides "Import File from URL". With the variable on both apps answer the same; the vendor env files of the parity environment turn it on, the assets-limit pair keeps it off (tests/parity/src/files/import.test.ts).',
	},
	// Spec 042 (D-237..D-237.5): Custom API, endpoints defined by the admin with SQL.
	{
		id: 'D-237',
		feature: '042',
		kind: 'http',
		endpoints: route('/api', '/backoffice/custom-apis'),
		location: { any: true },
		reason:
			'GET, POST, PATCH /api/* (endpoints an admin defines with SQL) and GET, POST, PATCH, DELETE /backoffice/custom-apis(/:id), POST /backoffice/custom-apis/test (admin only) exist at Backoffice only while BACKOFFICE_CUSTOM_API_ENABLED=true (Directus 404, also Backoffice with the variable off); never in the shared response cache. tests/parity/src/custom-api/*.test.ts check each app.',
	},
	{
		id: 'D-237.1',
		feature: '042',
		kind: 'doc',
		reason:
			'/api sits outside the /backoffice/ prefix of D-189.6: while BACKOFFICE_CUSTOM_API_ENABLED is on, an endpoint extension named api is hidden at Backoffice (Directus still serves it). Measured M-13 (research.md of 042).',
	},
	{
		id: 'D-237.2',
		feature: '042',
		kind: 'doc',
		reason:
			'Backoffice migration 20261219A creates backoffice_endpoints, a hidden system collection at Backoffice (403 on /items, no GraphQL type, left out of the Data Model) and a table Directus does not manage; the normalizers drop backoffice_* from /collections, introspection and SDL. tests/parity/src/custom-api/definitions.test.ts, bootstrap/cross.test.ts.',
	},
	{
		id: 'D-237.3',
		feature: '042',
		kind: 'doc',
		reason:
			'BACKOFFICE_CUSTOM_API_ENABLED (default false) is read by Backoffice only; the vendor env files of the parity environment turn it on, the assets-limit pair keeps it off (tests/parity/src/custom-api/routes.test.ts).',
	},
	{
		id: 'D-237.4',
		feature: '042',
		kind: 'doc',
		reason:
			'Environment Sync (032, Directus 404 at /backoffice/sync) gets an endpoints group keyed by method and path, refused when the two databases are of another kind.',
	},
	{
		id: 'D-237.5',
		feature: '042',
		kind: 'doc',
		reason:
			'CUSTOM_API_STEP_REJECTED, CUSTOM_API_STEP_NO_ROW, CUSTOM_API_STEP_MISSING_COLUMN (400 with the step name) answer a refused step of a POST or PATCH endpoint at /api/* only; they are defined in the Custom API code, not in the error codes ported from Directus.',
	},
	// Owner change 2026-12-21 (D-238, constitution 3.5.0): the metric name and check prefixes default to Backoffice names.
	{
		id: 'D-238',
		feature: '001',
		kind: 'doc',
		reason:
			'METRICS_NAME_PREFIX defaults to backoffice_ and METRICS_HEALTH_CHECK_PREFIX to backoffice-metric- (Directus directus_, directus-metric-): /metrics names differ in the prefix only. observability/metrics.test.ts reads backoffice_ as directus_ and compares the rest; the defaults are checked by the libs/env unit tests.',
	},
	// Spec 043 (D-239..D-239.2): three Content layouts of the Backoffice app.
	{
		id: 'D-239',
		feature: '043',
		kind: 'doc',
		reason:
			'The Content collection page has three internal layouts more than Directus (bo-tree, bo-timeline, bo-spreadsheet). They only use routes both APIs have; no API, database or preset shape change.',
	},
	{
		id: 'D-239.1',
		feature: '043',
		kind: 'doc',
		reason:
			'A preset in the shared directus_presets may hold a layout id Directus does not have. Measured (M1, research.md of 043): the Directus app shows an empty list area, writes nothing on open, and choosing Table in the Layout select brings the table back. apps/web-e2e/src/content-layouts-bo.spec.ts at proxy-directus.',
	},
	{
		id: 'D-239.2',
		feature: '043',
		kind: 'doc',
		reason:
			'The three layouts are listed on the Content collection page, in the preset form and in the item select drawer, for user collections only; Directus lists every registered layout wherever it has a Layout select.',
	},
	// Owner 2026-12-24: the quick language button of the Backoffice app.
	{
		id: 'D-242',
		feature: '012',
		kind: 'doc',
		reason:
			'The Backoffice app has a language button (sidebar and public pages); Directus only has the Language field of the user page. It writes directus_users.language through PATCH /users/me, which both APIs have; no API, database or value shape change.',
	},
	{
		id: 'D-243',
		feature: '012',
		kind: 'doc',
		reason:
			'The Backoffice app supports screens from 360 px wide and touch: the page header wraps, a dashboard shows its tiles in one column below 768 px, small controls have a larger touch area, a Kanban card moves after a hold. Web app only; no API, database or saved value change.',
	},
	{
		id: 'D-244',
		feature: '014',
		kind: 'doc',
		reason:
			'The map layout fits its data on the first open also when the items arrive before the map has loaded; Directus then stays on the world view. Web app only: the camera it saves in layout_options.map.cameraOptions has the shape Directus saves after its own fit.',
	},
	{
		id: 'D-245',
		feature: '018',
		kind: 'doc',
		reason:
			'Insights variables are kept per dashboard: each dashboard has the default and the value of its own variable panels. Directus keeps one map for every dashboard, so a key used in two dashboards has one value and the default of the panel that comes last. Web app only, values live in the page; no API, database or saved value change.',
	},
	{
		id: 'D-246',
		feature: '003',
		kind: 'doc',
		reason:
			'The enforce_tfa claim of an access token covers the policies of GET /policies/me/globals (attached to the user, parent roles, IP filter); Directus reads only those of the role of the user. Tested per app in src/auth/tfa.test.ts and src/auth/sso-openid.test.ts.',
	},
	// D-247..D-249.1: security fixes of Directus 12 (owner 2026-12-29), written after reading its diffs.
	{
		id: 'D-247',
		feature: '005',
		kind: 'doc',
		reason:
			'A filter of more than 50 nested fields and a dynamic variable path longer than MAX_RELATIONAL_DEPTH are refused before parsing (400 INVALID_QUERY); a wildcard alias key next to a wildcard field answers 400, Directus never ends the expansion.',
	},
	{
		id: 'D-247.1',
		feature: '003',
		kind: 'doc',
		reason: 'A relative login redirect that normalizes to `//host` is refused; Directus returns it.',
	},
	{
		id: 'D-247.2',
		feature: '003',
		kind: 'doc',
		reason:
			'Inviting users needs the create permission for every address; Directus answers 200 for an address that has a user and 403 for another.',
	},
	{
		id: 'D-248',
		feature: '007',
		kind: 'doc',
		reason:
			'0.0.0.0 in IMPORT_IP_DENY_LIST also covers 0.0.0.0/8 and ::, and the IPv4 rules cover the IPv6 forms that embed an IPv4 address.',
	},
	{
		id: 'D-248.1',
		feature: '020',
		kind: 'doc',
		reason: 'The target of a redirect of a sandbox request needs the request.urls scope too.',
	},
	{
		id: 'D-249',
		feature: '006',
		kind: 'doc',
		reason: 'Only the known geometry subtypes are accepted; Directus writes the string into the DDL.',
	},
	{
		id: 'D-249.1',
		feature: '006',
		kind: 'doc',
		reason:
			'PATCH /relations with a partial body keeps the foreign key; Directus drops it and answers 200. Tested per app in src/schema-management/relations.test.ts.',
	},
	{
		id: 'D-253',
		feature: '018',
		kind: 'doc',
		reason: 'Web only: the results of a panel with two queries keep the query order; Directus takes the answer order.',
	},
	{
		id: 'D-253.1',
		feature: '013',
		kind: 'doc',
		reason: 'Web only: presentation fields are not read-only for being off the field list of a permission.',
	},
	{
		id: 'D-253.2',
		feature: '013',
		kind: 'doc',
		reason: 'Web only: two edits of one related row in one tick are one update entry; Directus sends two.',
	},
	{
		id: 'D-253.3',
		feature: '014',
		kind: 'doc',
		reason: 'Web only: the export leaves out deleted fields of a saved layout; Directus sends them and gets a 403.',
	},
	{
		id: 'D-253.4',
		feature: '016',
		kind: 'doc',
		reason:
			'Web only: a key the form drops because it equals its initial value keeps the conditions or the validation; Directus clears them.',
	},
	// D-254..D-269: the second group of fixes of Directus 12 (owner 2026-12-29), written after reading its diffs. Tested
	// per app in the file each reason names, where Directus answers what it does there.
	{
		id: 'D-254',
		feature: '010',
		kind: 'doc',
		reason:
			'The hash endpoints (REST and GraphQL) need a signed-in user, 403 without one; Directus answers everyone. src/system/utils-misc.test.ts, src/graphql/system.test.ts.',
	},
	{
		id: 'D-255',
		feature: '011',
		kind: 'doc',
		reason:
			'A GraphQL document may select as many fields, fragments expanded, as GRAPHQL_QUERY_TOKEN_LIMIT, and may send each public system mutation (login, password request and reset, invite accept, register) once; Directus limits its tokens only. src/graphql/errors.test.ts.',
	},
	{
		id: 'D-256',
		feature: '009',
		kind: 'doc',
		reason:
			'A manual flow needs a login; Directus runs it for everyone when the Public role may read the item. src/flows/manual.test.ts.',
	},
	{
		id: 'D-257',
		feature: '003',
		kind: 'doc',
		reason:
			'A token that is no string answers 401 before the database. Directus compares it there: 401 (logout 204) on Postgres and SQLite, 500 on MySQL, where a number finds the session of someone else by a cast. src/auth/authenticate.test.ts, src/auth/refresh.test.ts.',
	},
	{
		id: 'D-258',
		feature: '007',
		kind: 'doc',
		reason:
			'A file may not take the path of another file, a path of the extensions folder or of the API, nor an unknown storage location, TUS uploads too; Directus checks the path of other files only outside TUS. src/files/files.test.ts, src/files/tus.test.ts.',
	},
	{
		id: 'D-259',
		feature: '007',
		kind: 'doc',
		reason:
			'The result of a transformation may have as many pixels as ASSETS_TRANSFORM_IMAGE_MAX_DIMENSION squared and sides of 65500, 400 above it (what a crop takes off counts only when sharp has to keep it); Directus limits the source only. A photo with an EXIF orientation is turned before such a crop, so its bytes differ a little. src/files/assets.test.ts.',
	},
	{
		id: 'D-260',
		feature: '010',
		kind: 'doc',
		reason:
			'An update of a share checks the item it points at like a new share and may not change the author. src/system/shares.test.ts.',
	},
	{
		id: 'D-261',
		feature: '008',
		kind: 'doc',
		reason:
			'Updates and deletes of comments by keys or by a query need a login too, an update may not point at an item the caller cannot read nor change the author. src/history/comments.test.ts.',
	},
	{
		id: 'D-262',
		feature: '004',
		kind: 'http',
		// The list of fields app access gives on directus_settings, `*` at Directus. The answers of GET /settings and of
		// the data model routes to an app user are compared per app in src/system/settings.test.ts.
		endpoints: ['GET /permissions/me', 'POST /graphql/system'],
		location: { jsonPointer: /^\/data\/(permissions_me\/)?directus_settings\/read\/fields$/ },
		reason:
			'App access alone reads the settings fields the app needs (settings-fields.yaml); Directus gives it every field, AI keys and login rules too.',
	},
	{
		id: 'D-263',
		feature: '009',
		kind: 'doc',
		reason:
			'The Update Data and Delete Data operations without a key and without a query do nothing; Directus writes every item of the collection. src/flows/operations.test.ts.',
	},
	{
		id: 'D-264',
		feature: '009',
		kind: 'doc',
		reason:
			'Create, Update and Delete Data on a system collection go through its service (its checks, caches and stored files); Directus writes the rows only. src/flows/operations.test.ts.',
	},
	{
		id: 'D-265',
		feature: '009',
		kind: 'doc',
		reason:
			'The run log of a flow also redacts secrets under `body`, at any depth and in arrays; Directus only right under `payload`. src/flows/logs.test.ts.',
	},
	{
		id: 'D-266',
		feature: '010',
		kind: 'doc',
		reason:
			'Revert writes only the fields that differ, never a concealed, hashed or encrypted one, through the service of the collection, and needs read permission on the item; Directus writes the whole snapshot, the mask of a secret too. src/system/utils-misc.test.ts.',
	},
	{
		id: 'D-267',
		feature: '006',
		kind: 'doc',
		reason:
			'A diff that adds or removes one property of a collection, field or relation is an update, one that makes a folder of a table is 400, and the `bo_*` columns an older file does not have stay; Directus drops or creates the collection and drops the columns. src/schema-management/schema.test.ts.',
	},
	{
		id: 'D-268',
		feature: '008',
		kind: 'doc',
		reason:
			'The revisions of a bulk update hold the data of their own item; Directus pairs the rows by index. src/history/revisions.test.ts.',
	},
	{
		id: 'D-269',
		feature: '003',
		kind: 'doc',
		reason:
			'Two refreshes of a session at once give one new session on MySQL and MariaDB too; Directus makes two there. src/auth/refresh.test.ts.',
	},
	{
		id: 'D-270',
		feature: '005',
		kind: 'doc',
		reason:
			'_some and _none with several conditions match the items where one related item meets them, also in a permission rule; Directus skips them, so every row matches. src/items/filter-quantifiers.test.ts.',
	},
	{
		id: 'D-271',
		feature: '007',
		kind: 'doc',
		reason:
			'A rename, a delete and a replacement of a file delete its own object and the images made of it only; Directus deletes every object whose name starts the same, files of others too. A replacement puts the new content in place before it deletes anything, so two at once lose no content. src/files/files.test.ts.',
	},
	{
		id: 'D-272',
		feature: '007',
		kind: 'doc',
		reason:
			'A generated image is named after the id of its file, not after filename_disk, which may not look like the name of one (403). src/files/cross-use.test.ts.',
	},
	{
		id: 'D-273',
		feature: '007',
		kind: 'doc',
		reason:
			'On S3 a file whose name has characters outside ASCII can be renamed; Directus answers 500. src/files/files.test.ts.',
	},
	{
		id: 'D-250',
		feature: '044',
		kind: 'http',
		// Only the collections of src/items/insensitive-operators.test.ts, and only where Directus refused the request.
		endpoints: ['GET /items/parity_insensitive_*', 'SEARCH /items/parity_insensitive_*'],
		location: { any: true },
		when: { directusStatus: 400, directusCode: 'INVALID_QUERY' },
		reason:
			'_ieq, _nieq and _nicontains filter text fields without case at Backoffice; Directus answers 400, the field type does not contain the operator (spec 044 T002, Postgres, MySQL, SQLite).',
	},
	{
		id: 'D-250.1',
		feature: '044',
		kind: 'doc',
		reason:
			'A bookmark, panel or interface option with one of the three operators is saved in the shared tables (200 at Directus too); the Directus app opening it sends the same filter and gets the D-250 answer (D-250.3 for a panel).',
	},
	{
		id: 'D-250.2',
		feature: '044',
		kind: 'doc',
		reason:
			'A permission whose row filter uses one of the three operators is refused at Backoffice (400 INVALID_PAYLOAD), saved at Directus, where every read of the policy then fails; the D-185 http entry (same endpoints and code) accepts the response difference. The validation of a permission and the import and export rules (Backoffice only) may use them.',
	},
	{
		id: 'D-250.3',
		feature: '044',
		kind: 'doc',
		reason:
			'GraphQL: string_filter_operators and id_filter_operators have _ieq, _nieq and _nicontains at Backoffice only; introspection, SDL and server_specs_graphql are compared without those three fields (withoutBackofficeIntrospection, withoutBackofficeSdl in src/normalizers.ts) and with no ETag compare (src/parity.ts). The "Did you mean" text of a mistyped operator may name them.',
	},
	{
		id: 'D-250.4',
		feature: '044',
		kind: 'doc',
		reason:
			'The web filter lists the three operators for text fields, but not in the row filter tab of the read, create, update and delete permissions; the Directus app does not have them.',
	},
	{
		id: 'D-250.5',
		feature: '044',
		kind: 'http',
		// Only the collections of src/items/insensitive-operators.test.ts, and only where Backoffice refused the value.
		endpoints: ['POST /items/parity_insensitive_*', 'PATCH /items/parity_insensitive_*'],
		location: { any: true },
		when: { backofficeCode: 'FAILED_VALIDATION' },
		reason:
			'Rules checked outside the database (validation of a field or permission, field conditions, the Condition step of a flow, the registration e-mail filter): Backoffice checks the three operators, Directus ignores them and writes the value (spec 044 T002).',
	},
	// Spec 045 (D-251..D-251.2): the Flows page of the Backoffice app. Web only, with routes and values both APIs have.
	{
		id: 'D-251',
		feature: '045',
		kind: 'doc',
		reason:
			'The row menu of the Flows page has "Duplicate Flow": one POST /flows with the operations and their links, inactive; and the list has a keyword box and a filter that run on the page; Directus 11.17.4 has none of the three. apps/web-e2e/src/settings-flows-overview.spec.ts, settings-flows-cross-use.spec.ts (6).',
	},
	{
		id: 'D-251.1',
		feature: '045',
		kind: 'doc',
		reason:
			'A flow name `$t:<key>` in the shared directus_flows reads as the translation of the key in the Backoffice app; the Directus app shows the stored text (measured 2026-12-30, research.md R10 of 045). settings-flows-cross-use.spec.ts (7).',
	},
	{
		id: 'D-251.2',
		feature: '045',
		kind: 'doc',
		reason:
			'The name in the flow drawer is typed or a translation key chosen or created; Directus 11.17.4 has a plain input. The body of POST and PATCH /flows is the same.',
	},
	// Spec 046 (D-252..D-252.4): the default action of the Save button on the item page.
	{
		id: 'D-252',
		feature: '046',
		kind: 'doc',
		reason:
			'Backoffice migration 20261231A adds directus_settings.bo_default_save_action with its directus_fields row, so on a shared database both apps read and write it as a plain field; a database Directus made alone does not have it. App access alone reads it at Backoffice too (settings-fields.yaml, D-262), and an older schema snapshot does not drop it there (D-267). tests/parity/src/system/settings.test.ts, bootstrap/cross.test.ts.',
	},
	{
		id: 'D-252.1',
		feature: '046',
		kind: 'doc',
		reason:
			'The Project Settings form of the Directus app shows the field as a select at its end and saves it; the Save button of its item page does not follow it (measured 2026-12-30, research.md R4 of 046). apps/web-e2e/src/settings-cross-use.spec.ts.',
	},
	{
		id: 'D-252.2',
		feature: '046',
		kind: 'doc',
		reason:
			'On the item page of the Content module the Save button of the Backoffice app runs the default action of the project and is named after it, also when none is chosen (Save and Quit); the menu next to it leaves that action out and has Save and Quit; a new item its author may not read goes back to the list after Save and Stay. The Directus app always saves and quits. apps/web-e2e/src/content-item.spec.ts.',
	},
	{
		id: 'D-252.3',
		feature: '046',
		kind: 'doc',
		reason:
			'Known risk: Directus 12 has a column of its own for the same setting (default_save_action). On a shared database upgraded to it the two settings stand side by side and are not kept equal.',
	},
	{
		id: 'D-252.4',
		feature: '046',
		kind: 'doc',
		reason:
			'The item page of the Backoffice app ignores a second save (button, menu, shortcut) while one is running, and after Save and Create New its Save button is off until the new form has a change. The Directus app sends the second request. apps/web-e2e/src/content-item.spec.ts.',
	},
	// Spec 014, 2026-12-31: one preset per user and collection when two changes overlap.
	{
		id: 'D-274',
		feature: '014',
		kind: 'doc',
		reason:
			'A change of the page preset made before the answer to the first POST /presets waits for it and is sent as a PATCH of that preset; the Directus app sends a second POST, so the user has two presets for the collection and a reload reads the first (measured on 11.17.4). Web app only: the bodies are the same, and so are the requests when changes do not overlap.',
	},
	// Spec 014, 2026-12-31: a string key typed by hand on the item form.
	{
		id: 'D-275',
		feature: '014',
		kind: 'doc',
		reason:
			'The item form takes unaccented Latin letters, digits, "-", "_", "." and ":" only in a string primary key typed by hand; the Directus app takes any text. Web app only: both APIs still accept any key.',
	},
	// Owner 2027-01-01: display details of the tables, the page header, the module tiles and the charts.
	{
		id: 'D-276',
		feature: '012',
		kind: 'doc',
		reason:
			'Number columns of the table layout go to the right unless the preset says otherwise, a pie slice has the text and color of the choice of its field, the pie legend shows by default when it has room, and the date axis of a time series has the month names of the app language. Web app only: the defaults are not saved, so presets and panel options keep the values Directus reads.',
	},
];
