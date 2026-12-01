// Backoffice (spec 035, FR-017..FR-021, FR-023, FR-029, FR-057..FR-060, D-218.1, research R3, R13, R14): the password
// policy check of UsersService, run right after the DR `auth_password_policy` regex check passed. One FAILED_VALIDATION
// per broken rule (field `password`, a `password_*` type, the required value in `valid`, never the password itself).
// Reads only: a refused save writes nothing, the history included.
import { useLogger } from '../../logger/index.js';
import { FailedValidationError, type PasswordRuleType } from '@backoffice/validation';
import type { BackofficeError } from '@backoffice/errors';
import type { Knex } from 'knex';
import type { SchemaOverview } from '@backoffice/types';
import { reusedPassword } from './history.js';
import { fetchPasswordRules, type PasswordRules, type PasswordTarget } from './rules.js';
import { passwordStatus } from './status.js';

export interface Violation {
	type: PasswordRuleType;
	valid?: number;
}

interface Log {
	warn(message: string): void;
}

/** A regex as `auth_password_policy` stores it: with or without the surrounding slashes. */
export function compilePattern(pattern: string): RegExp {
	const wrapped = pattern.length > 1 && pattern.startsWith('/') && pattern.endsWith('/');
	return new RegExp(wrapped ? pattern.slice(1, -1) : pattern);
}

/** The strength rules a password breaks, in rule order, each type once (the shared case table of T004). */
export function violations(password: string, rules: PasswordRules, log?: Log): Violation[] {
	const result: Violation[] = [];

	if (rules.min_length && [...password].length < rules.min_length) {
		result.push({ type: 'password_min_length', valid: rules.min_length });
	}

	if (rules.require_uppercase && !/\p{Lu}/u.test(password)) result.push({ type: 'password_uppercase' });
	if (rules.require_lowercase && !/\p{Ll}/u.test(password)) result.push({ type: 'password_lowercase' });
	if (rules.require_number && !/\p{Nd}/u.test(password)) result.push({ type: 'password_number' });
	if (rules.require_special && !/[^\p{L}\p{N}\s]/u.test(password)) result.push({ type: 'password_special' });

	const failed = rules.patterns.some((pattern) => {
		let regex: RegExp;

		try {
			regex = compilePattern(pattern);
		} catch {
			// FR-060: a stored regex that does not compile skips that rule only, so nobody is locked out.
			log?.warn(`Password policy regex "${pattern}" is not a valid regular expression and was skipped`);
			return false;
		}

		return !regex.test(password);
	});

	if (failed) result.push({ type: 'password_regex' });

	return result;
}

export function toErrors(found: Violation[]): BackofficeError<unknown>[] {
	return found.map(
		({ type, valid }) =>
			new FailedValidationError({ field: 'password', path: [], type, ...(valid !== undefined ? { valid } : {}) }),
	);
}

export interface CheckTarget extends PasswordTarget {
	password: unknown;
}

export interface CheckContext {
	knex: Knex;
	schema: SchemaOverview;
	/** The user of the request; Min Age Days only holds a user changing their own password. */
	caller?: string | null;
	/** The password reset (FR-058). */
	bypassMinAge?: boolean | undefined;
}

/**
 * Throw the list of FAILED_VALIDATION errors when a password breaks the effective rules of its user; nothing when it
 * passes or no password policy applies. Several targets with the same password give each error once.
 */
export async function assertPasswordRules(targets: CheckTarget[], ctx: CheckContext): Promise<void> {
	const found = new Map<string, Violation>();
	const log = useLogger();

	for (const target of targets) {
		if (target.password === null || target.password === undefined || target.password === '') continue;

		const password = String(target.password);
		const rules = await fetchPasswordRules(target, ctx);
		if (!rules) continue;

		const list = violations(password, rules, log);

		if (target.user && rules.history_count && (await reusedPassword(target.user, password, rules.history_count, ctx))) {
			list.push({ type: 'password_history', valid: rules.history_count });
		}

		if (target.user && ctx.caller && target.user === ctx.caller && !ctx.bypassMinAge && rules.min_age_days) {
			const status = await passwordStatus(target.user, ctx);
			if (!status.required && status.tooYoung) list.push({ type: 'password_min_age', valid: rules.min_age_days });
		}

		for (const v of list) found.set(`${v.type}:${v.valid ?? ''}`, v);
	}

	if (found.size > 0) throw toErrors([...found.values()]);
}
