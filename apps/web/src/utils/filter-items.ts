// Backoffice (spec 045, D-251, research R5): a filter applied on the page to items already loaded, with the answer the API
// gives on Postgres (compared on tests/fixtures/flow-filter/cases.json). DR 12 (PR 28206) uses validatePayload here, which
// has other rules for null. On purpose other than the API: a rule without a value yet is left out, the typed text `null`
// is text, and a rule the API answers with an error (empty on a timestamp) has its plain meaning.
import type { Filter, Item } from '@directus/types';
import { getISOWeek } from 'date-fns';
import { parseFilter } from '../components/form/utils/parse-filter.ts';

type TypeOf = (field: string) => string | undefined;
type Test = (value: any, rule: any) => boolean;

const NUMERIC = ['integer', 'bigInteger', 'float', 'decimal'];

/** `LIKE` of the database: `%` any text, `_` one character, `\` makes the next character plain. */
function like(value: string, pattern: string): boolean {
	const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

	const source = pattern.replace(/\\(.)|%|_|[^\\%_]+|\\$/gs, (match, escaped?: string) => {
		if (escaped !== undefined) return plain(escaped);
		if (match === '%') return '.*';
		return match === '_' ? '.' : plain(match);
	});

	return new RegExp(`^${source}$`, 'su').test(value);
}

const text =
	(before: string, after: string, insensitive = false): Test =>
	(value, rule) =>
		insensitive
			? like(value.toLowerCase(), `${before}${rule.toLowerCase()}${after}`)
			: like(value, `${before}${rule}${after}`);

const TESTS: Record<string, Test> = {
	_eq: (value, rule) => value === rule,
	_ieq: (value, rule) => value.toLowerCase() === rule.toLowerCase(),
	_contains: text('%', '%'),
	_icontains: text('%', '%', true),
	_starts_with: text('', '%'),
	_istarts_with: text('', '%', true),
	_ends_with: text('%', ''),
	_iends_with: text('%', '', true),
	_in: (value, rule) => rule.includes(value),
	_between: (value, [from, to]) => value >= from && value <= to,
	_lt: (value, rule) => value < rule,
	_lte: (value, rule) => value <= rule,
	_gt: (value, rule) => value > rule,
	_gte: (value, rule) => value >= rule,
};

const NEGATED: Record<string, string> = {
	_neq: '_eq',
	_nieq: '_ieq',
	_ncontains: '_contains',
	_nicontains: '_icontains',
	_nstarts_with: '_starts_with',
	_nistarts_with: '_istarts_with',
	_nends_with: '_ends_with',
	_niends_with: '_iends_with',
	_nin: '_in',
	_nbetween: '_between',
};

// The API counts them in UTC; the functions of @directus/utils use the time zone of the browser for some.
const DATE_PARTS: Record<string, (date: Date) => number> = {
	year: (date) => date.getUTCFullYear(),
	month: (date) => date.getUTCMonth() + 1,
	week: (date) => getISOWeek(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())),
	day: (date) => date.getUTCDate(),
	weekday: (date) => date.getUTCDay(),
	hour: (date) => date.getUTCHours(),
	minute: (date) => date.getUTCMinutes(),
	second: (date) => date.getUTCSeconds(),
};

function toDate(value: string, type: string | undefined): Date {
	if (type === 'time') return new Date(`1970-01-01T${value}Z`);
	return new Date(type === 'dateTime' ? `${value}Z` : value);
}

/** The value in the form its type is compared in. */
function cast(value: unknown, type: string | undefined, operator: string): string | number {
	// shortcut: a bigInteger over 2^53 is rounded, BigInt when a flow column needs one.
	if (NUMERIC.includes(type!)) return Number(value);
	if (type === 'timestamp' && !operator.endsWith('contains')) return new Date(value as string).getTime();

	// `$NOW` in a date, dateTime or time field: the text the API stores, in UTC.
	if (value instanceof Date) {
		const iso = value.toISOString();
		if (type === 'time') return iso.slice(11, 19);
		return type === 'date' ? iso.slice(0, 10) : iso.slice(0, 19);
	}

	return type === 'uuid' ? String(value).toLowerCase() : String(value);
}

const missing = (value: unknown) => value === null || value === undefined || value === '';

/** true or false; null for a rule that has no value yet. */
function matchesRule(item: Item, key: string, operator: string, rule: unknown, typeOf: TypeOf): boolean | null {
	const [, part, inner] = /^(\w+)\((.+)\)$/.exec(key) ?? [];
	const field = inner ?? key;
	const base = NEGATED[operator] ?? operator;

	if ((part && !DATE_PARTS[part]) || !(base in TESTS || /^_n?(null|empty)$/.test(operator))) {
		throw new Error(`The filter on "${key}" with "${operator}" can not be checked on the page.`);
	}

	let value = item[field];
	if (part && !missing(value)) value = DATE_PARTS[part]!(toDate(value, typeOf(field)));

	if (operator === '_null') return value === null || value === undefined;
	if (operator === '_nnull') return value !== null && value !== undefined;
	if (operator === '_empty') return missing(value);
	if (operator === '_nempty') return !missing(value);

	let list: unknown[] | undefined;
	if (base === '_in') list = [rule].flat().filter((entry) => !missing(entry));
	if (base === '_between') list = [rule].flat();
	const incomplete =
		base === '_between' ? list!.length < 2 || list!.some(missing) : list ? list.length === 0 : missing(rule);
	if (incomplete) return null;

	// As in SQL, a comparison with a missing value matches neither the rule nor its opposite.
	if (value === null || value === undefined) return false;

	const type = part ? 'integer' : typeOf(field);
	const compared = list ? list.map((entry) => cast(entry, type, operator)) : cast(rule, type, operator);
	const passes = TESTS[base]!(cast(value, type, operator), compared);
	return operator in NEGATED ? !passes : passes;
}

function matches(item: Item, filter: Filter, typeOf: TypeOf): boolean | null {
	const results = Object.entries(filter).flatMap(([key, value]) => {
		if (key === '_and' || key === '_or') {
			const group = (value as Filter[]).map((entry) => matches(item, entry, typeOf)).filter((entry) => entry !== null);
			if (group.length === 0) return [];
			return key === '_and' ? group.every(Boolean) : group.some(Boolean);
		}

		return Object.entries(value as Record<string, unknown>)
			.map(([operator, rule]) => matchesRule(item, key, operator, rule, typeOf))
			.filter((entry) => entry !== null);
	});

	return results.length === 0 ? null : results.every(Boolean);
}

export function filterItems<T extends Item>(items: T[], filter: Filter | null, typeOf: TypeOf): T[] {
	if (!filter) return items;
	const parsed = parseFilter(filter, true);
	return items.filter((item) => matches(item, parsed, typeOf) !== false);
}
