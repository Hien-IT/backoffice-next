// Backoffice (spec 042, owner change 2026-12-21): a hint while the admin types, from node-sql-parser in the dialect of
// the database, one lazy chunk per dialect: a syntax error with its place, or else the tables and columns the schema of
// the app does not have. A hint only: the parser does not know every form a database takes, so it never blocks a save;
// the database answers when the statement runs.

export type SyntaxHint =
	| {
			kind: 'syntax';
			line: number;
			column: number;
			/** The text the parser stopped at; null at the end of the statement. */
			found: string | null;
	  }
	| { kind: 'names'; names: string[] };

/** Real columns per table (alias fields left out), names in lower case. */
export type SchemaColumns = ReadonlyMap<string, ReadonlySet<string>>;

interface Dialect {
	load: () => Promise<unknown>;
	database: string;
}

const DIALECTS: Record<string, Dialect> = {
	postgres: { load: () => import('node-sql-parser/build/postgresql'), database: 'Postgresql' },
	mysql: { load: () => import('node-sql-parser/build/mysql'), database: 'MySQL' },
	sqlite: { load: () => import('node-sql-parser/build/sqlite'), database: 'Sqlite' },
};

/** Schemas whose tables the app schema holds; a table of any other schema (catalogs) is not checked. */
const DEFAULT_SCHEMAS = new Set(['null', 'public', 'main']);

interface Parsed {
	ast: unknown;
	tableList: string[];
	columnList: string[];
}
type Parser = { parse: (sql: string, options: { database: string }) => Parsed };
const parsers = new Map<string, Promise<Parser>>();

function parserFor(vendor: string, dialect: Dialect): Promise<Parser> {
	let parser = parsers.get(vendor);

	if (!parser) {
		parser = dialect.load().then((mod) => {
			const exports = mod as { Parser?: new () => Parser; default?: { Parser: new () => Parser } };
			const Ctor = exports.Parser ?? exports.default!.Parser;
			return new Ctor();
		});
		parsers.set(vendor, parser);
	}

	return parser;
}

/** Column and table aliases and CTE names anywhere in the tree, lower case: names the statement makes itself. */
function localNames(node: unknown, out = new Set<string>()): Set<string> {
	if (Array.isArray(node)) {
		for (const item of node) localNames(item, out);
	} else if (node && typeof node === 'object') {
		for (const [key, value] of Object.entries(node)) {
			if (key === 'as' && typeof value === 'string') out.add(value.toLowerCase());
			if (key === 'with' && Array.isArray(value)) {
				for (const cte of value as { name?: string | { value?: string } }[]) {
					const name = typeof cte.name === 'string' ? cte.name : cte.name?.value;
					if (name) out.add(name.toLowerCase());
				}
			}
			localNames(value, out);
		}
	}

	return out;
}

/** The tables and `table.column` names of the parse that the schema does not have. */
export function unknownNames({ ast, tableList, columnList }: Parsed, schema: SchemaColumns): string[] {
	const local = localNames(ast);
	const names = new Set<string>();
	const tables: string[] = [];
	// An unqualified column may come from a CTE, an unknown table or another schema: then it is not checked.
	let opaque = false;

	for (const entry of tableList) {
		const [, db = 'null', table = ''] = entry.split('::');
		const key = table.toLowerCase();
		if (!DEFAULT_SCHEMAS.has(db.toLowerCase()) || local.has(key)) opaque = true;
		else if (schema.has(key)) tables.push(key);
		else {
			names.add(table);
			opaque = true;
		}
	}

	for (const entry of columnList) {
		const [, table = 'null', column = ''] = entry.split('::');
		const key = column.toLowerCase();
		if (column === '(.*)') continue;

		if (table !== 'null') {
			if (schema.get(table.toLowerCase())?.has(key) === false) names.add(`${table}.${column}`);
		} else if (!opaque && tables.length > 0 && !local.has(key) && !tables.some((t) => schema.get(t)!.has(key))) {
			names.add(column);
		}
	}

	return [...names];
}

/**
 * Null when the SQL reads well and its names are in the schema, the vendor has no dialect here, or the error is not a
 * parse error. Without a schema (an empty map) names are not checked.
 */
export async function syntaxHint(
	sql: string,
	vendor: string | null,
	schema: SchemaColumns,
): Promise<SyntaxHint | null> {
	const dialect = vendor ? DIALECTS[vendor] : undefined;
	if (!vendor || !dialect || sql.trim() === '') return null;

	const parser = await parserFor(vendor, dialect);
	let parsed: Parsed;

	try {
		parsed = parser.parse(sql, { database: dialect.database });
	} catch (error) {
		const { location, found } = error as { location?: { start?: { line: number; column: number } }; found?: unknown };
		if (!location?.start) return null;
		const { line, column } = location.start;
		return { kind: 'syntax', line, column, found: typeof found === 'string' ? found : null };
	}

	const names = schema.size > 0 ? unknownNames(parsed, schema) : [];
	return names.length > 0 ? { kind: 'names', names } : null;
}
