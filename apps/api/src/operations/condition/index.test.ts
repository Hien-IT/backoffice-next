// Ported from DR: api/src/operations/condition/index.test.ts
import { describe, expect, test } from 'vitest';
import config from './index.js';

describe('Operations / Condition', () => {
	test('returns null when condition passes', () => {
		const filter = {
			status: {
				_eq: true,
			},
		};

		const data = {
			status: true,
		};

		expect(config.handler({ filter }, { data } as any)).toBe(null);
	});

	test('throws error array when conditions fails', () => {
		const filter = {
			status: {
				_eq: true,
			},
		};

		const data = {
			status: false,
		};

		expect.assertions(2); // ensure catch block is reached

		try {
			config.handler({ filter }, { data } as any);
		} catch (err: any) {
			expect(err).toHaveLength(1);
			expect(err[0]!.message).toBe(`Validation failed for field "status". Value has to be "true".`);
		}
	});

	test('throws error array when condition is checking for a field that is not included in data', () => {
		const filter = {
			status: {
				_eq: true,
			},
		};

		const data = {};

		expect.assertions(2); // ensure catch block is reached

		try {
			config.handler({ filter }, { data } as any);
		} catch (err: any) {
			expect(err).toHaveLength(1);
			expect(err[0]!.message).toBe(`Validation failed for field "status". Value is required.`);
		}
	});

	test('proper parsing of filter', () => {
		const filter = {
			status: {
				_eq: true,
			},
			other: {
				_eq: 'Other',
			},
		};

		const data = {};

		expect.assertions(3); // ensure catch block is reached

		try {
			config.handler({ filter }, { data } as any);
		} catch (err: any) {
			expect(err).toHaveLength(2);
			expect(err[0]!.message).toBe(`Validation failed for field "status". Value is required.`);
			expect(err[1]!.message).toBe(`Validation failed for field "other". Value is required.`);
		}
	});
});

// Backoffice (spec 044, FR-018b): DR 11 ignores these operators, so the step always took the resolve branch.
test.each([
	[{ _ieq: 'VN' }, 'vn', 'us', `Value has to be "VN" (case-insensitive).`],
	[{ _nieq: 'VN' }, 'us', 'vn', `Value can't be "VN" (case-insensitive).`],
	[{ _nicontains: 'V' }, 'us', 'vn', `Value can't contain "V" (case-insensitive).`],
])('Condition with %o', (rule, passes, fails, message) => {
	const run = (code: string) => config.handler({ filter: { code: rule } as any }, { data: { code } } as any);

	expect(run(passes)).toBe(null);

	try {
		run(fails);
		expect.unreachable();
	} catch (err: any) {
		expect(err).toHaveLength(1);
		expect(err[0]!.message).toBe(`Validation failed for field "code". ${message}`);
	}
});
