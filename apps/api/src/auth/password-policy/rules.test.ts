// Backoffice (spec 035, T005, FR-011..FR-016, research R2): how the rules of a user are found and merged.
import type { SchemaOverview } from '@backoffice/types';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	addPasswordPolicy,
	assign,
	createPolicyDb,
	link,
	PARENT_ROLE,
	POLICY_A,
	POLICY_B,
	PP_A,
	PP_B,
	PP_DEFAULT,
	ROLE,
	setDefault,
	USER,
} from '../../test-utils/password-policy-db.js';
import { fetchLockoutRule, fetchPasswordRules, mergeRules, type PasswordPolicyRow } from './rules.js';

const row = (over: Partial<PasswordPolicyRow>): PasswordPolicyRow => ({
	id: 'x',
	name: 'x',
	min_length: null,
	require_uppercase: false,
	require_lowercase: false,
	require_number: false,
	require_special: false,
	expiry_days: null,
	min_age_days: null,
	history_count: null,
	regex: null,
	...over,
});

describe('mergeRules', () => {
	test('no row: no rules', () => {
		expect(mergeRules([])).toBeNull();
	});

	test('strictest per rule; 0 and null are off; booleans as numbers', () => {
		expect(
			mergeRules([
				row({ min_length: 8, require_number: 1, expiry_days: 90, min_age_days: 1, history_count: 3, regex: '^a' }),
				row({
					min_length: 12,
					require_uppercase: true,
					expiry_days: 30,
					min_age_days: 0,
					history_count: 5,
					regex: 'b$',
				}),
				row({ min_length: 0, expiry_days: null, require_special: 0, regex: '' }),
			]),
		).toEqual({
			min_length: 12,
			require_uppercase: true,
			require_lowercase: false,
			require_number: true,
			require_special: false,
			expiry_days: 30,
			min_age_days: 1,
			history_count: 5,
			patterns: ['^a', 'b$'],
		});
	});
});

describe('fetchPasswordRules', () => {
	let db: Knex;
	let schema: () => Promise<SchemaOverview>;

	beforeEach(async () => {
		({ db, schema } = await createPolicyDb());
		await addPasswordPolicy(db, PP_A, { min_length: 8, require_number: true });
		await addPasswordPolicy(db, PP_B, { min_length: 12, require_uppercase: true });
		await addPasswordPolicy(db, PP_DEFAULT, { min_length: 20 });
	});

	afterEach(async () => {
		await db.destroy();
	});

	const rules = async (target: Parameters<typeof fetchPasswordRules>[0]) =>
		fetchPasswordRules(target, { knex: db, schema: await schema() });

	test('nothing assigned anywhere: no rules', async () => {
		expect(await rules({ user: USER })).toBeNull();
	});

	test('a policy linked to the user directly', async () => {
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { user: USER });
		expect(await rules({ user: USER })).toMatchObject({ min_length: 8, require_number: true });
	});

	test('through the role and through the parent role, merged', async () => {
		await assign(db, POLICY_A, PP_A);
		await assign(db, POLICY_B, PP_B);
		await link(db, POLICY_A, { role: ROLE });
		await link(db, POLICY_B, { role: PARENT_ROLE });
		expect(await rules({ user: USER })).toMatchObject({
			min_length: 12,
			require_number: true,
			require_uppercase: true,
		});
	});

	test('the system default only when no access policy picks one (FR-013)', async () => {
		await setDefault(db, PP_DEFAULT);
		expect(await rules({ user: USER })).toMatchObject({ min_length: 20 });

		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { role: ROLE });
		expect(await rules({ user: USER })).toMatchObject({ min_length: 8 });
	});

	test('an access policy limited by IP still counts (clarify question 2)', async () => {
		await db('directus_policies')
			.update({ ip_access: JSON.stringify(['10.0.0.1']) })
			.where({ id: POLICY_A });
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { role: ROLE });
		expect(await rules({ user: USER })).toMatchObject({ min_length: 8 });
	});

	test('the public policy (no role, no user) does not count', async () => {
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, {});
		expect(await rules({ user: USER })).toBeNull();
	});

	test('not a local user: no rules; the provider of the payload wins', async () => {
		await setDefault(db, PP_DEFAULT);
		await db('directus_users').update({ provider: 'ldap' }).where({ id: USER });
		expect(await rules({ user: USER })).toBeNull();
		expect(await rules({ user: USER, provider: 'default' })).toMatchObject({ min_length: 20 });
		expect(await rules({ role: ROLE, provider: 'openid' })).toBeNull();
	});

	test('status does not matter', async () => {
		await setDefault(db, PP_DEFAULT);
		await db('directus_users').update({ status: 'suspended' }).where({ id: USER });
		expect(await rules({ user: USER })).not.toBeNull();
	});

	test('an assignment to a missing password policy is ignored', async () => {
		await assign(db, POLICY_A, 'e0000000-0000-4000-8000-0000000000ff');
		await link(db, POLICY_A, { role: ROLE });
		await setDefault(db, PP_DEFAULT);
		expect(await rules({ user: USER })).toMatchObject({ min_length: 20 });
	});

	test('a user being created: the role and the policies of the payload', async () => {
		await assign(db, POLICY_A, PP_A);
		await assign(db, POLICY_B, PP_B);
		await link(db, POLICY_A, { role: ROLE });
		expect(await rules({ role: ROLE })).toMatchObject({ min_length: 8 });
		expect(await rules({ role: null, policies: [POLICY_B] })).toMatchObject({ min_length: 12 });
	});

	test('a role in the payload replaces the stored role', async () => {
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { role: ROLE });
		expect(await rules({ user: USER, role: null })).toBeNull();
	});

	test('the settings regex is not in patterns (D-219.1)', async () => {
		await db('directus_settings').update({ auth_password_policy: '/^.{8,}$/' });
		expect(await rules({ user: USER })).toBeNull();

		await db('backoffice_password_policies').update({ regex: '^\\S+$' }).where({ id: PP_DEFAULT });
		await setDefault(db, PP_DEFAULT);
		expect((await rules({ user: USER }))?.patterns).toEqual(['^\\S+$']);
	});

	test('a database without the 035 tables: no rules', async () => {
		const own = await schema();
		delete (own.collections as Record<string, unknown>)['backoffice_password_policies'];
		expect(await fetchPasswordRules({ user: USER }, { knex: db, schema: own })).toBeNull();
	});
});

// Spec 038 (FR-001, FR-004, SC-009, research R3): the lockout rule of a user. The system default always joins the
// merge, unlike the eight password rules above.
describe('fetchLockoutRule', () => {
	let db: Knex;
	let schema: () => Promise<SchemaOverview>;

	beforeEach(async () => {
		({ db, schema } = await createPolicyDb());
	});

	afterEach(async () => {
		await db.destroy();
	});

	const rule = async (target: Parameters<typeof fetchLockoutRule>[0] = { user: USER }) =>
		fetchLockoutRule(target, { knex: db, schema: await schema() });

	type Pair = [attempts: number | null, minutes: number | null];

	test.each<{ name: string; a?: Pair; b?: Pair; def?: Pair; expected: { attempts: number; minutes: number } | null }>([
		{ name: 'no policy anywhere', expected: null },
		{ name: 'policies without a lockout rule', a: [null, null], def: [null, null], expected: null },
		{ name: 'only the default has one', def: [3, 60], expected: { attempts: 3, minutes: 60 } },
		{ name: 'access policy and default: fewest attempts, longest minutes', a: [2, 10], def: [3, 60], expected: { attempts: 2, minutes: 60 } },
		{ name: 'access policy without a rule: the default still applies (FR-004)', a: [null, null], def: [3, 60], expected: { attempts: 3, minutes: 60 } },
		{ name: 'two access policies', a: [5, 30], b: [3, 10], expected: { attempts: 3, minutes: 30 } },
		{ name: 'a row with one column only does not take part', a: [2, null], b: [null, 90], def: [4, 20], expected: { attempts: 4, minutes: 20 } },
		{ name: '0 is like empty', a: [0, 0], def: [0, 60], expected: null },
	])('$name', async ({ a, b, def, expected }) => {
		const add = async (id: string, [lockout_attempts, lockout_minutes]: Pair) =>
			addPasswordPolicy(db, id, { lockout_attempts, lockout_minutes });

		if (a) {
			await add(PP_A, a);
			await assign(db, POLICY_A, PP_A);
			await link(db, POLICY_A, { role: ROLE });
		}

		if (b) {
			await add(PP_B, b);
			await assign(db, POLICY_B, PP_B);
			await link(db, POLICY_B, { role: PARENT_ROLE });
		}

		if (def) {
			await add(PP_DEFAULT, def);
			await setDefault(db, PP_DEFAULT);
		}

		expect(await rule()).toEqual(expected);
	});

	test('not a local user: no rule; a database without the 038 columns: no rule', async () => {
		await addPasswordPolicy(db, PP_DEFAULT, { lockout_attempts: 3, lockout_minutes: 60 });
		await setDefault(db, PP_DEFAULT);

		expect(await rule({ user: USER, role: ROLE, provider: 'ldap' })).toBeNull();
		expect(await rule({ user: USER, role: ROLE, provider: 'default' })).toEqual({ attempts: 3, minutes: 60 });

		const own = structuredClone(await schema());
		delete own.collections['backoffice_password_policies']!.fields['lockout_attempts'];
		expect(await fetchLockoutRule({ user: USER }, { knex: db, schema: own })).toBeNull();
	});
});

// Spec 038 (research R3): the split of the row reading must not cost fetchPasswordRules a query.
describe('fetchPasswordRules query count', () => {
	test('an assigned policy: users, roles tree, access, policies, password policies, settings', async () => {
		const { db, schema } = await createPolicyDb();
		await addPasswordPolicy(db, PP_A, { min_length: 8 });
		await addPasswordPolicy(db, PP_DEFAULT, { min_length: 20 });
		await assign(db, POLICY_A, PP_A);
		await link(db, POLICY_A, { role: ROLE });
		await setDefault(db, PP_DEFAULT);
		const overview = await schema();

		const queries: string[] = [];
		db.on('query', (q: { sql: string }) => queries.push(q.sql));
		expect(await fetchPasswordRules({ user: USER }, { knex: db, schema: overview })).toMatchObject({ min_length: 8 });

		// The default policy row is not read when an access policy picks one.
		expect(queries.filter((sql) => sql.includes('backoffice_password_policies'))).toHaveLength(1);
		expect(queries.filter((sql) => sql.includes('directus_settings'))).toHaveLength(1);
		await db.destroy();
	});
});
