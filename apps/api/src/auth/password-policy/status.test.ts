// Backoffice (spec 035, T007, FR-030..FR-035, FR-057, research R14): the password state of a user.
import type { SchemaOverview } from '@backoffice/types';
import type { Knex } from 'knex';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
	addPasswordPolicy,
	ageHistory,
	createPolicyDb,
	PP_DEFAULT,
	setDefault,
	USER,
} from '../../test-utils/password-policy-db.js';
import { recordPasswords } from './history.js';
import { passwordStatus } from './status.js';

let db: Knex;
let schema: SchemaOverview;

beforeEach(async () => {
	const made = await createPolicyDb();
	db = made.db;
	schema = await made.schema();
	await addPasswordPolicy(db, PP_DEFAULT, { expiry_days: 30, min_age_days: 2 });
	await setDefault(db, PP_DEFAULT);
});

afterEach(async () => {
	await db.destroy();
});

const status = () => passwordStatus(USER, { knex: db, schema });

test('not recorded yet: neither expired nor too young', async () => {
	expect(await status()).toMatchObject({ local: true, flag: false, expired: false, required: false, tooYoung: false });
});

test('just recorded: too young, not expired', async () => {
	await recordPasswords([USER], { knex: db, schema });
	expect(await status()).toMatchObject({ expired: false, tooYoung: true, required: false });
});

test('older than min age, younger than expiry: neither', async () => {
	await recordPasswords([USER], { knex: db, schema });
	await ageHistory(db, USER, 5);
	expect(await status()).toMatchObject({ expired: false, tooYoung: false });
});

test('older than expiry: expired and required', async () => {
	await recordPasswords([USER], { knex: db, schema });
	await ageHistory(db, USER, 31);
	expect(await status()).toMatchObject({ expired: true, required: true });
});

test('the newest row is another hash (set in the DR app): age unknown', async () => {
	await recordPasswords([USER], { knex: db, schema });
	await ageHistory(db, USER, 31);
	await db('directus_users').update({ password: '$argon2id$elsewhere' }).where({ id: USER });
	expect(await status()).toMatchObject({ expired: false, tooYoung: false });
});

test('no rule: never expired; no password: never expired', async () => {
	await recordPasswords([USER], { knex: db, schema });
	await ageHistory(db, USER, 31);
	await setDefault(db, null);
	expect(await status()).toMatchObject({ expired: false, rules: null });

	await setDefault(db, PP_DEFAULT);
	await db('directus_users').update({ password: null }).where({ id: USER });
	expect(await status()).toMatchObject({ expired: false });
});

test('the 034 flag as 1 or true is on; required follows it', async () => {
	await db('directus_users').update({ bo_password_change_required: 1 }).where({ id: USER });
	expect(await status()).toMatchObject({ flag: true, required: true });
});

test('not a local user: everything off', async () => {
	await db('directus_users').update({ provider: 'ldap', bo_password_change_required: true }).where({ id: USER });
	expect(await status()).toMatchObject({ local: false, flag: false, expired: false, required: false });
});
