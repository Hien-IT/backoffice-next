// Spec 035 (T056): the browser check runs the case table of the API check, so the checklist and the server agree.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { passwordRuleLines, passwordViolations, type PasswordRules } from './password-rules';

const table = JSON.parse(
	readFileSync(join(import.meta.dirname, '../../../../tests/fixtures/password-rules/cases.json'), 'utf8'),
) as {
	base: PasswordRules;
	cases: { name: string; rules: Partial<PasswordRules>; password: string; violations: unknown[] }[];
};

const rules = (extra: Partial<PasswordRules>): PasswordRules => ({ ...table.base, ...extra });

describe('passwordViolations (shared case table)', () => {
	test.each(table.cases.filter((c) => c.password !== ''))('$name', ({ rules: extra, password, violations }) => {
		expect(passwordViolations(password, rules(extra))).toEqual(violations);
	});
});

describe('passwordRuleLines', () => {
	const all = rules({
		min_length: 8,
		require_uppercase: true,
		require_lowercase: true,
		require_number: true,
		require_special: true,
		patterns: ['^\\S+$', '('],
		history_count: 5,
		expiry_days: 90,
		min_age_days: 1,
	});

	test('one line per rule in the recipe order', () => {
		expect(passwordRuleLines('Abcdef1!', all)).toEqual([
			{ type: 'password_min_length', valid: 8, state: 'met' },
			{ type: 'password_uppercase', state: 'met' },
			{ type: 'password_lowercase', state: 'met' },
			{ type: 'password_number', state: 'met' },
			{ type: 'password_special', state: 'met' },
			{ type: 'password_regex', state: 'met' },
			{ type: 'password_regex', state: 'on_save' },
			{ type: 'password_history', valid: 5, state: 'on_save' },
			{ type: 'password_expiry', valid: 90, state: 'info' },
			{ type: 'password_min_age', valid: 1, state: 'info' },
		]);
	});

	test('an empty password leaves every checkable line unmet, also a pattern that matches the empty string', () => {
		const states = passwordRuleLines('', rules({ min_length: 8, patterns: ['.*'] })).map((l) => l.state);
		expect(states).toEqual(['unmet', 'unmet']);
	});

	test('rules count code points and accented letters', () => {
		const lines = passwordRuleLines('Ếé😀', rules({ min_length: 3, require_uppercase: true, require_lowercase: true }));
		expect(lines.map((l) => l.state)).toEqual(['met', 'met', 'met']);
	});

	test('no rule, no line', () => {
		expect(passwordRuleLines('x', table.base)).toEqual([]);
	});
});
