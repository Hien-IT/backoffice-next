// Backoffice (spec 035, T066, T067): the texts of the password rule errors of the API.
import { expect, test } from 'vitest';
import { passwordRuleErrors, passwordRuleText, withPasswordRuleCollection } from './password-rule-errors.ts';

const error = (extensions: Record<string, unknown>) => ({
	message: 'x',
	extensions: { code: 'FAILED_VALIDATION', field: 'password', ...extensions },
});

test('passwordRuleText: password_* types with {valid}; any other type is null', () => {
	expect(passwordRuleText({ type: 'password_min_length', valid: 12 })).toBe('At least 12 characters');
	expect(passwordRuleText({ type: 'password_uppercase' })).toBe('An uppercase letter');
	expect(passwordRuleText({ type: 'password_history', valid: 5 })).toBe('Not one of your last 5 passwords');
	expect(passwordRuleText({ type: 'password_min_age', valid: 1 })).toBe(
		'You can change your password again 1 days after the last change',
	);
	expect(passwordRuleText({ type: 'regex' })).toBeNull();
	expect(passwordRuleText({ type: 'nnull' })).toBeNull();
	expect(passwordRuleText(undefined)).toBeNull();
});

test('passwordRuleErrors: one text per rule error of the API answer, [] otherwise', () => {
	expect(
		passwordRuleErrors({
			errors: [
				error({ type: 'password_min_length', valid: 12 }),
				error({ type: 'password_number' }),
				error({ type: 'password_regex' }),
			],
		}),
	).toEqual(['At least 12 characters', 'A number', 'Matches the pattern set by the administrator']);

	expect(passwordRuleErrors({ errors: [error({ type: 'regex' })] })).toEqual([]);
	expect(passwordRuleErrors({ errors: [{ message: 'x', extensions: { code: 'INVALID_PAYLOAD' } }] })).toEqual([]);
	expect(passwordRuleErrors(new TypeError('Failed to fetch'))).toEqual([]);
	expect(passwordRuleErrors(null)).toEqual([]);
	expect(passwordRuleErrors('INVALID_CREDENTIALS')).toEqual([]);
});

test('withPasswordRuleCollection: only rule errors without a collection get directus_users', () => {
	const rule = { code: 'FAILED_VALIDATION', field: 'password', type: 'password_history', valid: 5 };
	const dr = { code: 'FAILED_VALIDATION', field: 'password', type: 'regex' };
	const own = { code: 'FAILED_VALIDATION', collection: 'other', field: 'password', type: 'password_number' };

	expect(withPasswordRuleCollection([rule, dr, own])).toEqual([{ ...rule, collection: 'directus_users' }, dr, own]);
	expect(withPasswordRuleCollection([])).toEqual([]);
});
