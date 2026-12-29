// Ported from DR: app/src/utils/format-validation-structure.test.ts
import { beforeEach, expect, test, vi } from 'vitest';
import { createI18n } from 'vue-i18n';
import {
	errorMatchesValidationRule,
	formatValidationRule,
	hasNestedGroups,
	parseValidationStructure,
	type ValidationNode,
} from './format-validation-structure.ts';

vi.mock('../../../lang/index.ts', () => {
	const i18n = createI18n({
		legacy: false,
		locale: 'en-US',
		messages: {
			'en-US': {
				validationError: {
					contains: 'Value has to contain {substring}',
					eq: 'Value has to be {valid}',
					neq: "Value can't be {invalid}",
				},
				validation_value_is_invalid: 'Value is invalid',
			},
		},
	});

	return {
		i18n,
	};
});

beforeEach(() => {
	vi.clearAllMocks();
});

test('formatValidationRule returns fallback message for unsupported operator', () => {
	const mockT = vi.fn((key: string, _params?: any) => {
		if (key === 'validation_value_is_invalid') {
			return 'Value is invalid';
		}

		return key;
	});

	const node: ValidationNode = {
		type: 'rule',
		field: 'test_field',
		operator: 'unknown_operator',
		value: 'test_value',
	};

	const result = formatValidationRule(node, mockT);

	expect(result).toBe('Value is invalid');
	expect(mockT).toHaveBeenCalledWith('validation_value_is_invalid');
});

test('formatValidationRule formats supported operator with correct params', () => {
	const mockT = vi.fn((key: string, params?: any) => {
		if (key === 'validationError.contains') {
			return `Value has to contain ${params?.substring}`;
		}

		return key;
	});

	const node: ValidationNode = {
		type: 'rule',
		field: 'test_field',
		operator: 'contains',
		value: 'test',
	};

	const result = formatValidationRule(node, mockT);

	expect(result).toBe('Value has to contain "test"');
	expect(mockT).toHaveBeenCalledWith('validationError.contains', { substring: '"test"' });
});

test('parseValidationStructure correctly parses nested _and and _or groups', () => {
	const validation = {
		_and: [
			{
				name: {
					_contains: 'test',
				},
			},
			{
				_or: [
					{
						email: {
							_eq: 'test@example.com',
						},
					},
					{
						age: {
							_gt: 18,
						},
					},
				],
			},
		],
	};

	const result = parseValidationStructure(validation);

	expect(result).not.toBeNull();
	expect(result?.type).toBe('and');
	expect(result?.children).toHaveLength(2);
	expect(result?.children?.[0]?.type).toBe('rule');
	expect(result?.children?.[0]?.field).toBe('name');
	expect(result?.children?.[0]?.operator).toBe('contains');
	expect(result?.children?.[0]?.value).toBe('test');
	expect(result?.children?.[1]?.type).toBe('or');
	expect(result?.children?.[1]?.children).toHaveLength(2);
	expect(result?.children?.[1]?.children?.[0]?.field).toBe('email');
	expect(result?.children?.[1]?.children?.[0]?.operator).toBe('eq');
	expect(result?.children?.[1]?.children?.[1]?.field).toBe('age');
	expect(result?.children?.[1]?.children?.[1]?.operator).toBe('gt');
});

test('parseValidationStructure returns null for array input', () => {
	const validation = [
		{
			name: {
				_eq: 'test',
			},
		},
	];

	const result = parseValidationStructure(validation);

	expect(result).toBeNull();
});

test('parseValidationStructure returns null for null input', () => {
	const validation = null;

	const result = parseValidationStructure(validation);

	expect(result).toBeNull();
});

test('hasNestedGroups returns false for single rule', () => {
	const validation = {
		name: {
			_eq: 'test',
		},
	};

	expect(hasNestedGroups(validation)).toBe(false);
});

test('hasNestedGroups returns true for multiple rules at same level', () => {
	const validation = {
		_and: [
			{
				name: {
					_eq: 'test',
				},
			},
			{
				email: {
					_contains: '@',
				},
			},
		],
	};

	expect(hasNestedGroups(validation)).toBe(true);
});

test('hasNestedGroups returns true for single item that contains nested groups', () => {
	const validation = {
		_and: [
			{
				_and: [
					{
						name: {
							_eq: 'test',
						},
					},
					{
						email: {
							_contains: '@',
						},
					},
				],
			},
		],
	};

	expect(hasNestedGroups(validation)).toBe(true);
});

// Backoffice (spec 044): the parameters of the case-insensitive operators, as DR 12 PR 28350.
test.each([
	['ieq', { valid: '"vn"' }],
	['nieq', { invalid: '"vn"' }],
	['nicontains', { substring: '"vn"' }],
])('formatValidationRule passes the value of %s', async (operator, params) => {
	const { i18n } = await import('../../../lang/index.ts');
	vi.spyOn(i18n.global, 'te').mockReturnValue(true);
	const t = vi.fn((key: string) => key);

	expect(formatValidationRule({ type: 'rule', field: 'code', operator, value: 'vn' }, t)).toBe(
		`validationError.${operator}`,
	);
	expect(t).toHaveBeenCalledWith(`validationError.${operator}`, params);
});

test('a rule of the three operators inside an "or" group is found for its error', () => {
	const validation = { _or: [{ code: { _ieq: 'vn' } }, { code: { _nicontains: 'x' } }] };

	expect(errorMatchesValidationRule({ field: 'code', type: 'ieq', valid: 'vn' }, validation)).toBe(true);
	expect(errorMatchesValidationRule({ field: 'code', type: 'nicontains', substring: 'x' }, validation)).toBe(true);
	expect(errorMatchesValidationRule({ field: 'code', type: 'nieq', invalid: 'vn' }, validation)).toBe(false);
});
