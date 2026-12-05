// Backoffice (spec 038, D-222, research R2, R4, R6): temporary account lockout of local users after failed logins.
// The failures of a user are counted in a rate limiter of its own, on the store of the DR login attempts counter
// (RATE_LIMITER_STORE: Redis when configured, else the memory of each process), under the key prefix `bo-lockout`.
// The counter lives for the lock duration from the first failure of a run (fixed window, one atomic increment); the
// database is only written when the account gets locked: directus_users.bo_locked_until. DR never reads that column
// (D-222.1) and its auth_login_attempts counter keeps running next to this one.
import type { RateLimiterAbstract } from 'rate-limiter-flexible';
import type { Knex } from 'knex';
import { useLogger } from '../../logger/index.js';
import { createRateLimiter } from '../../rate-limiter.js';
import { toDate } from './history.js';
import { fetchLockoutRule, type RulesContext } from './rules.js';

export const LOCK_FIELD = 'bo_locked_until';

// Created on the first use, like the DR login attempts limiter. `points` is never reached: the comparison with the
// rule is done here, so a rule lowered below the failures already counted locks at the next failure.
let limiter: RateLimiterAbstract | undefined;

const useLimiter = () =>
	(limiter ??= createRateLimiter('RATE_LIMITER', {
		duration: 0,
		keyPrefix: 'bo-lockout',
		points: Number.MAX_SAFE_INTEGER,
	}));

/** Whether a stored lock end is still ahead; the clock of this process, like the expiry of a session. */
export function isLocked(value: unknown): boolean {
	return value !== null && value !== undefined && toDate(value).getTime() > Date.now();
}

/**
 * One failed login (wrong password, wrong OTP, passkey not verified) of an active user. Counts it when the user has a
 * lockout rule and locks the account when the rule is reached. Never throws: when the rule, the counter or the write
 * fails, the login answer stays the wrong-password one and this failure is not counted.
 */
export async function registerFailedLogin(
	user: { id: string; role?: string | null; provider?: string | null },
	ctx: RulesContext,
): Promise<void> {
	try {
		const rule = await fetchLockoutRule({ user: user.id, role: user.role ?? null, provider: user.provider }, ctx);
		if (!rule) return;

		const { consumedPoints } = await useLimiter().consume(user.id, 1, { customDuration: rule.minutes * 60 });
		if (consumedPoints < rule.attempts) return;

		const until = new Date(Date.now() + rule.minutes * 60_000);

		await ctx.knex('directus_users')
			.update({ [LOCK_FIELD]: until })
			.where({ id: user.id });
		await useLimiter().delete(user.id);

		// No email, no name: the id only (FR-016).
		useLogger().warn(`[lockout] user ${user.id} locked until ${until.toISOString()} after ${consumedPoints} failed logins`);
	} catch (error) {
		useLogger().error(error, `[lockout] failed login of user ${user.id} not counted`);
	}
}

/** A successful login: the run of failures is over. Never throws, so a login without a rule does not depend on it. */
export async function resetFailedLogins(user: string): Promise<void> {
	try {
		await useLimiter().delete(user);
	} catch (error) {
		useLogger().error(error, `[lockout] counter of user ${user} not cleared`);
	}
}

/** Unlock (admin) and a new password: the lock end and the counter of each user are cleared. */
export async function clearLockout(users: (string | number)[], knex: Knex): Promise<void> {
	if (users.length === 0) return;

	await knex('directus_users')
		.update({ [LOCK_FIELD]: null })
		.whereIn('id', users)
		.whereNotNull(LOCK_FIELD);

	for (const user of users) await resetFailedLogins(String(user));
}
