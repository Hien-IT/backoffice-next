// Backoffice (spec 042): the pure helpers of the form: the payload carries only the keys the API takes (the SQL for
// every method since the owner change of 2026-12-21), and the parameter options that do not fit are cleared.
import { expect, test } from 'vitest';
import { cleanParam, errorKey, newEndpoint, paramControls, payloadFor } from './custom-api.ts';

test('payloadFor: the SQL for every method, no id, no steps, no read-only columns', () => {
	const get = { ...newEndpoint(), id: 'x', sql: 'select 1' } as never;
	expect(payloadFor(get)).toMatchObject({ method: 'GET', sql: 'select 1' });
	expect(payloadFor(get)).not.toHaveProperty('id');

	const post = { ...newEndpoint(), method: 'POST', sql: 'insert into t (a) values (1); select 1' } as never;
	expect(payloadFor(post)).toMatchObject({ method: 'POST', sql: 'insert into t (a) values (1); select 1' });

	// A loaded item: the read-only columns of the API answer never go back (T107: PATCH answered 400 on path_shape).
	const loaded = {
		...newEndpoint(),
		id: 'x',
		steps: null,
		path_shape: '/a',
		date_created: 'd',
		user_created: 'u',
	} as never;
	expect(Object.keys(payloadFor(loaded)).sort()).toEqual(
		['method', 'name', 'params', 'path', 'policies', 'row_limit', 'sql', 'status', 'timeout'].sort(),
	);
});

test('cleanParam: path is required, no array for json, no range on strings, no max_length on numbers', () => {
	const base = { name: 'a', array: false, required: false } as const;
	expect(cleanParam({ ...base, in: 'path', type: 'string', default: 'x' } as never)).toMatchObject({
		required: true,
		default: null,
	});
	expect(cleanParam({ ...base, in: 'body', type: 'json', array: true, max_items: 3 } as never)).toMatchObject({
		array: false,
		max_items: null,
	});
	expect(cleanParam({ ...base, in: 'query', type: 'string', min: 1, max: 2, max_length: 5 } as never)).toMatchObject({
		min: null,
		max: null,
		max_length: 5,
	});
	expect(cleanParam({ ...base, in: 'query', type: 'integer', min: 1, max_length: 5 } as never)).toMatchObject({
		min: 1,
		max_length: null,
	});
	expect(paramControls({ ...base, in: 'path', type: 'integer' } as never)).toMatchObject({
		array: false,
		required: false,
		range: true,
	});
});

test('errorKey: custom_api_* types map to their key when it exists', () => {
	const known = (key: string) => key === 'custom_api_error_sql_kind';
	expect(errorKey('custom_api_sql_kind', known)).toBe('custom_api_error_sql_kind');
	expect(errorKey('custom_api_new_rule', known)).toBeNull();
	expect(errorKey('required', known)).toBeNull();
	expect(errorKey(undefined, known)).toBeNull();
});
