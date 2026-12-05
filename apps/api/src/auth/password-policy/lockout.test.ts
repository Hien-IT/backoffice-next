// Backoffice (spec 038, T010 + T027, research R2): the lockout counter on the memory store and real SQLite tables.
import type { SchemaOverview } from '@backoffice/types';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addPasswordPolicy, createPolicyDb, PP_DEFAULT, ROLE, setDefault, USER } from '../../test-utils/password-policy-db.js';
import { toDate } from './history.js';

const logger = vi.hoisted(() => ({ warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() }));

vi.mock('../../logger/index.js', () => ({ useLogger: () => logger }));
vi.mock('@backoffice/env', () => ({ useEnv: () => ({ RATE_LIMITER_STORE: 'memory' }) }));

const MINUTE = 60_000;
const EMAIL = 'user@example.com';

let db: Knex;
let schema: SchemaOverview;
let lockout: typeof import('./lockout.js');

const user = { id: USER, role: ROLE, provider: 'default' };
const fail = () => lockout.registerFailedLogin(user, { knex: db, schema });
const lockedUntil = async () => (await db.select('bo_locked_until').from('directus_users').where({ id: USER }).first()).bo_locked_until;

const setRule = async (lockout_attempts: number | null, lockout_minutes: number | null) => {
	if ((await db.select('id').from('backoffice_password_policies').where({ id: PP_DEFAULT })).length === 0) {
		await addPasswordPolicy(db, PP_DEFAULT, {});
		await setDefault(db, PP_DEFAULT);
	}

	await db('backoffice_password_policies').update({ lockout_attempts, lockout_minutes }).where({ id: PP_DEFAULT });
};

beforeEach(async () => {
	// A new module per test: a new limiter with an empty memory store.
	vi.resetModules();
	lockout = await import('./lockout.js');
	const made = await createPolicyDb();
	db = made.db;
	schema = await made.schema();
});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.clearAllMocks();
	await db.destroy();
});

describe('isLocked', () => {
	test('null and the past are not locked; the future is, as a Date, an epoch number or a SQLite string', () => {
		const future = new Date(Date.now() + MINUTE);
		const past = new Date(Date.now() - MINUTE);

		expect(lockout.isLocked(null)).toBe(false);
		expect(lockout.isLocked(undefined)).toBe(false);
		expect(lockout.isLocked(past)).toBe(false);
		expect(lockout.isLocked(past.getTime())).toBe(false);
		expect(lockout.isLocked(future)).toBe(true);
		expect(lockout.isLocked(future.getTime())).toBe(true);
		expect(lockout.isLocked(future.toISOString().replace('T', ' ').slice(0, 19))).toBe(true);
	});
});

describe('registerFailedLogin', () => {
	test('no rule: nothing is counted and nothing is written', async () => {
		const update = vi.spyOn(db.client, 'query');
		for (let i = 0; i < 5; i++) await fail();

		expect(await lockedUntil()).toBeNull();
		expect(update.mock.calls.filter(([, q]: any[]) => q.method === 'update')).toHaveLength(0);
		expect(logger.warn).not.toHaveBeenCalled();
	});

	test('failures 1..N-1 write nothing; failure N locks for the minutes of the rule, once, and logs the id only', async () => {
		await setRule(3, 60);
		const queries = vi.spyOn(db.client, 'query');

		await fail();
		await fail();
		expect(await lockedUntil()).toBeNull();
		expect(queries.mock.calls.filter(([, q]: any[]) => q.method === 'update')).toHaveLength(0);

		const before = Date.now();
		await fail();
		const until = toDate(await lockedUntil()).getTime();
		expect(until).toBeGreaterThanOrEqual(before + 60 * MINUTE - 1000);
		expect(until).toBeLessThanOrEqual(Date.now() + 60 * MINUTE);
		expect(queries.mock.calls.filter(([, q]: any[]) => q.method === 'update')).toHaveLength(1);

		expect(logger.warn).toHaveBeenCalledTimes(1);
		const line = String(logger.warn.mock.calls[0]![0]);
		expect(line).toContain(USER);
		expect(line).not.toContain(EMAIL);

		// The counter was cleared with the lock: the next run starts at 1.
		await db('directus_users').update({ bo_locked_until: null }).where({ id: USER });
		await fail();
		await fail();
		expect(await lockedUntil()).toBeNull();
	});

	test('a rule lowered below the failures already counted locks at the next failure', async () => {
		await setRule(5, 10);
		for (let i = 0; i < 3; i++) await fail();
		expect(await lockedUntil()).toBeNull();

		await setRule(2, 10);
		await fail();
		expect(await lockedUntil()).not.toBeNull();
	});

	test('the counter lives for the lock minutes from the first failure; later failures do not move the end (FR-010)', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		await setRule(3, 10);

		await fail();
		vi.setSystemTime(Date.now() + 6 * MINUTE);
		await fail();
		// 12 minutes after the first failure: the window is over, this one counts as 1.
		vi.setSystemTime(Date.now() + 6 * MINUTE);
		await fail();
		expect(await lockedUntil()).toBeNull();

		await fail();
		await fail();
		expect(await lockedUntil()).not.toBeNull();
	});

	test('a user of another provider is never counted', async () => {
		await setRule(1, 10);
		await lockout.registerFailedLogin({ ...user, provider: 'ldap' }, { knex: db, schema });
		expect(await lockedUntil()).toBeNull();
	});

	test('a failing rule read, counter or write: no throw, an error line with the id only, nothing written', async () => {
		await setRule(1, 10);
		const failing = Object.assign(() => {
			throw new Error('down');
		}, db) as unknown as Knex;

		await expect(lockout.registerFailedLogin(user, { knex: failing, schema })).resolves.toBeUndefined();
		expect(logger.error).toHaveBeenCalledTimes(1);
		expect(String(logger.error.mock.calls[0]![1])).toContain(USER);
		expect(String(logger.error.mock.calls[0]![1])).not.toContain(EMAIL);
		expect(await lockedUntil()).toBeNull();
	});
});

describe('clearLockout and resetFailedLogins', () => {
	test('clearLockout nulls the lock end of the users with one update and clears their counters', async () => {
		await setRule(2, 10);
		await fail();
		await db('directus_users').update({ bo_locked_until: new Date(Date.now() + MINUTE) }).where({ id: USER });
		const queries = vi.spyOn(db.client, 'query');

		await lockout.clearLockout([USER, 'd0000000-0000-4000-8000-0000000000ff'], db);

		expect(await lockedUntil()).toBeNull();
		expect(queries.mock.calls.filter(([, q]: any[]) => q.method === 'update')).toHaveLength(1);

		// The failure before the unlock is gone: one more does not lock.
		await fail();
		expect(await lockedUntil()).toBeNull();
	});

	test('clearLockout with no user does nothing; resetFailedLogins clears the run', async () => {
		const queries = vi.spyOn(db.client, 'query');
		await lockout.clearLockout([], db);
		expect(queries).not.toHaveBeenCalled();

		await setRule(2, 10);
		await fail();
		await lockout.resetFailedLogins(USER);
		await fail();
		expect(await lockedUntil()).toBeNull();
	});
});
