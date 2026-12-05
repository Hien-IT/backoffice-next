// Backoffice (spec 035, FR-011..FR-016, research R2): the effective password rules of the user a password is set for.
// The access policies of that user (direct and through the role and its parents, IP limits ignored, the public policy
// left out) that pick a password policy are merged rule by rule, strictest wins; the system default of the settings
// only applies when none of them picks one. No cache: called on password writes and two app requests only, so there is
// nothing to clear when a policy, an assignment or a role changes, and nothing to share between replicas.
import type { SchemaOverview } from '@backoffice/types';
import { fetchRolesTree } from '@backoffice/utils/node';
import type { Knex } from 'knex';
import { DEFAULT_AUTH_PROVIDER } from '../../constants.js';

export const POLICIES_TABLE = 'backoffice_password_policies';
export const ASSIGNMENT = 'bo_password_policy';

export interface PasswordPolicyRow {
	id: string;
	name: string;
	min_length: number | null;
	require_uppercase: boolean | number | null;
	require_lowercase: boolean | number | null;
	require_number: boolean | number | null;
	require_special: boolean | number | null;
	expiry_days: number | null;
	min_age_days: number | null;
	history_count: number | null;
	regex: string | null;
	/** Spec 038: absent on a database without migration 20261205C. */
	lockout_attempts?: number | null;
	lockout_minutes?: number | null;
}

export interface PasswordRules {
	min_length: number | null;
	require_uppercase: boolean;
	require_lowercase: boolean;
	require_number: boolean;
	require_special: boolean;
	expiry_days: number | null;
	min_age_days: number | null;
	history_count: number | null;
	/** The regexes of the merged policies, as stored (the DR settings regex is not checked, D-219.1). */
	patterns: string[];
}

/** The user a password is set for: an existing user, or the role and policies of a user being created. */
export interface PasswordTarget {
	user?: string | null | undefined;
	/** `undefined`: the stored role of `user`; `null` or an id: the role after this save. */
	role?: string | null | undefined;
	/** Access policy ids given in the payload of a user being created. */
	policies?: string[] | undefined;
	/** `undefined`: the stored provider of `user` (or the default one for a new user). */
	provider?: string | null | undefined;
}

export interface RulesContext {
	knex: Knex;
	schema: SchemaOverview;
}

// MySQL, SQLite, MSSQL and Oracle give booleans as numbers through Knex; null means off.
export const isOn = (value: unknown): boolean => value === true || Number(value) === 1;

const positive = (value: unknown): number | null => {
	const n = Number(value);
	return value !== null && value !== undefined && Number.isFinite(n) && n > 0 ? n : null;
};

const pick = (values: (number | null)[], fn: (a: number, b: number) => number): number | null => {
	const present = values.filter((v): v is number => v !== null);
	return present.length ? present.reduce((a, b) => fn(a, b)) : null;
};

/** Strictest per rule (FR-012): longest length, any require, shortest expiry, longest min age, longest history. */
export function mergeRules(rows: PasswordPolicyRow[]): PasswordRules | null {
	if (rows.length === 0) return null;

	return {
		min_length: pick(
			rows.map((r) => positive(r.min_length)),
			Math.max,
		),
		require_uppercase: rows.some((r) => isOn(r.require_uppercase)),
		require_lowercase: rows.some((r) => isOn(r.require_lowercase)),
		require_number: rows.some((r) => isOn(r.require_number)),
		require_special: rows.some((r) => isOn(r.require_special)),
		expiry_days: pick(
			rows.map((r) => positive(r.expiry_days)),
			Math.min,
		),
		min_age_days: pick(
			rows.map((r) => positive(r.min_age_days)),
			Math.max,
		),
		history_count: pick(
			rows.map((r) => positive(r.history_count)),
			Math.max,
		),
		patterns: rows.map((r) => r.regex).filter((r): r is string => typeof r === 'string' && r.trim() !== ''),
	};
}

const hasField = (schema: SchemaOverview, collection: string, field: string) =>
	Boolean(schema.collections[collection]?.fields[field]);

/**
 * The password policy rows of the access policies of the target (`assigned`) and the system default (`fallback`, read
 * when asked for or when nothing is assigned). Null when there is no policy table or the user is not a local one.
 */
async function fetchPolicyRows(
	target: PasswordTarget,
	ctx: RulesContext,
	withDefault: boolean,
): Promise<{ assigned: PasswordPolicyRow[]; fallback: PasswordPolicyRow[] } | null> {
	const { knex, schema } = ctx;

	// A database without the 035 migration (DR bootstrapped it, unit test databases): no policies at all.
	if (!schema.collections[POLICIES_TABLE]) return null;

	let role = target.role;
	let provider = target.provider;

	if (target.user && (role === undefined || provider === undefined)) {
		const row = await knex.select('role', 'provider').from('directus_users').where({ id: target.user }).first();
		if (role === undefined) role = row?.role ?? null;
		if (provider === undefined) provider = row?.provider;
	}

	if ((provider ?? DEFAULT_AUTH_PROVIDER) !== DEFAULT_AUTH_PROVIDER) return null;

	let ids: string[] = [];

	if (hasField(schema, 'directus_policies', ASSIGNMENT)) {
		const roles = role ? await fetchRolesTree(role, { knex }) : [];
		const accessPolicies = new Set<string>(target.policies ?? []);

		if (roles.length > 0 || target.user) {
			const rows = await knex
				.select('policy')
				.from('directus_access')
				.where((q) => {
					if (roles.length > 0) q.whereIn('role', roles);
					if (target.user) q.orWhere('user', target.user);
				});

			for (const row of rows) if (row.policy) accessPolicies.add(String(row.policy));
		}

		if (accessPolicies.size > 0) {
			const assigned = await knex
				.select(ASSIGNMENT)
				.from('directus_policies')
				.whereIn('id', [...accessPolicies])
				.whereNotNull(ASSIGNMENT);

			ids = [...new Set(assigned.map((r) => String(r[ASSIGNMENT])))];
		}
	}

	const assigned: PasswordPolicyRow[] = ids.length ? await knex.select('*').from(POLICIES_TABLE).whereIn('id', ids) : [];

	const settings = hasField(schema, 'directus_settings', ASSIGNMENT)
		? await knex.select(ASSIGNMENT).from('directus_settings').first()
		: undefined;

	const fallback: PasswordPolicyRow[] =
		(withDefault || assigned.length === 0) && settings?.[ASSIGNMENT]
			? await knex.select('*').from(POLICIES_TABLE).where({ id: settings[ASSIGNMENT] })
			: [];

	return { assigned, fallback };
}

/** The effective rules, or null when no password policy applies or the user is not a local one (FR-011, FR-014). */
export async function fetchPasswordRules(target: PasswordTarget, ctx: RulesContext): Promise<PasswordRules | null> {
	const rows = await fetchPolicyRows(target, ctx, false);
	if (!rows) return null;

	// The system default only when no access policy of the user picks a password policy that exists (FR-013).
	return mergeRules(rows.assigned.length > 0 ? rows.assigned : rows.fallback);
}

export interface LockoutRule {
	/** Failed logins in a row before the account is locked. */
	attempts: number;
	/** How long the lock lasts, and how long the failure counter lives. */
	minutes: number;
}

/**
 * Backoffice (spec 038, FR-001, FR-004): the lockout rule of a local user, or null. Unlike the password rules the
 * system default always joins the merge; only rows with both values above 0 take part; fewest attempts, longest lock.
 */
export async function fetchLockoutRule(target: PasswordTarget, ctx: RulesContext): Promise<LockoutRule | null> {
	// A database without migration 20261205C.
	if (!hasField(ctx.schema, POLICIES_TABLE, 'lockout_attempts')) return null;

	const rows = await fetchPolicyRows(target, ctx, true);
	if (!rows) return null;

	const rules = [...rows.assigned, ...rows.fallback]
		.map((r) => ({ attempts: positive(r.lockout_attempts), minutes: positive(r.lockout_minutes) }))
		.filter((r): r is LockoutRule => r.attempts !== null && r.minutes !== null);

	if (rules.length === 0) return null;

	return {
		attempts: Math.min(...rules.map((r) => r.attempts)),
		minutes: Math.max(...rules.map((r) => r.minutes)),
	};
}
