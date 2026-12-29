// Ported from DR: packages/validation/src/errors/failed-validation.test.ts
import type { FilterOperator } from '@backoffice/types';
import { describe, expect, test } from 'vitest';
import { messageConstructor } from './failed-validation.js';

/** Can't be randomized, as we're using snapshot tests */
const field = 'test_field';
const path: string[] = [];

describe('No value', () => {
	const types: (FilterOperator | 'required' | 'regex')[] = ['null', 'nnull', 'empty', 'nempty', 'required', 'regex'];

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, path });
		expect(message).toMatchSnapshot();
	});
});

describe('Valid value (primitive)', () => {
	const types: FilterOperator[] = ['eq', 'lt', 'lte', 'gt', 'gte'];

	/** Can't be randomized, as we're using snapshot tests */
	const valid = 15;

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, valid, path });
		expect(message).toMatchSnapshot();
	});
});

describe('Valid value (list)', () => {
	const types: FilterOperator[] = ['in'];

	/** Can't be randomized, as we're using snapshot tests */
	const valid = ['valA', 'valB', 'valC'];

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, valid, path });
		expect(message).toMatchSnapshot();
	});
});

describe('Invalid value (primitive)', () => {
	const types: FilterOperator[] = ['neq'];

	/** Can't be randomized, as we're using snapshot tests */
	const invalid = 15;

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, invalid, path });
		expect(message).toMatchSnapshot();
	});
});

describe('Invalid value (list)', () => {
	const types: FilterOperator[] = ['nin'];

	/** Can't be randomized, as we're using snapshot tests */
	const invalid = ['valA', 'valB', 'valC'];

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, invalid, path });
		expect(message).toMatchSnapshot();
	});
});

describe('Substring', () => {
	const types: FilterOperator[] = ['contains', 'icontains', 'ncontains'];

	/** Can't be randomized, as we're using snapshot tests */
	const substring = 'test_substring';

	test.each(types)('Constructs message for "%s"', (type) => {
		const message = messageConstructor({ field, type, substring, path });
		expect(message).toMatchSnapshot();
	});
});

// Backoffice (spec 044, contracts/validation.md §2): from DR 12 PR 28350, the text of icontains stays.
test.each([
	['ieq', { valid: 'vn' }, `Value has to be "vn" (case-insensitive).`],
	['nieq', { invalid: 'vn' }, `Value can't be "vn" (case-insensitive).`],
	['nicontains', { substring: 'test' }, `Value can't contain "test" (case-insensitive).`],
	['icontains', { substring: 'test' }, `Value has to contain "test".`],
] as const)('Constructs message for "%s" (spec 044)', (type, extra, message) => {
	expect(messageConstructor({ field, type, path, ...extra })).toBe(
		`Validation failed for field "test_field". ${message}`,
	);
});
