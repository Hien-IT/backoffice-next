// Spec 044 (T054): the browser check of a rule runs the case table of the API, so both agree on the three
// case-insensitive operators; everything else is answered by @directus/utils as before.
import { validatePayload as directusValidatePayload } from '@directus/utils';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { validatePayload } from './validate-payload.ts';

const cases = JSON.parse(
	readFileSync(join(import.meta.dirname, '../../../../tests/fixtures/insensitive-rules/cases.json'), 'utf8'),
) as { name: string; operator: string; rule: unknown; value?: unknown; absent?: true; passes: boolean }[];

const check = (filter: unknown, payload: Record<string, unknown>, options?: { requireAll?: boolean }) =>
	validatePayload(filter as never, payload, options).flatMap((error) => error.details);

describe('the case-insensitive operators (shared case table)', () => {
	test.each(cases)('$operator: $name', ({ operator, rule, value, absent, passes }) => {
		const payload = absent ? {} : { code: value };
		expect(check({ code: { [operator]: rule } }, payload)).toHaveLength(passes ? 0 : 1);

		const required = check({ code: { [operator]: rule } }, payload, { requireAll: true });
		if (absent) expect(required).toMatchObject([{ type: 'any.required', path: ['code'] }]);
		else expect(required).toHaveLength(passes ? 0 : 1);
	});

	test.each([
		['_ieq', 'VN', 'us', 'string.ieq', { valid: 'VN' }],
		['_nieq', 'VN', 'vn', 'string.nieq', { invalid: 'VN' }],
		['_nicontains', 'TEST', 'a test', 'string.nicontains', { substring: 'TEST' }],
		['_ieq', null, 'us', 'any.only', { valids: [null] }],
		['_nieq', null, null, 'any.invalid', { invalids: [null] }],
	])('%s %s with %s fails with %s, as at the API', (operator, rule, value, type, context) => {
		expect(check({ code: { [operator]: rule } }, { code: value })).toMatchObject([{ type, path: ['code'], context }]);
	});

	test('through a relation, _and and _or', () => {
		const filter = { author: { name: { _ieq: 'ANN' } } };
		expect(check(filter, { author: { name: 'ann' } })).toEqual([]);
		expect(check(filter, { author: { name: 'bob' } })).toMatchObject([
			{ type: 'string.ieq', path: ['author', 'name'] },
		]);
		expect(check(filter, { author: 5 })).toMatchObject([{ type: 'object.base', path: ['author'] }]);
		expect(check(filter, {})).toEqual([]);
		expect(check(filter, {}, { requireAll: true })).toMatchObject([{ type: 'any.required', path: ['author'] }]);

		const both = [{ code: { _nieq: 'x' } }, { code: { _nicontains: 'y' } }];
		expect(check({ _and: both }, { code: 'XY' })).toMatchObject([{ type: 'string.nicontains' }]);
		expect(check({ _or: both }, { code: 'XY' })).toEqual([]);
		expect(check({ _or: [{ code: { _ieq: 'a' } }, { code: { _eq: 'b' } }] }, { code: 'c' })).toMatchObject([
			{ type: 'string.ieq' },
			{ type: 'any.only' },
		]);
	});
});

describe('every other rule gives the answer of @directus/utils', () => {
	const payload = { code: 'abc', total: 5, empty: null, author: { name: 'Ann' } };

	test.each([
		{ code: { _eq: 'abc' } },
		{ code: { _eq: 'x' } },
		{ code: { _icontains: 'B' } },
		{ code: { _ncontains: 'b' } },
		{ total: { _gt: 5 } },
		{ missing: { _submitted: true } },
		{ empty: { _nnull: true } },
		{ author: { name: { _starts_with: 'B' } } },
		{ _and: [{ code: { _eq: 'x' } }, { total: { _lt: 1 } }] },
		{ _or: [{ code: { _eq: 'x' } }, { total: { _lt: 1 } }] },
		{ _or: [{ code: { _eq: 'abc' } }, { total: { _lt: 1 } }] },
		{ _and: [{ _or: [{ code: { _eq: 'x' } }, { missing: { _null: true } }] }, { total: { _eq: 5 } }] },
		{ _and: [] },
		{ _or: [] },
	])('%j', (filter) => {
		for (const requireAll of [false, true]) {
			expect(check(filter, payload, { requireAll })).toEqual(
				directusValidatePayload(filter as never, payload, { requireAll }).flatMap((error) => error.details),
			);
		}
	});
});
