// Ported from DR: api/src/utils/validate-query.test.ts
import { useEnv } from '@backoffice/env';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@backoffice/env');

beforeEach(() => {
	vi.resetModules();

	vi.mocked(useEnv).mockReturnValue({});
});

afterEach(() => {
	vi.clearAllMocks();
});

describe('max limit', () => {
	describe('max limit of 100', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: 100 });
		const { validateQuery } = await import('./validate-query.js');

		// Backoffice: env is read when validateQuery runs (not at import), so each case sets the limit again after the
		// top-level beforeEach resets the env.
		beforeEach(() => {
			vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: 100 });
		});

		test.each([-1, 1, 25])('should accept number %i', (limit) => {
			expect(() => validateQuery({ limit })).not.toThrowError('limit');
		});

		test('should error with 101', () => {
			expect(() => validateQuery({ limit: 101 })).toThrowError('limit');
		});
	});

	test('should accept 101 when no limit defined', async () => {
		const { validateQuery } = await import('./validate-query.js');

		expect(() => validateQuery({ limit: 101 })).not.toThrowError('limit');
	});

	test('should accept 101 when unlimited', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: -1 });
		const { validateQuery } = await import('./validate-query.js');

		expect(() => validateQuery({ limit: 101 })).not.toThrowError('limit');
	});
});

describe('export', async () => {
	const { validateQuery } = await import('./validate-query.js');

	test.each(['csv', 'csv_utf8', 'json', 'xml', 'yaml'])('should accept format %i', (format) => {
		expect(() => validateQuery({ export: format } as any)).not.toThrowError();
	});

	test('should error with invalid formats', () => {
		expect(() => validateQuery({ export: 'invalid-format' } as any)).toThrowError('"export" must be one of');
		expect(() => validateQuery({ export: 'csv_invalid' } as any)).toThrowError('"export" must be one of');
	});
});

describe('validateBoolean', async () => {
	const { validateBoolean } = await import('./validate-query.js');

	test.each([true, '', null, false])('should allow value %s', (value: unknown) => {
		expect(() => validateBoolean(value, 'test')).not.toThrowError();
	});

	test.each([undefined, 'wrong'])('should fail on value %s', (value: unknown) => {
		expect(() => validateBoolean(value, 'test')).toThrowError('"test" has to be a boolean');
	});
});

describe('validateGeometry', async () => {
	const { validateGeometry } = await import('./validate-query.js');

	test.each([
		'',
		null,
		{
			type: 'Point',
			coordinates: [30.0, 10.0],
		},
	])('should allow value %s', (value: unknown) => {
		expect(() => validateGeometry(value, 'test')).not.toThrowError();
	});

	test.each([undefined, 'wrong', {}])('should fail on value %s', (value: unknown) => {
		expect(() => validateGeometry(value, 'test')).toThrowError('"test" has to be a valid GeoJSON object');
	});
});

// Backoffice (spec 044, FR-008): the value rules of the other one-value operators.
describe.each(['_ieq', '_nieq', '_nicontains'])('filter value of %s', async (operator) => {
	const { validateQuery } = await import('./validate-query.js');
	const check = (value: unknown) => () => validateQuery({ filter: { code: { [operator]: value } } } as any);

	test.each(['a', 5, true, null])('should allow %s', (value) => {
		expect(check(value)).not.toThrowError();
	});

	test('should refuse an empty string', () => {
		expect(check('')).toThrowError(
			`You can't filter for an empty string in "${operator}". Use "_empty" or "_nempty" instead`,
		);
	});

	test.each([[['a']], [{ a: 'b' }]])('should refuse %o', (value) => {
		expect(check(value)).toThrowError(`The filter value for "${operator}" has to be a string, number, or boolean`);
	});
});
