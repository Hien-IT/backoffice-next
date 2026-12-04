// Backoffice (spec 036, D-220, T007 + T012): the sessions of a user on the SQLite auth test database.
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createAuthDb } from '../../../test/directus-db.js';
import { up as upPasskeys } from '../../database/backoffice-migrations/20261101A-create-backoffice-passkeys.js';
import { listSessions, revokeOtherSessions, revokeSession, sessionId, toIso } from './sessions.js';

const USER = 'd0000000-0000-4000-8000-000000000001';
const OTHER = 'd0000000-0000-4000-8000-000000000002';
const SHARE = 'e0000000-0000-4000-8000-000000000001';

let db: Knex;

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000);

beforeEach(async () => {
	db = await createAuthDb();
	await upPasskeys(db);
	await db('directus_users').insert([
		{ id: USER, email: 'user@example.com' },
		{ id: OTHER, email: 'other@example.com' },
	]);
});

afterEach(async () => {
	await db.destroy();
});

const add = (token: string, over: Record<string, unknown> = {}) =>
	db('directus_sessions').insert({ token, user: USER, expires: inHours(1), ...over });

const tokens = async () => (await db('directus_sessions').select('token').orderBy('token')).map((r) => r.token);

describe('sessionId', () => {
	test('sha256 hex of the token, one per token', () => {
		expect(sessionId('a')).toMatch(/^[0-9a-f]{64}$/);
		expect(sessionId('a')).toBe('ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb');
		expect(sessionId('b')).not.toBe(sessionId('a'));
	});
});

describe('toIso', () => {
	const at = '2026-12-05T08:00:00.000Z';
	const ms = Date.parse(at);

	test.each([
		['Date', new Date(at)],
		['epoch number (SQLite)', ms],
		['epoch string', String(ms)],
		['ISO string', at],
		['SQLite UTC string', '2026-12-05 08:00:00'],
	])('%s', (_, value) => {
		expect(toIso(value)).toBe(at);
	});

	test('null stays null', () => {
		expect(toIso(null)).toBeNull();
		expect(toIso(undefined)).toBeNull();
	});
});

describe('listSessions', () => {
	test('only live rows of the user without share or next_token; no token in the answer', async () => {
		await add('mine', { ip: '10.0.0.1', user_agent: 'UA', origin: 'https://bo.test', bo_passkey: true });
		await add('expired', { expires: inHours(-1) });
		await add('old', { next_token: 'mine', expires: inHours(0.001) });
		await add('share', { share: SHARE, user: null });
		await add('other', { user: OTHER });

		const list = await listSessions(db, USER, null);

		expect(list).toHaveLength(1);
		expect(Object.keys(list[0]!).sort()).toEqual(
			['current', 'date_created', 'expires', 'id', 'ip', 'last_used', 'origin', 'passkey', 'user_agent'].sort(),
		);
		expect(list[0]).toMatchObject({
			id: sessionId('mine'),
			ip: '10.0.0.1',
			user_agent: 'UA',
			origin: 'https://bo.test',
			passkey: true,
			current: false,
			date_created: null,
			last_used: null,
		});
		expect(JSON.stringify(list)).not.toMatch(/"mine"|"old"/);
	});

	test('dates as ISO strings, passkey as a boolean', async () => {
		const at = new Date('2026-12-05T08:00:00.000Z');
		await add('a', { bo_date_created: at, bo_last_used: at, bo_passkey: 1 });
		await add('b', { bo_passkey: 0 });

		const list = await listSessions(db, USER, null);
		const a = list.find((s) => s.id === sessionId('a'))!;

		expect(a).toMatchObject({ date_created: at.toISOString(), last_used: at.toISOString(), passkey: true });
		expect(new Date(a.expires).getTime()).toBeGreaterThan(Date.now());
		expect(list.find((s) => s.id === sessionId('b'))!.passkey).toBe(false);
	});

	test('current: the last row of the chain from the session in use, first; then expires descending', async () => {
		await add('later', { expires: inHours(5) });
		await add('sooner', { expires: inHours(2) });
		await add('c');
		await add('b', { next_token: 'c' });
		await add('a', { next_token: 'b' });

		for (const session of ['a', 'b', 'c']) {
			const list = await listSessions(db, USER, session);
			expect(list.map((s) => [s.id, s.current])).toEqual([
				[sessionId('c'), true],
				[sessionId('later'), false],
				[sessionId('sooner'), false],
			]);
		}

		expect((await listSessions(db, USER, null)).every((s) => !s.current)).toBe(true);
	});
});

describe('revokeSession', () => {
	test('removes the row and every older row of its chain, nothing else', async () => {
		await add('c');
		await add('b', { next_token: 'c' });
		await add('a', { next_token: 'b' });
		await add('keep');
		await add('other', { user: OTHER });
		await add('share', { share: SHARE, user: null });

		await expect(revokeSession(db, USER, sessionId('c'), 'keep')).resolves.toBe(3);
		expect(await tokens()).toEqual(['keep', 'other', 'share']);
	});

	test.each([
		['unknown id', () => 'f'.repeat(64)],
		['id of another user', () => sessionId('other')],
		['id of an expired row', () => sessionId('expired')],
		['id of an older row still in its grace period', () => sessionId('old')],
		['id of a share session', () => sessionId('share')],
	])('%s: 403, nothing removed', async (_, id) => {
		await add('mine');
		await add('old', { next_token: 'mine' });
		await add('expired', { expires: inHours(-1) });
		await add('other', { user: OTHER });
		await add('share', { share: SHARE, user: null });
		const before = await tokens();

		await expect(revokeSession(db, USER, id(), null)).rejects.toBeInstanceOf(ForbiddenError);
		expect(await tokens()).toEqual(before);
	});

	test.each(['b', 'a'])('the session in use (caller on row %s of its chain): 400, nothing removed', async (session) => {
		await add('b');
		await add('a', { next_token: 'b' });

		await expect(revokeSession(db, USER, sessionId('b'), session)).rejects.toBeInstanceOf(InvalidPayloadError);
		expect(await tokens()).toEqual(['a', 'b']);
	});
});

describe('revokeOtherSessions', () => {
	test.each(['c', 'a'])('keeps the whole chain of the session in use (caller on %s)', async (session) => {
		await add('c');
		await add('b', { next_token: 'c' });
		await add('a', { next_token: 'b' });
		await add('x');
		await add('y', { next_token: 'x' });
		await add('other', { user: OTHER });
		await add('share', { share: SHARE, user: null });

		await revokeOtherSessions(db, USER, session);

		expect(await tokens()).toEqual(['a', 'b', 'c', 'other', 'share']);
	});

	test('no session in use: every session of the user; share and other users kept', async () => {
		await add('a');
		await add('b');
		await add('other', { user: OTHER });
		await add('share', { share: SHARE, user: null });

		await expect(revokeOtherSessions(db, USER, null)).resolves.toBe(2);
		expect(await tokens()).toEqual(['other', 'share']);
	});
});
