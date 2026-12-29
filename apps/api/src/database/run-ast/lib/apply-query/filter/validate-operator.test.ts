// Ported from DR: api/src/database/run-ast/lib/apply-query/filter/validate-operator.test.ts
import { describe, expect, test } from 'vitest';
import { validateOperator } from './validate-operator.js';

test(`_eq allowed on boolean`, async () => {
	expect(() => {
		validateOperator('boolean', '_eq');
	}).not.toThrowError();
});

test(`_contains allowed on integer`, async () => {
	expect(() => {
		validateOperator('integer', '_contains');
	}).toThrowError(`Invalid query. "integer" field type does not contain the "_contains" filter operator.`);
});

test(`_contains allowed on concealed string`, async () => {
	expect(() => {
		validateOperator('string', '_contains', ['conceal']);
	}).toThrowError(`Invalid query. Field with "conceal" special does not allow the "_contains" filter operator.`);
});

// Backoffice (spec 044, FR-009): the case-insensitive operators belong to the text types only.
describe.each(['_ieq', '_nieq', '_nicontains'])('%s', (operator) => {
	test.each(['string', 'text', 'csv', 'binary'] as const)('allowed on %s', (type) => {
		expect(() => validateOperator(type, operator)).not.toThrowError();
	});

	test.each([
		'integer',
		'float',
		'uuid',
		'dateTime',
		'timestamp',
		'boolean',
		'json',
		'hash',
		'geometry',
		'unknown',
	] as const)('refused on %s with the message of any other operator', (type) => {
		expect(() => validateOperator(type, operator)).toThrowError(
			`Invalid query. "${type}" field type does not contain the "${operator}" filter operator.`,
		);
	});

	test('refused on a concealed string', () => {
		expect(() => validateOperator('string', operator, ['conceal'])).toThrowError(
			`Invalid query. Field with "conceal" special does not allow the "${operator}" filter operator.`,
		);
	});
});
