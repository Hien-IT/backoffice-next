// Backoffice (spec 035, FR-030..FR-035, FR-057, research R5, R14): the password state of a user. The age of the
// password is the date of the newest history row, and only when that row is the current hash; otherwise the age is
// unknown (never recorded, or set in the DR app since) and the user is neither expired nor too young.
import type { Knex } from 'knex';
import type { SchemaOverview } from '@backoffice/types';
import { DEFAULT_AUTH_PROVIDER } from '../../constants.js';
import { lastRecorded } from './history.js';
import { fetchPasswordRules, isOn, type PasswordRules } from './rules.js';

const DAY = 24 * 60 * 60 * 1000;
const FLAG = 'bo_password_change_required';

export interface PasswordStatus {
	/** `provider = default`: the only users password policies apply to. */
	local: boolean;
	/** The "must change the password" flag of 034. */
	flag: boolean;
	expired: boolean;
	/** The 034 change page must be shown: (flag or expired) and local. */
	required: boolean;
	/** A self change is held by Min Age Days. */
	tooYoung: boolean;
	rules: PasswordRules | null;
}

const NONE: PasswordStatus = {
	local: false,
	flag: false,
	expired: false,
	required: false,
	tooYoung: false,
	rules: null,
};

export async function passwordStatus(
	user: string,
	ctx: { knex: Knex; schema: SchemaOverview; now?: Date },
): Promise<PasswordStatus> {
	const flagColumn = Boolean(ctx.schema.collections['directus_users']?.fields[FLAG]);

	const row = await ctx.knex
		.select(['provider', 'password', ...(flagColumn ? [FLAG] : [])])
		.from('directus_users')
		.where({ id: user })
		.first();

	if (!row || (row.provider ?? DEFAULT_AUTH_PROVIDER) !== DEFAULT_AUTH_PROVIDER) return NONE;

	const flag = isOn(row[FLAG]);
	const rules = await fetchPasswordRules({ user, provider: row.provider ?? DEFAULT_AUTH_PROVIDER }, ctx);
	const latest = row.password ? await lastRecorded(user, ctx) : null;
	const age =
		latest && latest.password === row.password
			? (ctx.now ?? new Date()).getTime() - latest.date_created.getTime()
			: null;

	const expired = Boolean(rules?.expiry_days && age !== null && age > rules.expiry_days * DAY);
	const tooYoung = Boolean(rules?.min_age_days && age !== null && age < rules.min_age_days * DAY);

	return { local: true, flag, expired, required: flag || expired, tooYoung, rules };
}
