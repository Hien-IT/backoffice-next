// Backoffice (spec 044, contracts/validation.md §1): the case table shared with apps/web, and the text of a value.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { filterText, type InsensitiveOperator, matchesInsensitive } from './insensitive.js';

interface Case {
	name: string;
	operator: InsensitiveOperator;
	rule: unknown;
	value?: unknown;
	absent?: true;
	passes: boolean;
}

const cases = JSON.parse(
	readFileSync(new URL('../../../../tests/fixtures/insensitive-rules/cases.json', import.meta.url), 'utf8'),
) as Case[];

describe('matchesInsensitive', () => {
	test.each(cases)('$operator: $name', ({ operator, rule, value, passes }) => {
		expect(matchesInsensitive(operator, rule, value)).toBe(passes);
	});

	test('a Date is compared by its ISO text', () => {
		const date = new Date('2026-12-30T01:02:03.000Z');
		expect(matchesInsensitive('_ieq', '2026-12-30t01:02:03.000z', date)).toBe(true);
		expect(matchesInsensitive('_nicontains', '2026-12-30T', date)).toBe(false);
	});
});

test.each([
	['abc', 'abc'],
	['', ''],
	[5, '5'],
	[1.0, '1'],
	[-1.5, '-1.5'],
	[true, 'true'],
	[null, 'null'],
	[new Date('2026-12-30T01:02:03.000Z'), '2026-12-30T01:02:03.000Z'],
	// `$NOW(+999999999 years)`: toISOString() throws on such a date.
	[new Date(NaN), 'Invalid Date'],
])('filterText(%o) is %o', (value, text) => {
	expect(filterText(value)).toBe(text);
});
