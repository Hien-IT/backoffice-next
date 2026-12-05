// Backoffice (spec 037, D-221, T009 + T017 + T025): the named API tokens on the SQLite auth test database.
import { createHash } from 'node:crypto';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAuthDb } from '../../../test/directus-db.js';
import { up as upTokens } from '../../database/backoffice-migrations/20261205B-create-backoffice-tokens.js';
import { useLogger } from '../../logger/index.js';
import {
	createToken,
	deleteTokensOfUsers,
	findTokenUser,
	isNamedToken,
	listTokens,
	MAX_TOKENS,
	removeToken,
	renameToken,
} from './tokens.js';

vi.mock('../../logger/index.js', () => {
	const logger = { warn: vi.fn(), debug: vi.fn(), error: vi.fn(), info: vi.fn() };
	return { useLogger: () => logger };
});

const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const ROLE = 'a0000000-0000-4000-8000-000000000001';
const TABLE = 'backoffice_tokens';

let db: Knex;
let queries: string[];

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
const rows = () => db(TABLE).select('*');
// Lets a fire-and-forget UPDATE settle.
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(async () => {
	db = await createAuthDb();
	await upTokens(db);
	await db('directus_users').insert([
		{ id: USER, email: 'user@example.com', provider: 'default', role: ROLE },
		{ id: OTHER, email: 'other@example.com', provider: 'ldap', role: null },
	]);
	queries = [];
	db.on('query', (q: { sql: string }) => queries.push(q.sql));
	vi.mocked(useLogger().warn).mockClear();
});

afterEach(async () => {
	await db.destroy();
});

describe('createToken', () => {
	test('a bo_ value of 46 base64url characters; only its sha256 and last 4 characters are stored', async () => {
		const created = await createToken(db, USER, { name: 'Nightly backup', expires: null });

		expect(created.token).toMatch(/^bo_[A-Za-z0-9_-]{43}$/);
		expect(created).toMatchObject({ name: 'Nightly backup', hint: created.token.slice(-4), expires: null, last_used: null });
		expect(Object.keys(created).sort()).toEqual(
			['date_created', 'expires', 'hint', 'id', 'last_used', 'name', 'token'].sort(),
		);

		const [row] = await rows();
		expect(row).toMatchObject({ id: created.id, user: USER, token_hash: sha256(created.token), hint: created.hint });
		expect(JSON.stringify(row)).not.toContain(created.token);
	});

	test('two tokens never share a value; expires is kept as given', async () => {
		const expires = inDays(30);
		const a = await createToken(db, USER, { name: 'a', expires });
		const b = await createToken(db, USER, { name: 'a', expires: null });

		expect(a.token).not.toBe(b.token);
		expect(a.expires).toBe(expires.toISOString());
	});

	test(`${MAX_TOKENS} tokens (expired ones count): the next one is a 400 and nothing is written`, async () => {
		for (let i = 0; i < MAX_TOKENS; i++) {
			await createToken(db, USER, { name: `t${i}`, expires: i === 0 ? inDays(1) : null });
		}

		await db(TABLE).where({ name: 't0' }).update({ expires: inDays(-1) });

		const error = await createToken(db, USER, { name: 'one more', expires: null }).catch((e) => e);
		expect(error).toBeInstanceOf(InvalidPayloadError);
		expect(error.extensions.reason).toBe('A user can have at most 20 API tokens');
		expect(await rows()).toHaveLength(MAX_TOKENS);

		// The limit is per user.
		await expect(createToken(db, OTHER, { name: 'other', expires: null })).resolves.toBeTruthy();
	});
});

describe('listTokens', () => {
	test('only the tokens of the user, latest first, expired ones too; no value and no hash', async () => {
		const first = await createToken(db, USER, { name: 'first', expires: inDays(1) });
		await db(TABLE).where({ id: first.id }).update({ date_created: new Date(Date.now() - 60_000), expires: inDays(-1) });
		const second = await createToken(db, USER, { name: 'second', expires: null });
		await createToken(db, OTHER, { name: 'other', expires: null });

		const list = await listTokens(db, USER);

		expect(list.map((t) => t.id)).toEqual([second.id, first.id]);
		expect(list[1]!.expires).toBe(new Date(Date.parse(list[1]!.expires!)).toISOString());
		expect(JSON.stringify(list)).not.toContain('token');
		expect(JSON.stringify(list)).not.toContain(sha256(second.token));
	});
});

describe('renameToken and removeToken', () => {
	test('rename changes only the name', async () => {
		const created = await createToken(db, USER, { name: 'old', expires: inDays(7) });
		const [before] = await rows();

		const renamed = await renameToken(db, USER, created.id, 'new');

		expect(renamed).toMatchObject({ id: created.id, name: 'new', expires: created.expires });
		expect(await rows()).toEqual([{ ...before, name: 'new' }]);
	});

	test('remove deletes the row', async () => {
		const created = await createToken(db, USER, { name: 'gone', expires: null });

		await removeToken(db, USER, created.id);

		expect(await rows()).toEqual([]);
	});

	test('the id of another user, an unknown id and a malformed id: 403 and nothing changes', async () => {
		const other = await createToken(db, OTHER, { name: 'other', expires: null });
		const before = await rows();

		for (const id of [other.id, 'd0000000-0000-4000-8000-000000000099', 'not-a-uuid']) {
			await expect(renameToken(db, USER, id, 'x')).rejects.toBeInstanceOf(ForbiddenError);
			await expect(removeToken(db, USER, id)).rejects.toBeInstanceOf(ForbiddenError);
		}

		expect(await rows()).toEqual(before);
	});
});

describe('findTokenUser', () => {
	test('no bo_ prefix: undefined without a query', async () => {
		expect(await findTokenUser(db, 'some-static-token')).toBeUndefined();
		expect(queries).toEqual([]);
	});

	test('a live token of an active user: its user and role (any provider)', async () => {
		const own = await createToken(db, USER, { name: 'a', expires: inDays(1) });
		const ldap = await createToken(db, OTHER, { name: 'b', expires: null });

		expect(await findTokenUser(db, own.token)).toEqual({ id: USER, role: ROLE });
		expect(await findTokenUser(db, ldap.token)).toEqual({ id: OTHER, role: null });
	});

	test('unknown, expired, of a user not active or of a user that no longer exists: undefined', async () => {
		const expired = await createToken(db, USER, { name: 'a', expires: inDays(1) });
		await db(TABLE).where({ id: expired.id }).update({ expires: new Date(Date.now() - 1000) });
		const suspended = await createToken(db, OTHER, { name: 'b', expires: null });
		await db('directus_users').where({ id: OTHER }).update({ status: 'suspended' });
		const orphan = await createToken(db, 'd0000000-0000-4000-8000-000000000099', { name: 'c', expires: null });

		for (const token of ['bo_unknown', expired.token, suspended.token, orphan.token]) {
			expect(await findTokenUser(db, token)).toBeUndefined();
		}

		// Active again: the token works again.
		await db('directus_users').where({ id: OTHER }).update({ status: 'active' });
		expect(await findTokenUser(db, suspended.token)).toEqual({ id: OTHER, role: null });
	});

	test('last_used: written when empty or older than 60 s, not again within 60 s', async () => {
		const created = await createToken(db, USER, { name: 'a', expires: null });
		const updates = () => queries.filter((sql) => sql.startsWith('update')).length;

		await findTokenUser(db, created.token);
		await settle();
		expect(updates()).toBe(1);
		const [{ last_used: first }] = await db(TABLE).select('last_used');
		expect(first).toBeTruthy();

		await findTokenUser(db, created.token);
		await settle();
		expect(updates()).toBe(1);

		await db(TABLE).update({ last_used: new Date(Date.now() - 61_000) });
		queries = [];
		await findTokenUser(db, created.token);
		await settle();
		expect(updates()).toBe(1);
	});

	test('a failed last_used write still authenticates and logs a warning without the token', async () => {
		const created = await createToken(db, USER, { name: 'a', expires: null });
		await db.raw(
			`create trigger read_only before update on ${TABLE} begin select raise(abort, 'read-only replica'); end`,
		);

		expect(await findTokenUser(db, created.token)).toEqual({ id: USER, role: ROLE });
		await settle();

		const warn = vi.mocked(useLogger().warn);
		expect(warn).toHaveBeenCalledTimes(1);
		expect(JSON.stringify(warn.mock.calls)).not.toContain(created.token);
	});
});

describe('isNamedToken', () => {
	test('true for a stored value; false for a bo_ value not stored, another value or none (no query)', async () => {
		const created = await createToken(db, USER, { name: 'a', expires: null });

		expect(await isNamedToken(db, created.token)).toBe(true);
		expect(await isNamedToken(db, 'bo_a-static-token-with-the-same-prefix')).toBe(false);

		queries = [];
		expect(await isNamedToken(db, 'static-token')).toBe(false);
		expect(await isNamedToken(db, null)).toBe(false);
		expect(queries).toEqual([]);
	});
});

describe('deleteTokensOfUsers', () => {
	test('deletes the rows of the given users only; no error without the table', async () => {
		await createToken(db, USER, { name: 'a', expires: null });
		await createToken(db, OTHER, { name: 'b', expires: null });

		await deleteTokensOfUsers(db, [USER]);
		expect((await rows()).map((r) => r.user)).toEqual([OTHER]);

		await db.schema.dropTable(TABLE);
		await expect(deleteTokensOfUsers(db, [OTHER])).resolves.toBeUndefined();
	});
});
