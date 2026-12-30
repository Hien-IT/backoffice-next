// Spec 041 (FR-032, FR-034, FR-038; contracts/tests.md "Parity"): changing the type or the length of an existing field
// with PATCH /fields answers the same at both apps on every pair of tests/fixtures/field-type-change/pairs.json, in
// sequence on the shared database with the same names (ddlScenario of 006; the starting model is built through
// Directus): coercible data, a row the database cannot convert (group 2), the data group 3 loses, a request without
// `schema`, alias, defaults, NOT NULL, lengths, unique and index (wave-1 measurements M1-M13, research). Then a change
// at one app read and written at the other (FR-034), and the 030 indexes at Backoffice (branch 1 of research R6, a
// trigram dropped first on a non-string target, D2).
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import knex, { type Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { knexConfig } from '../config.js';
import { type AppName, adminToken, appRequest } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { sameGql } from '../graphql/helpers.js';
import type { Captured, ParityRequest } from '../parity.js';
import { cleanupTables, ddlScenario } from '../schema-management/ddl-scenario.js';

// Every PATCH runs at both apps, each ALTER rebuilds the table on SQLite, and Directus runs emulated on arm64 machines.
vi.setConfig({ testTimeout: 600_000 });

const [vendor] = getDbsToTest();
const PG = vendor === 'postgres' || vendor === 'postgres10';
const MYSQL = vendor === 'mysql';
const SQLITE = vendor === 'sqlite3';
// Groups 2 and 3 of the pairs. Left out: MariaDB and MySQL 5.7, which use the list of MySQL 8 and refuse a few values in
// another way (owner, D3), and the vendors without measured pairs, where the app keeps Type and Length locked (FR-004).
const LOSSY = PG || MYSQL;
const MEASURED = LOSSY || SQLITE;

interface Pair {
	from: string;
	to: string;
	group: 1 | 2 | 3;
	loss?: string;
}

const table = JSON.parse(
	readFileSync(new URL('../../../fixtures/field-type-change/pairs.json', import.meta.url), 'utf8'),
)[SQLITE ? 'sqlite' : MYSQL ? 'mysql' : 'postgres'] as Record<string, Omit<Pair, 'from'>[]>;
const PAIRS: Pair[] = Object.entries(table).flatMap(([from, targets]) => targets.map((t) => ({ from, ...t })));

const P = `parity_ftc_${Math.random().toString(16).slice(2, 8)}`;
const UUID = '8f8d2c7e-9c1a-4c55-9a7e-3a1c2b4d5e6f';
const NUMERIC = ['integer', 'bigInteger', 'float', 'decimal'];

let db: Knex;

beforeAll(() => {
	db = knex(knexConfig[vendor!]);
});

afterAll(async () => {
	await db.destroy();
});

interface FieldSpec {
	name: string;
	type: string;
	values: unknown[];
	schema?: Record<string, unknown>;
	meta?: Record<string, unknown>;
}

const fieldName = (from: string, to: string) => `${from}__${to}`.toLowerCase();

/** `meta.special` the web sets for a type (getSpecialForType of apps/web; SQLite timestamps also need their flag, M7). */
function specialFor(type: string): string[] | null {
	if (type === 'json' || type === 'boolean') return [`cast-${type}`];
	if (type === 'uuid') return ['uuid'];
	return SQLITE && type === 'timestamp' ? ['cast-timestamp'] : null;
}

/** The column definition the Data Model page creates for `type`. */
function definition(f: FieldSpec) {
	const schema = f.type === 'decimal' ? { numeric_precision: 10, numeric_scale: 5, ...f.schema } : (f.schema ?? {});
	return { field: f.name, type: f.type, meta: { special: specialFor(f.type), ...f.meta }, schema };
}

/**
 * The value of row `i` past the values: an explicit null (a missing value would take the column default), none for a
 * NOT NULL field (its default fills it). A `uuid` field gets one on every row: its special generates a random one for
 * a missing value at each run, which the two runs would not share (D-192).
 */
function valueAt(f: FieldSpec, i: number): unknown {
	if (i < f.values.length) return f.values[i];
	if (f.type === 'uuid') return `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
	return f.schema?.['is_nullable'] === false ? undefined : null;
}

/** Builds collection `name` with `fields` and one row per value index plus a row of nulls, through Directus. */
function setupOf(name: string, fields: FieldSpec[]) {
	return async () => {
		await appRequest('directus', 'POST', '/collections', {
			collection: name,
			schema: {},
			meta: {},
			fields: [
				{
					field: 'id',
					type: 'integer',
					meta: { hidden: true },
					schema: { is_primary_key: true, has_auto_increment: true },
				},
				...fields.map(definition),
			],
		});

		const rows = Math.max(...fields.map((f) => f.values.length)) + 1;
		const items = Array.from({ length: rows }, (_, i) =>
			Object.fromEntries(fields.flatMap((f) => (valueAt(f, i) === undefined ? [] : [[f.name, valueAt(f, i)]]))),
		);
		await appRequest('directus', 'POST', `/items/${name}`, items);
	};
}

/**
 * The body the web sends (contracts/web.md, typeChangePayload): `type`, `schema` with the default dropped, and the
 * special of the new type (a `cast-json` left on a string column reads back as json).
 */
function patchBody(to: string, schema: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		type: to,
		schema: {
			default_value: null,
			...(to === 'string' && { max_length: 255 }),
			...((to === 'decimal' || to === 'float') && { numeric_precision: 10, numeric_scale: 5 }),
			...schema,
		},
		meta: { special: specialFor(to) },
	};
}

const patch = (collection: string, field: string, body: Record<string, unknown>): ParityRequest => ({
	method: 'PATCH',
	path: `/fields/${collection}/${field}`,
	body,
});

const reads = (collection: string): ParityRequest[] => [
	{ path: `/fields/${collection}` },
	{ path: `/items/${collection}?sort=id&fields=*&limit=-1` },
];

const byField = (captured: Captured): Record<string, any> =>
	Object.fromEntries(((captured.json as any).data as any[]).map((f) => [f.field, f]));

const rowsOf = (captured: Captured): Record<string, unknown>[] => (captured.json as any).data;

const OK_FROM_STRING: Record<string, string[]> = {
	text: ['abc', '', 'x'.repeat(200)],
	string: ['abc', 'x'.repeat(200)],
	integer: ['42', '-7', '0'],
	bigInteger: ['3000000000', '-1'],
	float: ['1.5', '-2.25'],
	decimal: ['1.5', '-2.25'],
	boolean: ['1', '0'],
	json: ['{"a":1}', '[1,2]'],
	date: ['2024-05-06'],
	time: ['12:34:56'],
	dateTime: ['2024-05-06 12:34:56'],
	timestamp: ['2024-05-06 12:34:56'],
};

/** Values the database converts for the pair (contracts/tests.md: null, 0, negatives, bounds, fractions, dates). */
function okValues(from: string, to: string): unknown[] {
	switch (from) {
		case 'string':
		case 'text':
			return OK_FROM_STRING[to]!;
		case 'integer':
			return to === 'decimal' || to === 'float' ? [42, -7, 0] : [42, -7, 0, 2147483647];
		case 'bigInteger':
			return to === 'string' || to === 'text' ? [3000000000, -1] : [42, -7];
		case 'float':
		case 'decimal':
			return to === 'integer' || to === 'bigInteger' ? [2, -3] : [1.5, -2.25];
		case 'boolean':
			return [true, false];
		case 'date':
			return ['2024-05-06'];
		case 'time':
			return ['12:34:56'];
		case 'dateTime':
			return ['2024-05-06T12:34:56'];
		case 'timestamp':
			return ['2024-05-06T20:34:56.000Z'];
		case 'uuid':
			return [UUID];
		default:
			return [{ a: 1 }, [1, 2]];
	}
}

/** Group 1 (FR-011 "dữ liệu đúng"): the value read back carries what was written, maybe written differently. */
function carries(from: string, to: string, src: unknown, read: unknown): boolean {
	if (src === undefined || src === null) return read === null;
	const text = String(read);
	if (NUMERIC.includes(from)) return Number(read) === Number(src);
	if (from === 'boolean')
		return to === 'integer' ? Number(read) === (src ? 1 : 0) : (src ? ['true', '1'] : ['false', '0']).includes(text);
	if (from === 'json') return isDeepStrictEqual(JSON.parse(text), src);
	if (from === 'date')
		return to === 'timestamp'
			? new Date(text).toISOString() === '2024-05-06T00:00:00.000Z'
			: text.startsWith('2024-05-06');
	if (from === 'time') return text.includes('12:34:56');
	if (from === 'dateTime') return text.includes('2024-05-06') && text.includes('12:34:56');
	if (from === 'timestamp') return text.includes('2024-05-06') && text.includes('20:34:56');
	return read === src;
}

describe.skipIf(!MEASURED)('every pair of the vendor with data the database converts (FR-038, SC-002)', () => {
	it('200 at both apps, the target type and the same data read back; group 1 keeps every value', async () => {
		const C = `${P}_ok`;
		const fields = PAIRS.map((p) => ({
			...p,
			name: fieldName(p.from, p.to),
			type: p.from,
			values: okValues(p.from, p.to),
		}));
		const steps = [...fields.map((f) => patch(C, f.name, patchBody(f.to))), ...reads(C)];

		const { directus } = await ddlScenario(db, steps, { tables: [C], setup: setupOf(C, fields) });
		const r = directus.responses;
		const after = byField(r[fields.length]!);
		const rows = rowsOf(r[fields.length + 1]!);

		fields.forEach((f, i) => {
			expect(r[i]!.status, `${f.name}: ${r[i]!.text}`).toBe(200);
			expect(after[f.name].type, f.name).toBe(f.to);
			if (f.group !== 1) return;
			rows.forEach((row, k) =>
				expect(
					carries(f.from, f.to, valueAt(f, k), row[f.name]),
					`${f.name}[${k}] ${JSON.stringify(row[f.name])}`,
				).toBe(true),
			);
		});
	});
});

// A string that is not a number, a date or JSON; a number beyond integer or decimal(10,5) (at most 99999.99999).
function badValue(from: string): unknown {
	if (from === 'string' || from === 'text') return 'abc';
	return from === 'integer' ? 2147483647 : 3000000000;
}

describe.skipIf(!LOSSY)('a row the database cannot convert: refused, type and data kept (FR-029, SC-004)', () => {
	it('group 2, and string or text sources of group 3: not 2xx at both apps, nothing changed', async () => {
		const C = `${P}_refused`;
		const refused = PAIRS.filter(
			(p) => p.group === 2 || (['string', 'text'].includes(p.from) && p.to !== 'string' && p.to !== 'text'),
		);
		const fields = refused.map((p) => ({
			...p,
			name: fieldName(p.from, p.to),
			type: p.from,
			values: [okValues(p.from, p.to)[0], badValue(p.from)],
		}));
		const steps = [
			{ path: `/items/${C}?sort=id&fields=*&limit=-1` },
			...fields.map((f) => patch(C, f.name, patchBody(f.to))),
			...reads(C),
		];

		const { directus } = await ddlScenario(db, steps, { tables: [C], setup: setupOf(C, fields) });
		const r = directus.responses;
		const after = byField(r[fields.length + 1]!);

		fields.forEach((f, i) => {
			expect(r[i + 1]!.status, `${f.name}: ${r[i + 1]!.text}`).toBeGreaterThanOrEqual(400);
			expect(after[f.name].type, f.name).toBe(f.from);
		});
		expect(rowsOf(r[fields.length + 2]!)).toEqual(rowsOf(r[0]!));
	});
});

const TS = '2024-05-06T20:34:56.000Z';
const OFFSET = '2024-05-06T12:34:56+07:00';

/** Group 3 (FR-009, FR-020): a value the pair changes, and what the database leaves (session in UTC, as in parity). */
function lossCase(p: Pair): { value: unknown; expected: (read: unknown) => boolean } {
	const text = (read: unknown) => String(read);
	const near = (src: number, tolerance: number) => (read: unknown) =>
		Math.abs(Number(read) - src) <= Math.abs(src) * tolerance;
	const instant = (iso: string) => (read: unknown) => new Date(text(read)).toISOString() === iso;
	const fromString = p.from === 'string' || p.from === 'text';

	switch (p.loss) {
		case 'round':
			return { value: 1.5, expected: (read) => Number(read) === 2 };
		case 'round_scale':
			return { value: fromString ? '1.123456789' : 1.123456789, expected: (read) => Number(read) === 1.12346 };
		case 'precision': {
			const src = { integer: 2147483647, bigInteger: 3000000001, decimal: 12345.67891 }[p.from] ?? 1.123456789;
			// MySQL float(10,5) keeps 5 decimals of a string (1.12346), Postgres real about 7 digits (M12).
			return { value: fromString ? String(src) : src, expected: near(src, 1e-5) };
		}
		case 'truncate':
			return p.from === 'json'
				? { value: { long: 'q'.repeat(300) }, expected: (read) => text(read).length === 255 }
				: { value: 'x'.repeat(300), expected: (read) => read === 'x'.repeat(255) };
		case 'time_part':
			return {
				value: fromString ? '2024-05-06 12:34:56' : '2024-05-06T12:34:56',
				expected: (read) => read === '2024-05-06',
			};
		case 'time_part_timezone':
			return { value: TS, expected: (read) => read === '2024-05-06' };
		case 'date_part':
			return {
				value: fromString ? '2024-05-06 12:34:56' : '2024-05-06T12:34:56',
				expected: (read) => read === '12:34:56',
			};
		case 'date_part_timezone':
			return { value: TS, expected: (read) => read === '20:34:56' };
		default: // timezone
			if (p.from === 'dateTime') return { value: '2024-05-06T12:34:56', expected: instant('2024-05-06T12:34:56.000Z') };
			if (p.from === 'timestamp') return { value: TS, expected: (read) => read === '2024-05-06T20:34:56' };
			if (p.from === 'date') return { value: '2024-05-06', expected: instant('2024-05-06T00:00:00.000Z') };
			if (p.to === 'timestamp') return { value: OFFSET, expected: instant('2024-05-06T05:34:56.000Z') };
			// Postgres drops the offset, MySQL converts to the session time zone (M12).
			return { value: OFFSET, expected: (read) => read === (MYSQL ? '2024-05-06T05:34:56' : '2024-05-06T12:34:56') };
	}
}

/** MySQL refuses what Postgres cuts or rounds away: strings longer than the length, numbers beyond float(10,5). */
const mysqlRefuses = (p: Pair) =>
	(p.to === 'string' && (p.from === 'text' || p.from === 'json')) ||
	(p.to === 'float' && (p.from === 'integer' || p.from === 'bigInteger'));

describe.skipIf(!LOSSY)('group 3: the data each loss changes without an error (FR-009, FR-020, M11, M12, D1)', () => {
	it('Postgres changes the value as its loss says; MySQL refuses long strings and large floats; same at both apps', async () => {
		const C = `${P}_loss`;
		const fields = PAIRS.filter((p) => p.group === 3).map((p) => ({
			...p,
			...lossCase(p),
			name: fieldName(p.from, p.to),
			type: p.from,
		}));
		const steps = [...fields.map((f) => patch(C, f.name, patchBody(f.to))), ...reads(C)];

		const { directus } = await ddlScenario(db, steps, {
			tables: [C],
			setup: setupOf(
				C,
				fields.map((f) => ({ ...f, values: [f.value] })),
			),
		});
		const r = directus.responses;
		const after = byField(r[fields.length]!);
		const [row] = rowsOf(r[fields.length + 1]!);

		fields.forEach((f, i) => {
			if (MYSQL && mysqlRefuses(f)) {
				expect(r[i]!.status, `${f.name}: ${r[i]!.text}`).toBe(400);
				expect(after[f.name].type, f.name).toBe(f.from);
				return;
			}

			expect(r[i]!.status, `${f.name}: ${r[i]!.text}`).toBe(200);
			expect(after[f.name].type, f.name).toBe(f.to);
			expect(f.expected(row![f.name]), `${f.name} (${f.loss}): ${JSON.stringify(row![f.name])}`).toBe(true);
		});
	});

	it('strings beyond float(10,5) or a time with an offset: Postgres changes them, MySQL refuses; same at both apps (M12)', async () => {
		const C = `${P}_m12`;
		const fields = [
			{ name: 'string_float', type: 'string', to: 'float', values: ['123456789.123'], postgres: 123456790 },
			{ name: 'text_float', type: 'text', to: 'float', values: ['123456789.123'], postgres: 123456790 },
			{ name: 'string_time', type: 'string', to: 'time', values: ['12:34:56+07:00'], postgres: '12:34:56' },
		];
		const steps = [...fields.map((f) => patch(C, f.name, patchBody(f.to))), ...reads(C)];

		const { directus } = await ddlScenario(db, steps, { tables: [C], setup: setupOf(C, fields) });
		const r = directus.responses;
		const after = byField(r[fields.length]!);
		const [row] = rowsOf(r[fields.length + 1]!);

		fields.forEach((f, i) => {
			const label = `${f.name}: ${r[i]!.status} ${r[i]!.text}`;
			expect(r[i]!.status, label).toBe(MYSQL ? (f.to === 'time' ? 500 : 400) : 200);
			expect(after[f.name].type, label).toBe(MYSQL ? f.type : f.to);
			expect(row![f.name], label).toBe(MYSQL ? f.values[0] : f.postgres);
		});
	});
});

describe.skipIf(!MEASURED)('requests around the type change (M1, M3, M4, M5, M11; contracts/tests.md)', () => {
	it('no schema, alias, the request of the web, defaults, NOT NULL, lengths, unique and index: same at both apps', async () => {
		const C = `${P}_misc`;
		// SQLite has no group 2 or 3: its cases use a pair of its list.
		const [uiFrom, uiTo, uiValue] = SQLITE ? ['integer', 'bigInteger', 42] : ['string', 'integer', '42'];
		const blocked = PG ? 'json' : 'text'; // M1: the target a unique index cannot exist on (SQLite: none)

		const fields: (FieldSpec & { body?: Record<string, unknown>; first?: Record<string, unknown> })[] = [
			{ name: 'no_schema', type: 'integer', values: [42], body: { type: 'bigInteger' } },
			{ name: 'to_alias', type: 'string', values: ['x'], body: { type: 'alias', schema: {} } },
			{
				name: 'ui',
				type: uiFrom,
				values: [uiValue],
				schema: { default_value: uiFrom === 'string' ? 'abc' : 5 },
				meta: { interface: 'input', display: 'raw', note: 'kept' },
				body: {
					...patchBody(uiTo),
					meta: { interface: null, options: null, display: null, display_options: null, special: specialFor(uiTo) },
				},
			},
			{
				name: 'nn_g1',
				type: 'integer',
				values: [1, 2],
				schema: { is_nullable: false, default_value: 0 },
				body: patchBody('bigInteger'),
			},
			{
				name: 'nn_len',
				type: 'string',
				values: ['a', 'b'],
				schema: { is_nullable: false, default_value: '' },
				body: patchBody('string', { max_length: 100 }),
			},
			{ name: 'len_up', type: 'string', values: ['abc'], body: patchBody('string', { max_length: 1000 }) },
			{ name: 'len_down', type: 'string', values: ['x'.repeat(200)], body: patchBody('string', { max_length: 100 }) },
			{ name: 'm11_json', type: 'json', values: [{ long: 'q'.repeat(300) }], body: patchBody('string') },
			{ name: 'm11_int', type: 'integer', values: [12345], body: patchBody('string', { max_length: 3 }) },
			{ name: 'uq', type: 'integer', values: [1, 2], schema: { is_unique: true }, body: patchBody('bigInteger') },
			{ name: 'ix', type: 'integer', values: [1, 2], schema: { is_indexed: true }, body: patchBody('string') },
			...(SQLITE
				? []
				: [
						{
							name: 'def_missing',
							type: 'string',
							values: ['42'],
							schema: { default_value: 'abc' },
							body: { type: 'integer', schema: {} },
						},
						{
							name: 'nn_g2',
							type: 'string',
							values: ['1', '2'],
							schema: { is_nullable: false, default_value: '0' },
							body: patchBody('integer'),
						},
						{
							name: 'nn_g3',
							type: 'decimal',
							values: [1.5, 2],
							schema: { is_nullable: false, default_value: 0 },
							body: patchBody('integer'),
						},
						{
							name: 'uq_blocked',
							type: 'string',
							values: ['{"a":1}', '[1]'],
							schema: { is_unique: true },
							body: patchBody(blocked),
						},
						{
							name: 'uq_dropped',
							type: 'string',
							values: ['{"a":1}', '[1]'],
							schema: { is_unique: true },
							first: { schema: { is_unique: false } },
							body: patchBody(blocked),
						},
					]),
		];

		const setupFields: FieldSpec[] = [
			{
				name: 'divider',
				type: 'alias',
				values: [],
				meta: { special: ['alias', 'no-data'], interface: 'presentation-divider' },
			},
		];
		const setup = async () => {
			await setupOf(C, fields)();
			const { name: field, type, meta } = setupFields.at(-1)!;
			await appRequest('directus', 'POST', `/fields/${C}`, { field, type, meta });
		};

		const steps: ParityRequest[] = [
			...fields.flatMap((f) => [...(f.first ? [patch(C, f.name, f.first)] : []), patch(C, f.name, f.body!)]),
			patch(C, 'divider', { type: 'string', schema: {} }),
			...reads(C),
		];

		const { directus } = await ddlScenario(db, steps, { tables: [C], setup });
		const r = directus.responses;
		const status = (name: string) => {
			const i = steps.findLastIndex((s) => s.path === `/fields/${C}/${name}`);
			return `${r[i]!.status} ${r[i]!.text}`;
		};
		const after = byField(r[steps.length - 2]!);
		const [row] = rowsOf(r[steps.length - 1]!);

		// Without `schema` the API changes no column (R3): 200, the type stays.
		expect(status('no_schema')).toMatch(/^200 /);
		expect(after['no_schema'].type).toBe('integer');
		// Alias in either direction: refused (US5.4). An alias field given a type fails inside both apps (500, its
		// missing schema); the web never sends it, the Type of an alias field stays locked (FR-001).
		expect(status('to_alias')).toMatch(/^400 /);
		expect(status('divider')).toMatch(/^500 /);
		// The request of the web: no interface, display or default left; the note stays (FR-016, FR-017).
		expect(status('ui')).toMatch(/^200 /);
		expect(after['ui']).toMatchObject({
			type: uiTo,
			meta: { interface: null, display: null, note: 'kept' },
			schema: { default_value: null },
		});
		// NOT NULL stays (M4).
		for (const name of ['nn_g1', 'nn_len', ...(SQLITE ? [] : ['nn_g2', 'nn_g3'])]) {
			expect(status(name), name).toMatch(/^200 /);
			expect(after[name].schema.is_nullable, name).toBe(false);
		}
		expect(after['nn_len'].schema.max_length).toBe(100);
		// Lengths (M5): the new length reads back; a shorter one cuts (Postgres), is refused (MySQL) or keeps (SQLite).
		expect(status('len_up')).toMatch(/^200 /);
		expect(after['len_up'].schema.max_length).toBe(1000);
		const shorter = { len_down: 'x'.repeat(200), m11_int: '12345' } as Record<string, string>;
		const cut = { len_down: 'x'.repeat(100), m11_int: '123' } as Record<string, string>;

		for (const name of ['len_down', 'm11_int', 'm11_json']) {
			if (MYSQL) {
				expect(status(name), name).toMatch(/^400 /);
				continue;
			}

			expect(status(name), name).toMatch(/^200 /);
			if (name === 'm11_json')
				expect(String(row!['m11_json']).length).toBe(PG ? 255 : JSON.stringify({ long: 'q'.repeat(300) }).length);
			else expect(row![name]).toBe(PG ? cut[name] : shorter[name]);
		}

		// Unique and index stay through the ALTER (M1, branch 1 of R6).
		expect(status('uq')).toMatch(/^200 /);
		expect(after['uq'].schema.is_unique).toBe(true);
		expect(status('ix')).toMatch(/^200 /);
		expect(after['ix'].schema.is_indexed).toBe(true);
		if (SQLITE) return;

		// A default the new type cannot hold is applied again when the request leaves it out (M3, R4).
		expect(status('def_missing')).not.toMatch(/^2/);
		expect(after['def_missing']).toMatchObject({ type: 'string', schema: { default_value: 'abc' } });
		// A unique index the target cannot hold refuses the ALTER; dropped first by its own PATCH, it goes (M1, FR-026).
		expect(status('uq_blocked')).not.toMatch(/^2/);
		expect(after['uq_blocked']).toMatchObject({ type: 'string', schema: { is_unique: true } });
		expect(status('uq_dropped')).toMatch(/^200 /);
		expect(after['uq_dropped']).toMatchObject({ type: blocked, schema: { is_unique: false } });
	});
});

describe.skipIf(!MEASURED)('a change at one app is read and written at the other (FR-034, SC-007)', () => {
	// A pair of every list; Postgres and MySQL take string to integer, as the GraphQL case of contracts/tests.md.
	const [from, to, values, written] = SQLITE
		? ['integer', 'string', [42, 7], '9']
		: ['string', 'integer', ['42', '7'], 9];

	describe.each([
		['backoffice', 'directus'],
		['directus', 'backoffice'],
	] as [AppName, AppName][])('changed at %s, used at %s', (changer, user) => {
		const C = `${P}_by_${changer}`;

		beforeAll(async () => {
			await setupOf(C, [{ name: 'f', type: from, values }])();
		});

		afterAll(async () => {
			await cleanupTables('directus', [C]);
		});

		it('the other app reads the new type and the converted values at once, and writes a value of the new type', async () => {
			// Both apps have read the old field: their schema caches hold it.
			expect((await appRequest(user, 'GET', `/fields/${C}/f`)).data.type).toBe(from);
			expect((await appRequest(changer, 'GET', `/fields/${C}/f`)).data.type).toBe(from);

			await appRequest(changer, 'PATCH', `/fields/${C}/f`, patchBody(to));

			expect((await appRequest(user, 'GET', `/fields/${C}/f`)).data.type).toBe(to);
			const read = await appRequest(user, 'GET', `/items/${C}?sort=id&fields=id,f`);
			expect(read.data.slice(0, 2).map((item: any) => String(item.f))).toEqual(values.map(String));
			await appRequest(user, 'POST', `/items/${C}`, { f: written });

			const atUser = await appRequest(user, 'GET', `/items/${C}?sort=id&fields=id,f`);
			expect(await appRequest(changer, 'GET', `/items/${C}?sort=id&fields=id,f`)).toEqual(atUser);
			expect(String(atUser.data.at(-1).f)).toBe(String(written));
		});

		it.skipIf(SQLITE || changer !== 'backoffice')('GraphQL answers the new type the same at both apps', async () => {
			const result = await sameGql('items', `{ ${C}(sort: ["id"]) { id f } }`, { token: await adminToken('directus') });
			expect((result.directus.json as any).data[C].map((item: any) => item.f)).toEqual([42, 7, null, 9]);
		});
	});
});

describe.skipIf(!MEASURED)('030 indexes through the requests of the web (Backoffice only; M1, research R6, D2)', () => {
	const C = `${P}_idx`;
	const BASE = `/backoffice/collections/${C}/indexes`;
	const bo = (method: string, path: string, body?: unknown) => appRequest('backoffice', method, path, body);

	const settled = async (name: string, base = BASE) => {
		for (let started = Date.now(); Date.now() - started < 120_000; await new Promise((r) => setTimeout(r, 500))) {
			const row = (await bo('GET', base)).data.find((r: any) => r.name === name);
			if (row && row.status !== 'creating') return row;
		}

		throw new Error(`${name} still creating`);
	};

	beforeAll(async () => {
		await setupOf(C, [
			{ name: 'a', type: 'integer', values: [1, 2] },
			{ name: 'b', type: 'string', values: ['x', 'y'] },
			{ name: 'name', type: 'string', values: ['1', '2'] },
		])();
	});

	afterAll(async () => {
		await cleanupTables('backoffice', [C]);
	});

	it('a composite index stays ready with its name after a type change (branch 1)', async () => {
		const { name } = (await bo('POST', BASE, { fields: ['a', 'b'] })).data;
		expect(await settled(name)).toMatchObject({ status: 'ready', missing: false });

		await bo('PATCH', `/fields/${C}/a`, patchBody('bigInteger'));

		const rows = (await bo('GET', BASE)).data;
		expect(rows.find((r: any) => r.name === name)).toMatchObject({
			fields: ['a', 'b'],
			status: 'ready',
			missing: false,
		});
	});

	it.skipIf(!PG)(
		'a trigram is deleted before a change to a non-string type, the others stay (FR-026, D2)',
		async () => {
			const { name } = (await bo('POST', BASE, { fields: ['name'], type: 'trigram' })).data;
			expect(await settled(name)).toMatchObject({ status: 'ready' });

			await bo('DELETE', `${BASE}/${name}`);
			await bo('PATCH', `/fields/${C}/name`, patchBody('integer'));

			const rows = (await bo('GET', BASE)).data;
			expect(rows.map((r: any) => r.type)).toEqual(['btree']);
			expect(rows[0]).toMatchObject({ status: 'ready', missing: false });
			expect((await bo('GET', `/items/${C}?sort=id&fields=name`)).data).toEqual([
				{ name: 1 },
				{ name: 2 },
				{ name: null },
			]);
		},
	);

	// T066: the own index of the field next to a composite one. MySQL reads `is_indexed` from a plain index that starts
	// with the column only, so the web names and drops the own index too; without that the database refuses the change.
	it.skipIf(!MYSQL)('MySQL: the own index goes before a change to text, next to a composite one (FR-024)', async () => {
		const M = `${P}_own`;
		const base = `/backoffice/collections/${M}/indexes`;
		const flag = async (field: string) => {
			// The routes of 030 do not clear the schema cache; any PATCH /fields does.
			await bo('PATCH', `/fields/${M}/id`, { meta: { note: field } });
			return (await bo('GET', `/fields/${M}/${field}`)).data.schema.is_indexed;
		};

		try {
			await setupOf(M, [
				{ name: 'own', type: 'string', values: ['x', 'y'], schema: { is_indexed: true } },
				{ name: 'lead', type: 'string', values: ['x', 'y'] },
				{ name: 'uq_lead', type: 'string', values: ['x', 'y'] },
			])();

			const names: string[] = [];

			for (const body of [{ fields: ['lead', 'own'] }, { fields: ['uq_lead', 'own'], unique: true }]) {
				const { name } = (await bo('POST', base, body)).data;
				expect(await settled(name, base)).toMatchObject({ status: 'ready' });
				names.push(name);
			}

			expect([await flag('own'), await flag('lead'), await flag('uq_lead')]).toEqual([true, true, false]);

			// The requests of the web: the 030 indexes, the own one, the type.
			for (const name of names) await bo('DELETE', `${base}/${name}`);
			await expect(bo('PATCH', `/fields/${M}/own`, patchBody('text'))).rejects.toThrow(/ 500 /);
			await bo('PATCH', `/fields/${M}/own`, { schema: { is_indexed: false } });
			await bo('PATCH', `/fields/${M}/own`, patchBody('text'));

			expect((await bo('GET', `/fields/${M}/own`)).data).toMatchObject({ type: 'text', schema: { is_indexed: false } });
			expect((await bo('GET', `/items/${M}?sort=id&fields=own`)).data.map((item: any) => item.own)).toEqual([
				'x',
				'y',
				null,
			]);
		} finally {
			await cleanupTables('backoffice', [M]);
		}
	});
});
