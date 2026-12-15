// Spec 041 (FR-009..FR-012, T021): the web table of type pairs is the table the parity test measures.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { TYPE_CHANGE_PAIRS, targetsFor, type TypeChangeVendor } from './pairs.ts';

const fixture = JSON.parse(
	readFileSync(
		join(import.meta.dirname, '../../../../../../../../../tests/fixtures/field-type-change/pairs.json'),
		'utf8',
	),
) as Record<string, unknown>;

const VENDORS: TypeChangeVendor[] = ['postgres', 'mysql', 'sqlite'];
const NUMBERS = ['integer', 'bigInteger', 'float', 'decimal'];
const DATES = ['date', 'time', 'dateTime', 'timestamp'];
const STRINGS = ['string', 'text'];

const pairs = (vendor: TypeChangeVendor) =>
	Object.entries(TYPE_CHANGE_PAIRS[vendor]).flatMap(([from, targets]) => targets!.map((t) => ({ from, ...t })));

test('FR-012: the table equals tests/fixtures/field-type-change/pairs.json', () => {
	const { $comment: _comment, ...vendors } = fixture;
	expect(JSON.parse(JSON.stringify(TYPE_CHANGE_PAIRS))).toEqual(vendors);
});

describe.each(VENDORS)('%s', (vendor) => {
	test('FR-010: none of the excluded pairs', () => {
		for (const { from, to } of pairs(vendor)) {
			const excluded =
				(STRINGS.includes(from) && to === 'uuid') ||
				(from === 'integer' && to === 'boolean') ||
				(from === 'boolean' && ['bigInteger', 'float', 'decimal'].includes(to)) ||
				(NUMBERS.includes(from) && DATES.includes(to)) ||
				(DATES.includes(from) && NUMBERS.includes(to)) ||
				(from === 'time' && ['date', 'dateTime', 'timestamp'].includes(to)) ||
				(['uuid', 'json'].includes(from) && !STRINGS.includes(to)) ||
				(!STRINGS.includes(from) && to === 'json') ||
				['csv', 'hash', 'geometry'].includes(from) ||
				['csv', 'hash', 'geometry'].includes(to);

			expect(excluded, `${from} -> ${to}`).toBe(false);
		}
	});

	test('a group 3 pair names its loss, groups 1 and 2 do not; no pair to the same type', () => {
		for (const { from, to, group, loss } of pairs(vendor)) {
			expect(group === 3 ? loss : undefined, `${from} -> ${to}`).toBe(loss);
			if (group === 3) expect(loss, `${from} -> ${to}`).toBeTruthy();
			expect(to).not.toBe(from);
		}
	});
});

test('FR-011: SQLite has group 1 only', () => {
	expect(pairs('sqlite').every((p) => p.group === 1)).toBe(true);
});

test('float to decimal on postgres and mysql, not on sqlite', () => {
	expect(targetsFor('postgres', 'float').map((t) => t.to)).toContain('decimal');
	expect(targetsFor('mysql', 'float').map((t) => t.to)).toContain('decimal');
	expect(targetsFor('sqlite', 'float').map((t) => t.to)).not.toContain('decimal');
});

test('targetsFor: nothing for an unknown vendor, null, or a type without targets', () => {
	expect(targetsFor(null, 'string')).toEqual([]);
	expect(targetsFor('mssql', 'string')).toEqual([]);
	expect(targetsFor('postgres', 'csv')).toEqual([]);
	expect(targetsFor('sqlite', 'time')).toEqual([]);
});
