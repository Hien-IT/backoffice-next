// FR-105: values that cannot match between two servers, and how they are compared instead.

/** Retry-After: compare the format only (seconds or HTTP date). */
export function normalizeHeader(name: string, value: string | undefined): string | undefined {
	if (value === undefined) return undefined;
	if (name === 'set-cookie') return normalizeSetCookie(value);
	if (name === 'location') return normalizeLocation(value);
	if (name === 'retry-after')
		return /^\d+$/.test(value) ? '<seconds>' : Number.isNaN(Date.parse(value)) ? value : '<http-date>';
	if (name === 'content-disposition') return normalizeContentDisposition(value);
	return value;
}

/**
 * Feature 005 (contracts/export.md §2): export file names end with getDateTimeFormatted() (YYYYMMDD-HMS, hours, minutes
 * and seconds not padded), which differs between two requests; also inside the `filename*=` part (names outside ASCII).
 * Feature 007 (FR-041): zip names put it after a dash (`folder-<name>-<datetime>.zip`, `files-<datetime>.zip`).
 */
export function normalizeContentDisposition(value: string): string {
	return value.replace(/( |%20|-)\d{8}-\d{1,6}(?=\.\w+"?(;|$))/g, '$1<timestamp>');
}

export function normalizeBody(path: string, body: unknown): unknown {
	if (/^\/server\/specs\/oas$/i.test(path)) return normalizeOas(body);
	if (/^\/(collections|fields)\/?(\?|$)/.test(path)) return normalizeDeep(withoutBackofficeCollections(body));
	if (/^\/graphql(\?|$)/.test(path)) return normalizeDeep(withoutBackofficeIntrospection(body));
	// The system scope too: its Subscription type covers every collection, backoffice_migrations_mutated at Directus.
	if (/^\/graphql\/system(\?|$)/.test(path))
		return normalizeDeep(withoutBackofficeIntrospection(withoutBackofficeSpecs(body)));
	return normalizeDeep(body);
}

/**
 * Spec 022 D-181: Backoffice lists backoffice_migrations as a hidden system collection, Directus as a table with
 * `meta: null`; the lists of both apps are compared without the backoffice_* collections and their fields.
 */
function withoutBackofficeCollections(body: unknown): unknown {
	if (!isObject(body) || !Array.isArray(body['data'])) return body;

	return {
		...body,
		data: body['data'].filter((item) => !(isObject(item) && String(item['collection']).startsWith('backoffice_'))),
	};
}

/** OAS: info.version is a hash of the request time; tags and paths follow catalog order (no ORDER BY). */
export function normalizeOas(body: unknown): unknown {
	if (!isObject(body)) return body;

	const out: Record<string, unknown> = { ...body };

	if (isObject(out['info'])) {
		const { version: _version, ...info } = out['info'];
		out['info'] = info;
	}

	// Spec 022 D-181: Directus documents backoffice_migrations as an items collection (admin), Backoffice has no static
	// system tag for it; both are compared without it.
	const backoffice = (value: unknown) =>
		isObject(value) && String(value['x-collection'] ?? '').startsWith('backoffice_');

	if (Array.isArray(out['tags'])) {
		out['tags'] = out['tags']
			.filter((tag) => !backoffice(tag))
			.sort((a, b) => String(nameOf(a)).localeCompare(String(nameOf(b))));
	}

	if (isObject(out['paths'])) {
		out['paths'] = Object.fromEntries(
			Object.entries(out['paths'])
				.filter(([path]) => !path.startsWith('/items/backoffice_'))
				.sort(([a], [b]) => a.localeCompare(b)),
		);
	}

	if (isObject(out['components']) && isObject(out['components']['schemas'])) {
		const schemas = Object.entries(out['components']['schemas']).filter(([, schema]) => !backoffice(schema));
		out['components'] = { ...out['components'], schemas: Object.fromEntries(schemas) };
	}

	return out;
}

/** Spec 022 D-181: the introspection types sorted by name (used when one side had backoffice_migrations types). */
export function sortIntrospectionTypes(body: unknown): unknown {
	if (!isObject(body) || !isObject(body['data']) || !isObject(body['data']['__schema'])) return body;

	const schema = body['data']['__schema'];
	if (!Array.isArray(schema['types'])) return body;

	const types = [...schema['types']].sort((a, b) => String(nameOf(a)).localeCompare(String(nameOf(b))));
	return { ...body, data: { ...body['data'], __schema: { ...schema, types } } };
}

/**
 * The rows of a `/fields` list by collection and field. On MySQL the catalog query of `columnInfo()` has no ORDER BY
 * and its row order follows the plan of the moment (measured 2026-12-10: by ordinal position or by column name), and
 * each app caches its own answer, so the two lists hold the same rows in two orders (CI 43171046446, 48355601524).
 */
export function sortFieldRows(body: unknown): unknown {
	if (!isObject(body) || !Array.isArray(body['data'])) return body;

	const key = (row: unknown) => (isObject(row) ? `${String(row['collection'])}\n${String(row['field'])}` : '');
	const data = [...body['data']].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
	return { ...body, data };
}

/** Spec 022 D-181: `server_specs_graphql` (the SDL through /graphql/system) without backoffice_migrations. */
function withoutBackofficeSpecs(body: unknown): unknown {
	if (!isObject(body) || !isObject(body['data']) || typeof body['data']['server_specs_graphql'] !== 'string')
		return body;
	return {
		...body,
		data: { ...body['data'], server_specs_graphql: withoutBackofficeSdl(body['data']['server_specs_graphql']) },
	};
}

/** Spec 023 D-186: the GraphQL input type of a json path filter (Backoffice only). */
export const JSON_PATH_TYPE = 'json_path_filter_operators';

/**
 * An input type both apps have as long as a field uses it. Oracle has no boolean fields, so there only the json path
 * input names it, at Backoffice: left out when nothing else does (D-186).
 */
const BOOLEAN_TYPE = 'boolean_filter_operators';

/** Spec 028 D-205: the GraphQL input types of a field compare filter (Backoffice only). */
export const FIELD_COMPARE_TYPES = ['field_compare_operators', 'field_ref'];

/**
 * Spec 044 D-250.3: the input fields Backoffice adds to the two input types below, which both apps have. `_nieq` in a
 * GraphQL response or SDL tells that it holds them.
 */
const INSENSITIVE_INPUTS = ['id_filter_operators', 'string_filter_operators'];
const INSENSITIVE_FIELDS = ['_ieq', '_nieq', '_nicontains'];
export const INSENSITIVE_MARK = '_nieq';

/** A Backoffice-only GraphQL input type name (D-186, D-205). */
export function isBackofficeInputType(name: unknown): boolean {
	return name === JSON_PATH_TYPE || FIELD_COMPARE_TYPES.includes(String(name));
}

/**
 * Spec 022 D-181, spec 025 D-189.5, spec 029 D-207.1, spec 030 D-210.2, spec 037 D-221.3, spec 042 D-237.2: the
 * Backoffice system tables Directus sees as plain tables.
 */
export const BACKOFFICE_TABLE =
	/backoffice_(?:migrations|permissions|passkeys|indexes|password_policies|password_history|tokens|endpoints)/;

/**
 * Spec 022 D-181: an introspection result without the backoffice_migrations types and the root fields named after it
 * (Directus has them in /graphql for the admin, Backoffice in neither scope, like directus_migrations).
 * Spec 023 D-186: also without the json_path_filter_operators type and the `<f>_json` input fields of that type, which
 * only Backoffice has. Spec 044 D-250.3: and without the case-insensitive operators of strings and ids.
 */
export function withoutBackofficeIntrospection(body: unknown): unknown {
	if (!isObject(body) || !isObject(body['data']) || !isObject(body['data']['__schema'])) return body;

	const schema = body['data']['__schema'];
	if (!Array.isArray(schema['types'])) return body;

	const named = (value: unknown) =>
		isObject(value) && (BACKOFFICE_TABLE.test(String(value['name'] ?? '')) || isBackofficeInputType(value['name']));
	const jsonPathInput = (value: unknown) => isObject(value) && isBackofficeInputType(typeName(value['type']));
	const types = schema['types']
		.filter((type) => !named(type))
		.map((type) => {
			if (!isObject(type)) return type;
			let kept = type;
			if (Array.isArray(type['fields'])) kept = { ...kept, fields: type['fields'].filter((field) => !named(field)) };
			if (Array.isArray(type['inputFields'])) {
				const added = INSENSITIVE_INPUTS.includes(String(type['name'])) ? INSENSITIVE_FIELDS : [];
				kept = {
					...kept,
					inputFields: type['inputFields'].filter(
						(field) => !jsonPathInput(field) && !(isObject(field) && added.includes(String(field['name']))),
					),
				};
			}
			return kept;
		});

	const usesBoolean = types.some(
		(type) =>
			isObject(type) &&
			Array.isArray(type['inputFields']) &&
			type['inputFields'].some((field) => isObject(field) && typeName(field['type']) === BOOLEAN_TYPE),
	);
	const used = usesBoolean ? types : types.filter((type) => !isObject(type) || type['name'] !== BOOLEAN_TYPE);

	return { ...body, data: { ...body['data'], __schema: { ...schema, types: used } } };
}

/** The named type under NON_NULL / LIST wrappers of an introspection type reference. */
function typeName(ref: unknown): unknown {
	return isObject(ref) ? (ref['name'] ?? typeName(ref['ofType'])) : undefined;
}

/** extensions.reset, observedValue and the REQUESTS_EXCEEDED message depend on time: keep their type or shape. */
export function normalizeDeep(value: unknown, key?: string): unknown {
	if (key === 'access_token' && typeof value === 'string') return normalizeJwt(value);
	if (key === 'refresh_token' && typeof value === 'string') return tokenKind(value);
	// TFA secrets are random (POST /users/me/tfa/generate): keep the base32 shape and the otpauth URL around them.
	if (key === 'secret' && typeof value === 'string' && /^[A-Z2-7]+$/.test(value)) return '<base32>';
	if (key === 'otpauth_url' && typeof value === 'string') return value.replace(/secret=[A-Z2-7]+/, 'secret=<base32>');
	if (key === 'reset' && typeof value === 'number') return '<number>';
	// The Redis store answers with a date (ISO string) instead of a number.
	if (key === 'reset' && typeof value === 'string' && !Number.isNaN(Date.parse(value))) return '<date>';
	if (key === 'observedValue') return `<${typeof value}>`;

	if (key === 'message' && typeof value === 'string' && value.startsWith('Too many requests, retry after ')) {
		return 'Too many requests, retry after <duration>.';
	}

	if (Array.isArray(value)) return value.map((item) => normalizeDeep(item));
	if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizeDeep(v, k)]));
	return value;
}

function nameOf(value: unknown): unknown {
	return isObject(value) ? value['name'] : value;
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Feature 003 (research R4, R11): tokens are random, cookies carry them, SSO redirects carry PKCE values.

const TOKEN64 = /^[A-Za-z0-9_-]{64}$/;

/** Payload of a JWT, or undefined when the value is not one. */
export function decodeJwt(value: string): Record<string, unknown> | undefined {
	const parts = value.split('.');
	if (parts.length !== 3) return undefined;

	try {
		const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8'));
		return isObject(payload) ? payload : undefined;
	} catch {
		return undefined;
	}
}

/** `<empty>`, `<jwt>`, `<token64>` (nanoid(64) refresh/session token) or the value itself. */
export function tokenKind(value: string): string {
	if (value === '') return '<empty>';
	if (decodeJwt(value)) return '<jwt>';
	if (TOKEN64.test(value)) return '<token64>';
	return value;
}

/** Access token: its claims without iat/exp, plus ttl = exp - iat; random claims (session) as their kind. */
export function normalizeJwt(value: string): unknown {
	const payload = decodeJwt(value);
	if (!payload) return tokenKind(value);

	const { iat, exp, ...claims } = payload;
	if (typeof claims['session'] === 'string') claims['session'] = tokenKind(claims['session']);

	return { claims, ttl: typeof iat === 'number' && typeof exp === 'number' ? exp - iat : null };
}

/** Each cookie as `name=<kind>; attributes`; Expires as <past> or <future>; cookies sorted by name. */
export function normalizeSetCookie(header: string, now = Date.now()): string {
	return header
		.split('\n')
		.map((cookie) => {
			const [pair = '', ...attributes] = cookie.split(';').map((part) => part.trim());
			const index = pair.indexOf('=');
			const name = index === -1 ? pair : pair.slice(0, index);
			const value = index === -1 ? '' : pair.slice(index + 1);

			const attrs = attributes.map((attribute) => {
				const [key = '', ...rest] = attribute.split('=');
				if (key.toLowerCase() !== 'expires') return attribute;
				const time = Date.parse(rest.join('='));
				return `Expires=${Number.isNaN(time) ? '<invalid>' : time <= now ? '<past>' : '<future>'}`;
			});

			return [`${name}=${tokenKind(decodeURIComponent(value))}`, ...attrs].join('; ');
		})
		.sort()
		.join('\n');
}

const RANDOM_PARAMS = ['state', 'nonce', 'code_challenge', 'code'];

/** Location of SSO redirects: PKCE and state values are random, keep the parameter, not its value. */
export function normalizeLocation(value: string): string {
	const absolute = /^[a-z][a-z0-9+.-]*:/i.test(value);
	const url = new URL(value, 'http://relative.invalid');
	let changed = false;

	for (const param of RANDOM_PARAMS) {
		if (url.searchParams.has(param)) {
			url.searchParams.set(param, `<${param}>`);
			changed = true;
		}
	}

	if (!changed) return value;
	return absolute
		? url.toString()
		: `${url.pathname}${url.search}${url.hash}`.replace(/^\//, value.startsWith('./') ? './' : '/');
}

/** Text body of an Express redirect ("Found. Redirecting to <url>"): the URL like the Location header. */
export function normalizeText(text: string): string {
	return withoutBackofficeSdl(
		text.replace(/^(.+\. Redirecting to )(\S+)$/, (_m, prefix: string, url: string) => prefix + normalizeLocation(url)),
	);
}

/**
 * Spec 022 D-181: an SDL without the definitions named after backoffice_migrations (with their one-line description)
 * and the root fields named after it; checked byte for byte against the Backoffice SDL of the same database.
 * Spec 023 D-186: also without `input json_path_filter_operators` and the `<f>_json: json_path_filter_operators` lines.
 */
export function withoutBackofficeSdl(sdl: string): string {
	const marks = [JSON_PATH_TYPE, 'field_compare_operators', INSENSITIVE_MARK];
	if (!BACKOFFICE_TABLE.test(sdl) && !marks.some((mark) => sdl.includes(mark))) return sdl;

	const trailing = /\n*$/.exec(sdl)![0];

	return (
		sdl
			.replace(
				/^(?:"""[^\n]*"""\n)?(?:type|input|enum|interface) \w*backoffice_(?:migrations|permissions|passkeys|indexes|password_policies|password_history|tokens|endpoints)\w* \{\n[\s\S]*?^\}(?:\n\n|\n|$)/gm,
				'',
			)
			.replace(
				/^ {2}\w*backoffice_(?:migrations|permissions|passkeys|indexes|password_policies|password_history|tokens|endpoints)\w*[(:][^\n]*\n/gm,
				'',
			)
			.replace(/^input json_path_filter_operators \{\n[\s\S]*?^\}(?:\n\n|\n|$)/gm, '')
			.replace(/^ {2}\w+_json: json_path_filter_operators\n/gm, '')
			// Spec 028 D-205: the two inputs and the `<f>_field` lines.
			.replace(/^input (?:field_compare_operators|field_ref) \{\n[\s\S]*?^\}(?:\n\n|\n|$)/gm, '')
			.replace(/^ {2}\w+_field: field_compare_operators\n/gm, '')
			// Spec 044 D-250.3: three lines inside the inputs of strings and ids.
			.replace(/^input (?:id|string)_filter_operators \{\n[\s\S]*?^\}/gm, (input) =>
				input.replace(/^ {2}_(?:ieq|nieq|nicontains): \w+\n/gm, ''),
			)
			.replace(/^input boolean_filter_operators \{\n[\s\S]*?^\}(?:\n\n|\n|$)/gm, (input, _offset, rest: string) =>
				rest.includes(`: ${BOOLEAN_TYPE}`) ? input : '',
			)
			.replace(/\n+$/, '') + trailing
	);
}

/**
 * Feature 006 (research R5): `meta.id` of fields and relations is the auto-increment id of directus_fields and
 * directus_relations, different between the Directus run and the Backoffice run of the same scenario.
 */
export function normalizeMetaIds(value: unknown, key?: string): unknown {
	if (key === 'meta' && value !== null && typeof value === 'object' && !Array.isArray(value) && 'id' in value) {
		const meta = value as Record<string, unknown>;
		return { ...meta, id: typeof meta['id'] === 'number' ? '<id>' : meta['id'] };
	}

	if (Array.isArray(value)) return value.map((item) => normalizeMetaIds(item));

	if (value !== null && typeof value === 'object') {
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizeMetaIds(v, k)]));
	}

	return value;
}
