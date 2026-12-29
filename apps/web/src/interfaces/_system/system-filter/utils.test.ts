// Ported from DR: app/src/utils/extract-field-from-function.test.ts
// Backoffice: DR has no test for system-filter/utils.ts; the cases below follow the code of that file.
import type { Type } from '@directus/types';
import { getFilterOperatorsForType } from '@directus/utils';
import { describe, expect, test } from 'vitest';
import {
	extractFieldFromFunction,
	fieldHasFunction,
	fieldToFilter,
	filterOperatorsForType,
	getComparator,
	getField,
	getNodeName,
	splitFieldPath,
} from './utils.ts';

describe('getNodeName', () => {
	test('first key of the node, empty for no node', () => {
		expect(getNodeName({ _and: [] })).toBe('_and');
		expect(getNodeName({ title: { _eq: 'a' } })).toBe('title');
		expect(getNodeName(null as never)).toBe('');
	});
});

describe('getField', () => {
	test('dotted path down to the operator', () => {
		expect(getField({ title: { _contains: 'a' } })).toBe('title');
		expect(getField({ author: { first_name: { _contains: 'a' } } })).toBe('author.first_name');
		expect(getField({ 'year(date_published)': { _eq: '2024' } })).toBe('year(date_published)');
	});

	test('empty for a logical node or a non-object value', () => {
		expect(getField({ _or: [] })).toBe('');
		expect(getField({ title: 'a' })).toBe('');
	});
});

describe('getComparator', () => {
	test('operator of the leaf', () => {
		expect(getComparator({ title: { _contains: 'a' } })).toBe('_contains');
		expect(getComparator({ author: { first_name: { _null: true } } })).toBe('_null');
	});
});

describe('fieldHasFunction', () => {
	test('true when the key has parentheses', () => {
		expect(fieldHasFunction('year(date_published)')).toBe(true);
		expect(fieldHasFunction('author.first_name')).toBe(false);
	});
});

describe('fieldToFilter', () => {
	test('nests the path and puts the operator with its value at the end', () => {
		expect(fieldToFilter('title', '_eq', 'a')).toEqual({ title: { _eq: 'a' } });
		expect(fieldToFilter('author.role.name', '_in', ['a'])).toEqual({ author: { role: { name: { _in: ['a'] } } } });
		expect(fieldToFilter('sort', '_between', null)).toEqual({ sort: { _between: null } });
	});
});

describe('extractFieldFromFunction', () => {
	test('Returns original field if no function is given', () => {
		expect(extractFieldFromFunction('title')).toEqual({ fn: null, field: 'title' });
	});

	test('Returns function extracted', () => {
		expect(extractFieldFromFunction('year(date_created)')).toEqual({ fn: 'year', field: 'date_created' });
	});
});

// Backoffice (spec 023): json path keys keep their own dots and brackets.
describe('json path keys', () => {
	test('splitFieldPath splits at dots outside parentheses only', () => {
		expect(splitFieldPath('author.json(meta, items[0].sku, text)')).toEqual([
			'author',
			'json(meta, items[0].sku, text)',
		]);
		expect(splitFieldPath('a.count(b)')).toEqual(['a', 'count(b)']);
		expect(splitFieldPath('author.first_name')).toEqual(['author', 'first_name']);
		expect(splitFieldPath('title')).toEqual(['title']);
	});

	test('fieldToFilter and getComparator with a dotted json path', () => {
		const filter = fieldToFilter('author.json(meta, a.b[0], number)', '_gt', 5);
		expect(filter).toEqual({ author: { 'json(meta, a.b[0], number)': { _gt: 5 } } });
		expect(getField(filter)).toBe('author.json(meta, a.b[0], number)');
		expect(getComparator(filter)).toBe('_gt');
	});
});

// Backoffice (spec 044, D-250.4, contracts/web.md §5.3): each new operator right after the one it is closest to.
describe('filterOperatorsForType', () => {
	test.each(['string', 'text', 'csv', 'binary'] as Type[])('%s: the DR list with ieq, nieq and nicontains', (type) => {
		const operators = filterOperatorsForType(type);

		expect(operators).toHaveLength(22);
		expect(operators.slice(0, 5)).toEqual(['contains', 'ncontains', 'icontains', 'nicontains', 'starts_with']);
		expect(operators.slice(12, 17)).toEqual(['eq', 'neq', 'ieq', 'nieq', 'empty']);
		expect(operators.filter((name) => !['ieq', 'nieq', 'nicontains'].includes(name))).toEqual(
			getFilterOperatorsForType(type),
		);
		expect(filterOperatorsForType(type, { includeValidation: true })).toEqual([...operators, 'regex']);
	});

	test.each(['string', 'text'] as Type[])('%s with excludeInsensitive: the DR list', (type) => {
		for (const includeValidation of [false, true]) {
			expect(filterOperatorsForType(type, { includeValidation, excludeInsensitive: true })).toEqual(
				getFilterOperatorsForType(type, { includeValidation }),
			);
		}
	});

	test.each(['integer', 'dateTime', 'boolean', 'uuid', 'json', 'hash', 'geometry', 'unknown'] as Type[])(
		'%s: the DR list',
		(type) => {
			expect(filterOperatorsForType(type)).toEqual(getFilterOperatorsForType(type));
		},
	);
});
