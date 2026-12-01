// Backoffice (spec 035, T004 + T016): the strength rules on the case table shared with the web checklist, and the
// password policy check of UsersService on the SQLite test database.
import { readFileSync } from 'node:fs';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	addPasswordPolicy,
	ageHistory,
	assign,
	createPolicyDb,
	link,
	POLICY_A,
	PP_A,
	ROLE,
	USER,
} from '../../test-utils/password-policy-db.js';
import { assertPasswordRules, violations } from './check.js';
import { recordPasswords } from './history.js';
import type { PasswordRules } from './rules.js';

const logger = vi.hoisted(() => ({ warn: vi.fn(), debug: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() }));
vi.mock('../../logger/index.js', () => ({ useLogger: () => logger }));

const table = JSON.parse(
	readFileSync(new URL('../../../../../tests/fixtures/password-rules/cases.json', import.meta.url), 'utf8'),
) as {
	base: PasswordRules;
	cases: { name: string; rules: Partial<PasswordRules>; password: string; violations: unknown[] }[];
};

describe('violations (shared case table)', () => {
	test.each(table.cases)('$name', ({ rules, password, violations: expected }) => {
		expect(violations(password, { ...table.base, ...rules })).toEqual(expected);
	});

	test('a broken regex logs one warning with the pattern and without the password', () => {
		const log = { warn: vi.fn() };
		violations('Secret-pass-1', { ...table.base, patterns: ['('] }, log);
		expect(log.warn).toHaveBeenCalledTimes(1);
		expect(log.warn.mock.calls[0]![0]).toContain('"("');
		expect(log.warn.mock.calls[0]![0]).not.toContain('Secret-pass-1');
	});
});

describe('assertPasswordRules', () => {
	let db: Knex;
	let schema: () => Promise<import('@backoffice/types').SchemaOverview>;

	beforeEach(async () => {
		({ db, schema } = await createPolicyDb());
		await addPasswordPolicy(db, PP_A, { min_length: 10, require_number: true, history_count: 3, min_age_days: 1 });
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { role: ROLE });
	});

	afterEach(async () => {
		await db.destroy();
		vi.clearAllMocks();
	});

	const run = async (targets: Parameters<typeof assertPasswordRules>[0], extra: Record<string, unknown> = {}) =>
		assertPasswordRules(targets, { knex: db, schema: await schema(), ...extra });

	const types = async (promise: Promise<unknown>) => {
		try {
			await promise;
			return [];
		} catch (errors) {
			return (errors as { extensions: { type: string; valid?: number } }[]).map((e) => e.extensions);
		}
	};

	test('throws one FAILED_VALIDATION per broken rule, without the password', async () => {
		let thrown: unknown;

		try {
			await run([{ password: 'short', user: USER }]);
		} catch (error) {
			thrown = error;
		}

		expect(Array.isArray(thrown)).toBe(true);
		const errors = thrown as { code: string; extensions: Record<string, unknown> }[];
		expect(errors.map((e) => e.code)).toEqual(['FAILED_VALIDATION', 'FAILED_VALIDATION']);
		expect(errors.map((e) => e.extensions)).toEqual([
			{ field: 'password', path: [], type: 'password_min_length', valid: 10 },
			{ field: 'password', path: [], type: 'password_number' },
		]);
		expect(JSON.stringify(errors)).not.toContain('short');
	});

	test('passes a password that meets every rule', async () => {
		await expect(run([{ password: 'Long-enough-2', user: USER }])).resolves.toBeUndefined();
	});

	test('no password, a null or an empty one is not checked', async () => {
		await expect(
			run([
				{ password: null, user: USER },
				{ password: '', user: USER },
			]),
		).resolves.toBeUndefined();
	});

	test('several targets with one password give each error once', async () => {
		const other = 'd0000000-0000-4000-8000-000000000009';
		await db.insert({ id: other, email: 'o@example.com', role: ROLE }).into('directus_users');

		expect(
			await types(
				run([
					{ password: 'short', user: USER },
					{ password: 'short', user: other },
				]),
			),
		).toHaveLength(2);
	});

	test('the current password counts as the newest one even when never recorded (FR-028)', async () => {
		expect(await types(run([{ password: 'Current-1!', user: USER }]))).toContainEqual({
			field: 'password',
			path: [],
			type: 'password_history',
			valid: 3,
		});
	});

	test('a refused check writes nothing to the history (FR-019)', async () => {
		await run([{ password: 'short', user: USER }]).catch(() => undefined);
		expect(await db('backoffice_password_history').count({ n: '*' }).first()).toMatchObject({ n: 0 });
	});

	test('a user being created (no id) is not checked against history or min age', async () => {
		expect(await types(run([{ password: 'Current-1!', role: ROLE }]))).toEqual([]);
	});

	describe('min age days (FR-057, FR-058, research R14)', () => {
		test('not recorded yet: the age is unknown and nothing holds the change', async () => {
			expect(await types(run([{ password: 'Another-pass-3', user: USER }], { caller: USER }))).toEqual([]);
		});

		test('the newest row is the current hash and younger than the rule: a self change is held', async () => {
			await recordPasswords([USER], { knex: db, schema: await schema() });

			expect(await types(run([{ password: 'Another-pass-3', user: USER }], { caller: USER }))).toContainEqual({
				field: 'password',
				path: [],
				type: 'password_min_age',
				valid: 1,
			});
		});

		test('old enough, another caller, the reset, or a forced change: not held', async () => {
			await recordPasswords([USER], { knex: db, schema: await schema() });

			expect(await types(run([{ password: 'Another-pass-3', user: USER }], { caller: 'someone-else' }))).toEqual([]);
			expect(
				await types(run([{ password: 'Another-pass-3', user: USER }], { caller: USER, bypassMinAge: true })),
			).toEqual([]);

			await db('directus_users').update({ bo_password_change_required: true }).where({ id: USER });
			expect(await types(run([{ password: 'Another-pass-3', user: USER }], { caller: USER }))).toEqual([]);

			await db('directus_users').update({ bo_password_change_required: false }).where({ id: USER });
			await ageHistory(db, USER, 2);
			expect(await types(run([{ password: 'Another-pass-3', user: USER }], { caller: USER }))).toEqual([]);
		});
	});
});
