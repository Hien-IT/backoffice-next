// Backoffice (spec 035, FR-040..FR-042, research R7): the browser side of the password rules, for the live checklist
// under a password input (recipe Q-52). Same rules as apps/api/src/auth/password-policy/check.ts (code points,
// \p{Lu}, \p{Ll}, \p{Nd}, [^\p{L}\p{N}\s]); both run the shared case table tests/fixtures/password-rules/cases.json.
// The server decides on save: history and min age are never checked here.

/** The answer of `GET /backoffice/users/:pk/password-rules` (`data.rules`). */
export interface PasswordRules {
	min_length: number | null;
	require_uppercase: boolean;
	require_lowercase: boolean;
	require_number: boolean;
	require_special: boolean;
	expiry_days: number | null;
	min_age_days: number | null;
	history_count: number | null;
	/** The regexes of the policies, as stored (the DR settings regex is not checked, D-219.1). */
	patterns: string[];
}

export type RuleState = 'met' | 'unmet' | 'on_save' | 'info';

export interface RuleLine {
	/** The API error type (`password_*`), or `password_expiry` for the expiry information line. */
	type: string;
	valid?: number;
	state: RuleState;
}

/** A regex as `auth_password_policy` stores it: with or without the surrounding slashes. */
function compilePattern(pattern: string): RegExp | null {
	const wrapped = pattern.length > 1 && pattern.startsWith('/') && pattern.endsWith('/');

	try {
		return new RegExp(wrapped ? pattern.slice(1, -1) : pattern);
	} catch {
		return null;
	}
}

/** One line per rule in the order of recipe Q-52; an empty password leaves every checkable line `unmet`. */
export function passwordRuleLines(password: string, rules: PasswordRules): RuleLine[] {
	const lines: RuleLine[] = [];
	const check = (ok: boolean): RuleState => (password !== '' && ok ? 'met' : 'unmet');

	if (rules.min_length) {
		lines.push({
			type: 'password_min_length',
			valid: rules.min_length,
			state: check([...password].length >= rules.min_length),
		});
	}

	if (rules.require_uppercase) lines.push({ type: 'password_uppercase', state: check(/\p{Lu}/u.test(password)) });
	if (rules.require_lowercase) lines.push({ type: 'password_lowercase', state: check(/\p{Ll}/u.test(password)) });
	if (rules.require_number) lines.push({ type: 'password_number', state: check(/\p{Nd}/u.test(password)) });
	if (rules.require_special) lines.push({ type: 'password_special', state: check(/[^\p{L}\p{N}\s]/u.test(password)) });

	for (const pattern of rules.patterns) {
		const regex = compilePattern(pattern);
		lines.push({ type: 'password_regex', state: regex ? check(regex.test(password)) : 'on_save' });
	}

	if (rules.history_count) lines.push({ type: 'password_history', valid: rules.history_count, state: 'on_save' });
	if (rules.expiry_days) lines.push({ type: 'password_expiry', valid: rules.expiry_days, state: 'info' });
	if (rules.min_age_days) lines.push({ type: 'password_min_age', valid: rules.min_age_days, state: 'info' });

	return lines;
}

/** The strength rules a password breaks, as the API lists them (several broken regexes give one `password_regex`). */
export function passwordViolations(password: string, rules: PasswordRules): { type: string; valid?: number }[] {
	const found: { type: string; valid?: number }[] = [];

	for (const line of passwordRuleLines(password, rules)) {
		if (line.state !== 'unmet' || found.some((f) => f.type === line.type)) continue;
		found.push(line.valid === undefined ? { type: line.type } : { type: line.type, valid: line.valid });
	}

	return found;
}
