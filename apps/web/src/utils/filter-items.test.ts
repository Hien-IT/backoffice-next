// Spec 045 (FR-022, SC-005, SC-011, research R5): the filter of the Flows page. cases.json holds flows and, for each
// filter, the names the Backoffice API answers on Postgres (recorded, not typed); settings-flows-overview.spec.ts sends
// the same filters to the running API. Below them: where the page differs on purpose, the types only a column added by an
// admin has, every operator the filter offers, and the speed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Filter, Type } from '@directus/types';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { filterOperatorsForType } from '../interfaces/_system/system-filter/utils.ts';
import { useUserStore } from '../stores/user.ts';
import { filterItems } from './filter-items.ts';

type Flow = Record<string, unknown> & { name: string };

const { flows, cases } = JSON.parse(
	readFileSync(join(import.meta.dirname, '../../../../tests/fixtures/flow-filter/cases.json'), 'utf8'),
) as { flows: Flow[]; cases: { filter: Filter; expected: string[] }[] };

const TYPES: Record<string, Type> = { id: 'uuid', description: 'text', date_created: 'timestamp' };
const typeOf = (field: string) => TYPES[field] ?? 'string';
const names = (filter: unknown) => filterItems(flows, filter as Filter, typeOf).map(({ name }) => name);
const ALL = flows.map(({ name }) => name);

/** The positions of the values that pass a rule on a field of a type. */
const passing = (type: Type, values: unknown[], rule: unknown, key = 'x') =>
	filterItems(
		values.map((x, index) => ({ x, index })),
		{ [key]: rule } as unknown as Filter,
		() => type,
	).map(({ index }) => index);

const USER = '045f1a00-0000-4000-8000-0000000000aa';

beforeEach(() => {
	setActivePinia(createPinia());
	useUserStore().currentUser = { id: USER, role: null, roles: [] } as never;
	// The answers must not follow the time zone of the browser.
	vi.stubEnv('TZ', 'America/New_York');
	expect(new Date(0).getTimezoneOffset()).not.toBe(0);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.useRealTimers();
});

describe('the answers of the API on Postgres', () => {
	test.each(cases.map(({ filter, expected }) => [JSON.stringify(filter), filter, expected] as const))(
		'%s',
		(_label, filter, expected) => {
			expect(names(filter)).toEqual(expected);
		},
	);

	test('the cases have every operator of the four types of the standard fields', () => {
		const used = new Set(
			cases.flatMap(({ filter }) =>
				Object.entries(filter).flatMap(([key, rule]) =>
					Object.keys(rule).map((operator) => `${typeOf(key)} ${operator}`),
				),
			),
		);
		const offered = (['string', 'text', 'timestamp', 'uuid'] as const).flatMap((type) =>
			filterOperatorsForType(type).map((operator) => `${type} _${operator}`),
		);
		// The API answers 500 to these four on a timestamp (research R5).
		expect(offered.filter((entry) => !used.has(entry)).sort()).toEqual([
			'timestamp _contains',
			'timestamp _empty',
			'timestamp _ncontains',
			'timestamp _nempty',
		]);
	});
});

describe('other than the API on purpose', () => {
	test.each([
		[null],
		[{}],
		[{ _and: [] }],
		[{ _or: [{ _and: [] }] }],
		[{ name: { _contains: null } }],
		[{ name: { _icontains: '' } }],
		[{ name: { _in: [] } }],
		[{ name: { _in: [null] } }],
		[{ date_created: { _between: ['2026-01-01T00:00:00Z'] } }],
		[{ date_created: { _between: [undefined, '2026-01-01T00:00:00Z'] } }],
	])('no complete rule: every flow (%j)', (filter) => {
		expect(names(filter)).toEqual(ALL);
	});

	test('a rule without a value is left out of its group, in OR too', () => {
		expect(names({ _and: [{ name: { _eq: '123' } }, { icon: { _eq: null } }] })).toEqual(['123']);
		expect(names({ _or: [{ name: { _eq: '123' } }, { icon: { _eq: null } }] })).toEqual(['123']);
	});

	test('the typed text "null" and "true" is text', () => {
		expect(names({ name: { _eq: 'null' } })).toEqual(['null']);
		expect(names({ description: { _eq: 'true' } })).toEqual(['null']);
	});

	test('a timestamp: empty is missing, contains reads the text of the value', () => {
		expect(passing('timestamp', [null, '2026-01-01T00:00:00Z'], { _empty: true })).toEqual([0]);
		expect(passing('timestamp', [null, '2026-01-01T00:00:00Z'], { _nempty: true })).toEqual([1]);
		expect(names({ date_created: { _contains: '2024-02' } })).toEqual(['100%_done']);
	});

	test('a pattern that ends with a backslash is text', () => {
		expect(passing('string', ['a\\', 'a'], { _ends_with: '\\' })).toEqual([0]);
	});
});

describe('columns added by an admin', () => {
	test('numbers compare as numbers, also when the API or the input gives text', () => {
		expect(passing('integer', [3, 20, null], { _lt: '10' })).toEqual([0]);
		expect(passing('decimal', ['1.50', '20.00'], { _eq: '1.5' })).toEqual([0]);
		expect(passing('bigInteger', ['9', '10'], { _gt: 9 })).toEqual([1]);
		expect(passing('float', [1.5, 10], { _between: ['1', '2'] })).toEqual([0]);
		expect(passing('integer', [1, 2, null], { _nin: ['1'] })).toEqual([1]);
	});

	test('boolean', () => {
		expect(passing('boolean', [true, false, null], { _eq: true })).toEqual([0]);
		expect(passing('boolean', [true, false, null], { _neq: true })).toEqual([1]);
	});

	test('date, dateTime and time compare as they are stored', () => {
		expect(passing('date', ['2026-12-01', '2026-12-30'], { _gte: '2026-12-15' })).toEqual([1]);
		expect(passing('dateTime', ['2026-12-30T23:30:00', null], { _lt: '2026-12-31T00:00:00' })).toEqual([0]);
		expect(passing('time', ['10:00:00', '23:30:00'], { _between: ['09:00:00', '12:00:00'] })).toEqual([0]);
		expect(passing('time', ['10:00:00', '23:30:00'], { _eq: 23 }, 'hour(x)')).toEqual([1]);
		expect(passing('dateTime', ['2026-12-30T23:30:00'], { _eq: 30 }, 'day(x)')).toEqual([0]);
		expect(passing('date', ['2027-01-03', '2027-01-04'], { _eq: 53 }, 'week(x)')).toEqual([0]);
	});

	test('$NOW, in UTC', () => {
		vi.useFakeTimers({ now: new Date('2026-12-30T01:30:00Z') });
		expect(passing('timestamp', ['2026-12-30T01:00:00Z', '2026-12-30T02:00:00Z'], { _lt: '$NOW' })).toEqual([0]);
		expect(passing('timestamp', ['2026-12-01T00:00:00Z', '2026-12-29T00:00:00Z'], { _gt: '$NOW(-7 days)' })).toEqual([
			1,
		]);
		expect(passing('date', ['2026-12-29', '2026-12-30'], { _eq: '$NOW' })).toEqual([1]);
		expect(passing('dateTime', ['2026-12-30T01:00:00', '2026-12-30T02:00:00'], { _lt: '$NOW' })).toEqual([0]);
		expect(passing('time', ['01:00:00', '02:00:00'], { _lt: '$NOW' })).toEqual([0]);
	});

	test('$CURRENT_USER', () => {
		expect(passing('uuid', [USER, USER.replace('aa', 'bb')], { _eq: '$CURRENT_USER' })).toEqual([0]);
	});
});

describe('every operator of the filter is known', () => {
	const values: [Type, unknown][] = [
		['string', 'a'],
		['text', 'a'],
		['integer', 1],
		['bigInteger', '1'],
		['float', 1.5],
		['decimal', '1.50'],
		['boolean', true],
		['date', '2026-12-30'],
		['dateTime', '2026-12-30T00:00:00'],
		['time', '10:00:00'],
		['timestamp', '2026-12-30T00:00:00Z'],
		['uuid', USER],
	];

	test.each(values)('%s', (type, value) => {
		for (const operator of filterOperatorsForType(type)) {
			const rule = operator.endsWith('between') ? [value, value] : value;
			// The value itself passes the plain operators and not the negated ones.
			const passes = !/^n(?!null|empty)|^null$|^empty$|^[lg]t$/.test(operator);
			expect(passing(type, [value], { [`_${operator}`]: rule }), operator).toEqual(passes ? [0] : []);
		}
	});

	test.each([
		[{ name: { _regex: 'a' } }],
		[{ 'count(options)': { _gt: 0 } }],
		[{ 'json(options, a, text)': { _eq: 'x' } }],
		[{ user_created: { first_name: { _eq: 'x' } } }],
	])('a rule the page can not check throws, it is not left out: %j', (filter) => {
		expect(() => names(filter)).toThrow('can not be checked');
	});
});

test('200 flows and four rules take less than 200 ms (SC-005)', () => {
	const many = Array.from({ length: 200 }, (_, index) => ({ ...flows[index % flows.length]!, name: `Flow ${index}` }));
	const filter = {
		_and: [
			{ name: { _icontains: 'flow' } },
			{ _or: [{ description: { _ncontains: 'x' } }, { 'year(date_created)': { _eq: 2026 } }] },
			{ status: { _eq: 'active' } },
		],
	} as Filter;
	const start = performance.now();
	const found = filterItems(many, filter, typeOf);
	expect(performance.now() - start).toBeLessThan(200);
	expect(found.length).toBeGreaterThan(0);
});
