// Backoffice (spec 035, T006, FR-023..FR-028, research R4, R14): the password history.
import type { SchemaOverview } from '@backoffice/types';
import argon2 from 'argon2';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createPolicyDb, USER } from '../../test-utils/password-policy-db.js';
import {
	deleteHistory,
	HISTORY_TABLE,
	lastRecorded,
	readPasswords,
	recordPasswords,
	reusedPassword,
	toDate,
} from './history.js';

let db: Knex;
let schema: SchemaOverview;

beforeEach(async () => {
	const made = await createPolicyDb();
	db = made.db;
	schema = await made.schema();
});

afterEach(async () => {
	await db.destroy();
	vi.restoreAllMocks();
});

const rows = async (user = USER) =>
	(await db.select('password').from(HISTORY_TABLE).where({ user }).orderBy('id')).map((r) => r.password as string);

const setHash = (hash: string | null, user = USER) =>
	db('directus_users').update({ password: hash }).where({ id: user });

describe('recordPasswords', () => {
	test('records the current hash once; again only when it changed', async () => {
		await recordPasswords([USER], { knex: db, schema });
		await recordPasswords([USER], { knex: db, schema });
		expect(await rows()).toHaveLength(1);

		await setHash('$argon2id$new');
		await recordPasswords([USER], { knex: db, schema });
		expect((await rows()).at(-1)).toBe('$argon2id$new');
		expect(await rows()).toHaveLength(2);
	});

	test('no hash, or not a local user: nothing', async () => {
		await setHash(null);
		await recordPasswords([USER], { knex: db, schema });
		expect(await rows()).toEqual([]);

		await setHash('$argon2id$x');
		await db('directus_users').update({ provider: 'ldap' }).where({ id: USER });
		await recordPasswords([USER], { knex: db, schema });
		expect(await rows()).toEqual([]);
	});

	test('with previous: the replaced hash first, then the new one (first change after 035)', async () => {
		const previous = await readPasswords([USER], db);
		const old = previous.get(USER)!.password;
		await setHash('$argon2id$new');

		await recordPasswords([USER], { knex: db, schema, previous });

		expect(await rows()).toEqual([old, '$argon2id$new']);
	});

	test('keeps the 10 newest rows of the user and leaves other users alone', async () => {
		const other = 'd0000000-0000-4000-8000-000000000009';
		await db.insert({ id: other, email: 'o@example.com', password: '$argon2id$other' }).into('directus_users');
		await recordPasswords([other], { knex: db, schema });

		for (let i = 0; i < 15; i++) {
			await setHash(`$argon2id$${i}`);
			await recordPasswords([USER], { knex: db, schema });
		}

		expect(await rows()).toEqual(Array.from({ length: 10 }, (_, i) => `$argon2id$${i + 5}`));
		expect(await rows(other)).toEqual(['$argon2id$other']);
	});

	test('writes no activity or revision', async () => {
		await recordPasswords([USER], { knex: db, schema });
		expect(await db('directus_activity').count({ n: '*' }).first()).toMatchObject({ n: 0 });
		expect(await db('directus_revisions').count({ n: '*' }).first()).toMatchObject({ n: 0 });
	});
});

describe('reusedPassword', () => {
	test('the current hash counts first, recorded or not', async () => {
		expect(await reusedPassword(USER, 'Current-1!', 1, { knex: db, schema })).toBe(true);
		expect(await reusedPassword(USER, 'Other-2!', 1, { knex: db, schema })).toBe(false);
	});

	test('within the count only; stops at the first match; reads only', async () => {
		const hashes = await Promise.all(['P-0', 'P-1', 'P-2'].map((p) => argon2.hash(p)));

		for (const hash of hashes) {
			await setHash(hash);
			await recordPasswords([USER], { knex: db, schema });
		}

		const before = await rows();
		const verify = vi.spyOn(argon2, 'verify');

		expect(await reusedPassword(USER, 'P-2', 3, { knex: db, schema })).toBe(true);
		expect(verify).toHaveBeenCalledTimes(1);
		expect(await reusedPassword(USER, 'P-0', 3, { knex: db, schema })).toBe(true);
		expect(await reusedPassword(USER, 'P-0', 2, { knex: db, schema })).toBe(false);
		expect(await rows()).toEqual(before);
	});

	test('a row that is not an argon2 string never matches', async () => {
		await db.insert({ user: USER, password: 'plain' }).into(HISTORY_TABLE);
		expect(await reusedPassword(USER, 'plain', 5, { knex: db, schema })).toBe(false);
	});
});

describe('lastRecorded, deleteHistory, toDate', () => {
	test('newest row with its date; deleted with the user', async () => {
		expect(await lastRecorded(USER, { knex: db, schema })).toBeNull();
		await recordPasswords([USER], { knex: db, schema });

		const latest = await lastRecorded(USER, { knex: db, schema });
		expect(latest?.date_created).toBeInstanceOf(Date);
		expect(Math.abs(latest!.date_created.getTime() - Date.now())).toBeLessThan(60_000);

		await deleteHistory([USER], { knex: db, schema });
		expect(await rows()).toEqual([]);
	});

	test('toDate reads the forms vendors give back', () => {
		expect(toDate('2026-12-02 01:02:03').toISOString()).toBe('2026-12-02T01:02:03.000Z');
		expect(toDate(Date.UTC(2026, 11, 2)).toISOString()).toBe('2026-12-02T00:00:00.000Z');
		const now = new Date();
		expect(toDate(now)).toBe(now);
	});
});
