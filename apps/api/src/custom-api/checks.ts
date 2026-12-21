// Backoffice (spec 042, FR-040..FR-048, research R8, data-model "Lỗi khi lưu"): the checks of a definition when it is
// saved and before a test run. Text rules, no database: a scanner blanks string literals, quoted identifiers and
// comments the way standard SQL writes them. Syntax a database reads another way (MySQL `\'`, `#`, `/*! */`; Postgres
// `$$`, nested comments; SQLite `[x]`) is refused by `unreadable`, as text the scanner blanks would run there (OWASP run
// 2026-12-21, measured). The one-statement, first-keyword and forbidden-word rules read the blanked text; the `:name`,
// `?` and blocklist rules read the text as written, like Knex does.
import { checkBlocklist } from './blocklist.js';
import type { CustomApiVendor } from './enabled.js';
import { isIsoDate, KNEX_NAMED_BINDING, UUID } from './params.js';
import { isValidPath, pathParamNames } from './path.js';
import { PARAM_TYPES as TYPES, RESERVED_NAMES, type EndpointParam } from './types.js';

export interface CheckIssue {
	field: string;
	type: string;
	invalid?: string;
	/** Owner change 2026-12-21: the 1-based statement of a POST or PATCH script the issue is about. */
	statement?: number;
}

const LINE_END = /[\r\n]/g;

/**
 * The SQL with the content of literals, quoted identifiers and comments replaced by spaces (same length). `spans` gets
 * each literal, quoted identifier and comment as written.
 */
export function scan(sql: string, spans?: string[]): string {
	let out = '';
	let i = 0;

	while (i < sql.length) {
		const char = sql[i]!;
		const next = sql[i + 1];
		let end = -1;

		if (char === "'" || char === '"' || char === '`') {
			let j = i + 1;

			while (j < sql.length) {
				if (sql[j] === char && sql[j + 1] === char) j += 2;
				else if (sql[j] === char) break;
				else j++;
			}

			// j is the closing quote, or the end of the text when the literal is not closed.
			const closed = j < sql.length;
			out += char + ' '.repeat(Math.min(j, sql.length) - i - 1) + (closed ? char : '');
			spans?.push(sql.slice(i, j + 1));
			i = j + 1;
			continue;
		}

		if (char === '-' && next === '-') {
			// Postgres ends a line comment at `\r` too; for the others the rest of that line then counts as code.
			LINE_END.lastIndex = i;
			end = LINE_END.exec(sql)?.index ?? sql.length;
		} else if (char === '/' && next === '*') {
			end = sql.indexOf('*/', i + 2);
			end = end === -1 ? sql.length : end + 2;
		}

		if (end !== -1) {
			spans?.push(sql.slice(i, end));
			out += sql.slice(i, end).replace(/[^\n]/g, ' ');
			i = end;
			continue;
		}

		out += char;
		i++;
	}

	return out;
}

/** FR-041: one `;` at the end is allowed; the runner drops it, a comment after it stays. */
export function withoutTrailingSemicolon(sql: string): string {
	const code = scan(sql);
	const last = code.trimEnd().length - 1;
	return code[last] === ';' ? sql.slice(0, last) + sql.slice(last + 1) : sql;
}

const FORBIDDEN = [
	'begin',
	'commit',
	'rollback',
	'savepoint',
	'release',
	'delete',
	'truncate',
	'drop',
	'alter',
	'create',
	'grant',
	'revoke',
];

const READ_ONLY_FORBIDDEN = ['insert', 'update', 'merge'];
const PHRASES = [/\binto\s+outfile\b/, /\binto\s+dumpfile\b/];

/** An odd run of `\` right before a quote or the end of a literal: with backslash escapes that quote does not close it. */
const ODD_BACKSLASH = /(?<!\\)(?:\\\\)*\\(?:['"]|$)/;

/**
 * OWASP run 2026-12-21 (measured on Postgres 16 and MySQL 8): what a database reads another way than the scanner, so
 * that text the scanner blanks as a literal or a comment runs (`with a as (select $$'$$), d as (delete ... /* ' *\/)`
 * saved and deleted; `select 1 /*! into outfile ... *\/` wrote a file). Each one is refused where it first shows, in
 * text the scanner still reads right. Returns what was found, as written.
 */
function unreadable(sql: string, vendor: CustomApiVendor): string[] {
	const spans: string[] = [];
	const code = scan(sql, spans);
	const found = new Set<string>();

	// Postgres dollar quoting `$tag$ ... $tag$`; MySQL `#` line comment; SQLite `[identifier]`.
	if (vendor === 'postgres' && /\$[^\s$]*\$/.test(code)) found.add('$$');
	// A `U&"..."` name or string spells any word with escapes, so the blocklist would not see it.
	if (vendor === 'postgres' && /\bu&["']/i.test(code)) found.add('U&');
	if (vendor === 'mysql' && code.includes('#')) found.add('#');
	if (vendor === 'sqlite' && code.includes('[')) found.add('[');

	for (const span of spans) {
		if (span.startsWith('/*')) {
			// Postgres nests comments; MySQL and MariaDB run the text of `/*! */` and `/*M! */`.
			if (vendor === 'postgres' && span.includes('/*', 2)) found.add('/* /*');
			if (vendor === 'mysql' && /^\/\*M?!/i.test(span)) found.add(span.slice(0, span.indexOf('!') + 1));
		} else if (span.startsWith('--')) {
			// MySQL only takes `--` for a comment before a space or a control character.
			if (vendor === 'mysql' && span.charCodeAt(2) > 0x20) found.add(span.slice(0, 3));
		} else if (span.startsWith('`')) {
			// Not a quote on Postgres.
			if (vendor === 'postgres') found.add('`');
		} else if (vendor !== 'sqlite' && ODD_BACKSLASH.test(span.slice(1, -1))) {
			// MySQL strings, Postgres `E''` strings (every string with standard_conforming_strings off).
			found.add(`\\${span[0]}`);
		}
	}

	return [...found];
}

export type SqlUsage = 'get' | 'step';

/** The first keyword of a statement, lower case, opening parentheses skipped. */
/** At most this many statements in the script of a POST or PATCH endpoint (FR-030). */
export const MAX_STATEMENTS = 10;

/**
 * OWASP run 2026-12-21: at most this many characters of SQL in a definition or a test run. Postgres reads a run of `/*`
 * in quadratic time before any timeout counts (measured: 20 KB 0.2 s, 160 KB 11 s with a 5 s timeout, 900 KB over 5 min).
 */
export const MAX_SQL_LENGTH = 20_000;

/**
 * Owner change 2026-12-21: the statements of a POST or PATCH script, split at each `;` outside literals and comments
 * (the scanner's rules); a piece of spaces and comments only is dropped.
 */
export function splitStatements(sql: string): string[] {
	const code = scan(sql);
	const out: string[] = [];
	let start = 0;

	for (let i = 0; i <= code.length; i++) {
		if (i < code.length && code[i] !== ';') continue;
		if (code.slice(start, i).trim() !== '') out.push(sql.slice(start, i).trim());
		start = i + 1;
	}

	return out;
}

/** The `:name` values a statement uses, read like Knex does (`\:`, `:name:`, `::cast` and `:1` are not names). */
export function bindingNames(sql: string): Set<string> {
	const names = new Set<string>();

	for (const match of sql.matchAll(KNEX_NAMED_BINDING)) {
		const [full, , identifier1, identifier2, name] = match;
		if (full.startsWith('\\') || identifier1 || identifier2 || !name || /^\d/.test(name)) continue;
		if (sql[match.index! - 1] === ':') continue;
		names.add(name);
	}

	return names;
}

/**
 * The words of a statement outside literals and comments, as written and lower-cased (Postgres folds an unquoted alias):
 * the column names it may return. A text rule: a later statement may only use a name an earlier one mentions, the
 * database answers whether it really returns it when the endpoint runs.
 */
function mentionedNames(statement: string): string[] {
	return [...scan(statement).matchAll(/(?<![:\w])[A-Za-z_]\w*/g)].flatMap(([word]) => [word, word.toLowerCase()]);
}

export function firstKeyword(sql: string): string {
	return /^[\s(]*([a-z]+)/i.exec(scan(sql))?.[1]?.toLowerCase() ?? '';
}

/**
 * The issues of one statement (without `field`). `names` are the `:name` values it may use: its parameters,
 * `current_user`, `current_role` and, for statement n of a script, the words of statements 1 to n-1. `declared` (the
 * parameters and the two reserved names, `names` by default) are the names a `::cast` may not take (M-11).
 */
export function checkSql(
	sql: string | null | undefined,
	usage: SqlUsage,
	vendor: CustomApiVendor,
	names: ReadonlySet<string>,
	declared: ReadonlySet<string> = names,
): Omit<CheckIssue, 'field'>[] {
	if (typeof sql !== 'string' || sql.trim() === '') return [{ type: 'custom_api_sql_required' }];

	const issues: Omit<CheckIssue, 'field'>[] = [];
	const code = scan(withoutTrailingSemicolon(sql)).toLowerCase();

	if (code.includes(';')) issues.push({ type: 'custom_api_sql_multiple' });

	const keyword = firstKeyword(sql);
	const allowed = usage === 'get' ? ['select', 'with'] : ['insert', 'update', 'select', 'with'];
	if (!allowed.includes(keyword)) issues.push({ type: 'custom_api_sql_kind', invalid: keyword });

	// A step that starts with `with` counts as a select (plan point 16): nothing in it may write.
	const readOnly = usage === 'get' || keyword === 'with' || keyword === 'select';
	const words = readOnly ? [...FORBIDDEN, ...READ_ONLY_FORBIDDEN] : FORBIDDEN;

	for (const word of words) {
		if (new RegExp(`\\b${word}\\b`).test(code)) issues.push({ type: 'custom_api_sql_forbidden', invalid: word });
	}

	for (const phrase of PHRASES) {
		const hit = phrase.exec(code)?.[0];
		if (hit) issues.push({ type: 'custom_api_sql_forbidden', invalid: hit.replace(/\s+/, ' ') });
	}

	for (const invalid of unreadable(sql, vendor)) issues.push({ type: 'custom_api_sql_forbidden', invalid });

	issues.push(...placeholderIssues(sql, code, vendor));

	const unknown = new Set<string>();
	const casts = new Set<string>();

	for (const match of sql.matchAll(KNEX_NAMED_BINDING)) {
		const [full, , identifier1, identifier2, name] = match;
		if (full.startsWith('\\')) continue;

		if (identifier1 || identifier2) {
			issues.push({ type: 'custom_api_sql_placeholder', invalid: full });
			continue;
		}

		if (!name || /^\d/.test(name)) continue;

		// `x::int`: Knex reads `:int` as a name, so a declared name right after `::` changes the cast (M-11).
		if (sql[match.index! - 1] === ':') {
			if (declared.has(name)) casts.add(name);
			continue;
		}

		if (!names.has(name)) unknown.add(name);
	}

	for (const name of unknown) issues.push({ type: 'custom_api_sql_unknown_name', invalid: name });
	for (const name of casts) issues.push({ type: 'custom_api_sql_cast_name', invalid: name });

	issues.push(...checkBlocklist(sql));

	return issues;
}

/**
 * M-11 (approved 2026-12-19): Postgres turns every `?` without `\` into `$n`, inside literals too, so any bare `?`
 * is refused there (`\?` gives `?`); MySQL and SQLite read a `?` outside literals and comments as a positional
 * placeholder; SQLite keeps the `\` of `\?`.
 */
function placeholderIssues(sql: string, code: string, vendor: CustomApiVendor): Omit<CheckIssue, 'field'>[] {
	const bare = vendor === 'postgres' ? /(^|[^\\])\?/.test(sql) : code.includes('?');
	const escaped = vendor === 'sqlite' && sql.includes('\\?');

	return bare || escaped ? [{ type: 'custom_api_sql_placeholder', invalid: escaped && !bare ? '\\?' : '?' }] : [];
}

const NAME = /^[a-z][a-z0-9_]*$/;
const RESERVED_PARAM_NAMES = [...RESERVED_NAMES, 'access_token'];

export interface DefinitionInput {
	method: string;
	path: string;
	params: EndpointParam[];
	sql: string | null;
	row_limit: number;
	timeout: number;
}

/** Every save-time issue of a definition, the path-shape uniqueness aside (the service reads the database for it). */
export function checkDefinition(input: DefinitionInput, vendor: CustomApiVendor): CheckIssue[] {
	const issues: CheckIssue[] = [];
	const add = (field: string, type: string, invalid?: string, statement?: number) =>
		issues.push({
			field,
			type,
			...(invalid === undefined ? {} : { invalid }),
			...(statement === undefined ? {} : { statement }),
		});

	const isGet = input.method === 'GET';
	const validPath = isValidPath(input.path);
	if (!validPath) add('path', 'custom_api_path_format');

	const seen = new Set<string>();

	const checkName = (field: string, name: string, reserved: readonly string[]): void => {
		if (typeof name !== 'string' || name.length > 64 || !NAME.test(name)) add(field, 'custom_api_name_format');
		else if (reserved.includes(name)) add(field, 'custom_api_name_reserved', name);
		else if (seen.has(name)) add(field, 'custom_api_name_duplicate', name);
		else seen.add(name);
	};

	input.params.forEach((param, i) => {
		checkName(`params.${i}.name`, param.name, RESERVED_PARAM_NAMES);
		for (const [key, rule] of paramRules(param, input.method))
			if (rule) add(`params.${i}.${key}`, 'custom_api_param_rule');
	});

	if (validPath) {
		const segments = pathParamNames(input.path).sort();
		const declared = input.params
			.filter((p) => p.in === 'path')
			.map((p) => p.name)
			.sort();
		if (segments.join('/') !== declared.join('/')) add('path', 'custom_api_path_params');
	}

	const names = new Set<string>([...RESERVED_NAMES, ...input.params.map((p) => p.name)]);

	if ((input.sql ?? '').length > MAX_SQL_LENGTH) {
		add('sql', 'custom_api_sql_length');
	} else if (isGet) {
		for (const issue of checkSql(input.sql, 'get', vendor, names)) add('sql', issue.type, issue.invalid);
	} else {
		// Owner change 2026-12-21: one script of 1 to 10 statements; a later statement uses a column an earlier one
		// returns by its name or alias (`returning id as order_id` → `:order_id`).
		const statements = splitStatements(input.sql ?? '');
		const declared = new Set(names);

		if (statements.length === 0) add('sql', 'custom_api_sql_required');
		if (statements.length > MAX_STATEMENTS) add('sql', 'custom_api_statements_count');

		statements.forEach((statement, i) => {
			for (const issue of checkSql(statement, 'step', vendor, names, declared))
				add('sql', issue.type, issue.invalid, i + 1);
			for (const name of mentionedNames(statement)) names.add(name);
		});
	}

	if (!isPositiveOrUnlimited(input.row_limit)) add('row_limit', 'custom_api_row_limit');
	if (!isPositiveOrUnlimited(input.timeout)) add('timeout', 'custom_api_timeout');

	return issues;
}

const isPositiveOrUnlimited = (value: unknown) => Number.isInteger(value) && ((value as number) > 0 || value === -1);

/** data-model `Tham số`: every key whose value does not fit the others. */
function paramRules(param: EndpointParam, method: string): [string, boolean][] {
	const numeric = param.type === 'integer' || param.type === 'number';
	const set = (value: unknown) => value !== null && value !== undefined;

	return [
		['in', !['path', 'query', 'body'].includes(param.in) || (param.in === 'body' && method === 'GET')],
		['type', !TYPES.includes(param.type) || (param.type === 'json' && param.in !== 'body')],
		['array', param.array && (param.in === 'path' || param.type === 'json')],
		['max_items', set(param.max_items) && !param.array],
		['default', set(param.default) && (param.in === 'path' || param.type === 'json' || !defaultFits(param))],
		['min', set(param.min) && !numeric],
		['max', (set(param.max) && !numeric) || (set(param.min) && set(param.max) && param.min! > param.max!)],
		['max_length', set(param.max_length) && param.type !== 'string'],
	];
}

function defaultFits(param: EndpointParam): boolean {
	const values = param.array ? param.default : [param.default];
	if (!Array.isArray(values) || values.length === 0) return false;

	return values.every((value) => {
		switch (param.type) {
			case 'string':
				return typeof value === 'string' && (!param.max_length || value.length <= param.max_length);
			case 'integer':
			case 'number':
				return (
					typeof value === 'number' &&
					(param.type === 'number' || Number.isInteger(value)) &&
					(param.min === null || value >= param.min) &&
					(param.max === null || value <= param.max)
				);
			case 'boolean':
				return typeof value === 'boolean';
			case 'uuid':
				return typeof value === 'string' && UUID.test(value);
			case 'date':
				return typeof value === 'string' && isIsoDate(value);
			default:
				return false;
		}
	});
}
