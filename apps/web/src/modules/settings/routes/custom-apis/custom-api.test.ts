// Backoffice (spec 042): the pure helpers of the form: the step kind follows the server rule of checks.ts (insert or
// update after leading spaces, comments and brackets), the payload carries only the part of the method, and the
// parameter options that do not fit are cleared.
import { expect, test } from 'vitest';
import {
	cleanParam,
	errorKey,
	isWriteStep,
	newEndpoint,
	newStep,
	paramControls,
	payloadFor,
	showsRange,
} from './custom-api.ts';

test('isWriteStep / showsRange follow the first keyword', () => {
	expect(isWriteStep('insert into t values (1)')).toBe(true);
	expect(isWriteStep('  -- note\n/* c */ (UPDATE t set a = 1)')).toBe(true);
	expect(isWriteStep('with x as (select 1) insert into t select * from x')).toBe(false);
	expect(isWriteStep('select 1')).toBe(false);
	expect(showsRange('')).toBe(true);
	expect(showsRange('   ')).toBe(true);
	expect(showsRange('select 1')).toBe(false);
});

test('payloadFor: GET keeps sql, drops steps; POST drops sql and the range of non-write steps; no id', () => {
	const get = { ...newEndpoint(), id: 'x', sql: 'select 1', steps: [newStep()] } as never;
	expect(payloadFor(get)).toMatchObject({ method: 'GET', sql: 'select 1', steps: null });
	expect(payloadFor(get)).not.toHaveProperty('id');

	// A loaded item: the read-only columns of the API answer never go back (T107: PATCH answered 400 on path_shape).
	const loaded = { ...newEndpoint(), id: 'x', path_shape: '/a', date_created: 'd', user_created: 'u' } as never;
	expect(Object.keys(payloadFor(loaded)).sort()).toEqual(
		['method', 'name', 'params', 'path', 'policies', 'row_limit', 'sql', 'status', 'steps', 'timeout'].sort(),
	);

	const post = {
		...newEndpoint(),
		method: 'POST',
		sql: 'select 1',
		steps: [
			{ ...newStep(), name: 'a', sql: 'update t set a = 1' },
			{ ...newStep(), name: 'b', sql: 'select a from t' },
		],
	} as never;
	expect(payloadFor(post)).toMatchObject({
		sql: null,
		steps: [
			{ name: 'a', min_rows: 0, max_rows: 1 },
			{ name: 'b', min_rows: null, max_rows: null },
		],
	});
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
