// Backoffice (spec 042, T023, T037): the values of a call (data-model `Tham số.*`), checked before any SQL runs.
import { describe, expect, test } from 'vitest';
import { isIsoDate, readValues, splitArrays, type CallInput } from './params.js';
import type { EndpointParam } from './types.js';

const p = (over: Partial<EndpointParam>): EndpointParam => ({
	name: 'x',
	in: 'query',
	type: 'string',
	array: false,
	max_items: null,
	required: false,
	default: null,
	min: null,
	max: null,
	max_length: null,
	...over,
});

const input = (over: Partial<CallInput>): CallInput => ({ path: {}, query: {}, body: undefined, ...over });

const reason = (fn: () => unknown) => {
	try {
		fn();
	} catch (error: any) {
		return { code: error.code, message: error.message };
	}

	return null;
};

describe('types (FR-013)', () => {
	test.each([
		['string', 'abc', 'abc'],
		['string', '', ''],
		['integer', '42', 42],
		['integer', '-3', -3],
		['number', '1.5', 1.5],
		['boolean', 'true', true],
		['boolean', 'false', false],
		['uuid', '0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21', '0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21'],
		['date', '2026-12-19', '2026-12-19'],
		['date', '2026-12-19T08:30:00Z', '2026-12-19T08:30:00Z'],
		['date', '2026-12-19 08:30:00.123+07:00', '2026-12-19 08:30:00.123+07:00'],
	] as const)('%s from the query string "%s"', (type, raw, expected) => {
		expect(readValues([p({ type })], input({ query: { x: raw } }))).toEqual({ x: expected });
	});

	test.each([
		['integer', '4.2'],
		['integer', 'abc'],
		['integer', ''],
		['number', 'NaN'],
		['boolean', 'yes'],
		['uuid', 'not-a-uuid'],
		['uuid', '{0b6f3c1e-5a1d-4c6e-9a55-0d2f7c1b8e21}'],
		['date', '2026-02-30'],
		['date', '19/12/2026'],
		['date', '2026-12-19T25:00'],
	] as const)('%s refuses "%s" with a 400 that names the parameter', (type, raw) => {
		expect(reason(() => readValues([p({ type })], input({ query: { x: raw } })))).toEqual({
			code: 'INVALID_QUERY',
			message: expect.stringContaining('"x"'),
		});
	});

	test('a date is bound as the string itself (research R7)', () => {
		expect(isIsoDate('2024-02-29')).toBe(true);
		expect(isIsoDate('2026-02-29')).toBe(false);
		expect(isIsoDate('2026-13-01')).toBe(false);
	});

	test('min, max, max_length', () => {
		const range = p({ type: 'integer', min: 1, max: 10 });
		expect(readValues([range], input({ query: { x: '10' } }))).toEqual({ x: 10 });
		expect(reason(() => readValues([range], input({ query: { x: '0' } })))?.message).toContain('"x"');
		expect(reason(() => readValues([range], input({ query: { x: '11' } })))?.message).toContain('"x"');

		const short = p({ max_length: 3 });
		expect(readValues([short], input({ query: { x: 'abc' } }))).toEqual({ x: 'abc' });
		expect(reason(() => readValues([short], input({ query: { x: 'abcd' } })))?.code).toBe('INVALID_QUERY');
	});

	test('json: an object or an array from the body, bound as one JSON string (FR-013b)', () => {
		const json = p({ in: 'body', type: 'json' });

		expect(readValues([json], input({ body: { x: { a: [1, 2] } } }))).toEqual({ x: '{"a":[1,2]}' });
		expect(readValues([json], input({ body: { x: [1, 'b'] } }))).toEqual({ x: '[1,"b"]' });
		expect(reason(() => readValues([json], input({ body: { x: 'text' } })))).toEqual({
			code: 'INVALID_PAYLOAD',
			message: expect.stringContaining('"x"'),
		});
	});
});

describe('required, default, null (FR-014)', () => {
	test('required and missing: 400; path params are always required', () => {
		expect(reason(() => readValues([p({ required: true })], input({})))).toEqual({
			code: 'INVALID_QUERY',
			message: 'Invalid query. "x" is required.',
		});
		expect(reason(() => readValues([p({ in: 'path' })], input({})))?.code).toBe('INVALID_QUERY');
		expect(reason(() => readValues([p({ in: 'body', required: true })], input({ body: {} })))?.code).toBe(
			'INVALID_PAYLOAD',
		);
	});

	test('missing: the default, else null', () => {
		expect(readValues([p({ default: 'paid' })], input({}))).toEqual({ x: 'paid' });
		expect(readValues([p({})], input({}))).toEqual({ x: null });
	});

	test('path values come decoded from the match', () => {
		expect(readValues([p({ in: 'path', type: 'integer' })], input({ path: { x: '7' } }))).toEqual({ x: 7 });
	});
});

describe('arrays (FR-013a)', () => {
	const ids = p({ name: 'ids', type: 'integer', array: true, max_items: 3 });

	test('a repeated key or name[] comes as an array (qs); one value is an array of one', () => {
		expect(readValues([ids], input({ query: { ids: ['1', '2'] } }))).toEqual({ ids: [1, 2] });
		expect(readValues([ids], input({ query: { ids: '5' } }))).toEqual({ ids: [5] });
	});

	test('a string is not split at commas', () => {
		const tags = p({ name: 'tags', array: true });
		expect(readValues([tags], input({ query: { tags: 'a,b' } }))).toEqual({ tags: ['a,b'] });
	});

	test('empty, too many, one wrong element: 400', () => {
		const body = p({ name: 'ids', in: 'body', type: 'integer', array: true, max_items: 3 });

		expect(reason(() => readValues([body], input({ body: { ids: [] } })))?.code).toBe('INVALID_PAYLOAD');
		expect(reason(() => readValues([ids], input({ query: { ids: ['1', '2', '3', '4'] } })))?.code).toBe(
			'INVALID_QUERY',
		);
		expect(reason(() => readValues([ids], input({ query: { ids: ['1', 'x'] } })))?.message).toContain('ids');
	});

	test('a single parameter given twice in the query: 400', () => {
		expect(reason(() => readValues([p({})], input({ query: { x: ['a', 'b'] } })))?.code).toBe('INVALID_QUERY');
	});

	test('max_items empty means 100', () => {
		const many = p({ name: 'ids', type: 'integer', array: true });
		const hundred = Array.from({ length: 100 }, (_, i) => String(i));

		expect((readValues([many], input({ query: { ids: hundred } }))['ids'] as number[]).length).toBe(100);
		expect(reason(() => readValues([many], input({ query: { ids: [...hundred, '1'] } })))?.code).toBe('INVALID_QUERY');
	});
});

describe('undeclared keys (FR-014, FR-014a, SC-004)', () => {
	test('query: refused, access_token aside', () => {
		expect(reason(() => readValues([p({})], input({ query: { y: '1' } })))).toEqual({
			code: 'INVALID_QUERY',
			message: 'Invalid query. "y" is not allowed.',
		});
		expect(readValues([p({})], input({ query: { access_token: 't', x: 'a' } }))).toEqual({ x: 'a' });
	});

	test('body: refused, access_token too; a body that is not an object is refused when body params exist', () => {
		const total = p({ name: 'total', in: 'body', type: 'number' });

		expect(reason(() => readValues([total], input({ body: { total: 1, access_token: 't' } })))?.message).toBe(
			'Invalid payload. "access_token" is not allowed.',
		);
		expect(reason(() => readValues([total], input({ body: [1] })))?.code).toBe('INVALID_PAYLOAD');
		expect(reason(() => readValues([], input({ body: { total: 1 } })))?.code).toBe('INVALID_PAYLOAD');
	});

	test('current_user and current_role are not parameters: sent by the caller they are undeclared keys (FR-019)', () => {
		expect(reason(() => readValues([p({})], input({ query: { current_user: 'x' } })))?.code).toBe('INVALID_QUERY');
		expect(reason(() => readValues([], input({ body: { current_role: 'x' } })))?.code).toBe('INVALID_PAYLOAD');
	});

	test('SQL in a value is a value, typed or refused', () => {
		expect(readValues([p({})], input({ query: { x: "'; drop table t; --" } }))).toEqual({ x: "'; drop table t; --" });
		expect(reason(() => readValues([p({ type: 'integer' })], input({ query: { x: '1 or 1=1' } })))?.code).toBe(
			'INVALID_QUERY',
		);
	});
});

describe('splitArrays (M-10)', () => {
	test('an array becomes one bind per element; other names and escaped names stay', () => {
		expect(splitArrays("select 1 where id in (:ids) and s = :s and t = '\\:ids'", { ids: [1, 2], s: 'a' })).toEqual({
			sql: "select 1 where id in (:__ids_0, :__ids_1) and s = :s and t = '\\:ids'",
			bindings: { __ids_0: 1, __ids_1: 2, s: 'a' },
		});
	});
});
