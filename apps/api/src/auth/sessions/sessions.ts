// Backoffice (spec 036, D-220, research R3..R6): the sign-in sessions of a user (rows of directus_sessions) for the
// Sessions card. A session is the last row of its next_token chain: a cookie refresh inserts a new row and keeps the
// old one alive for SESSION_REFRESH_GRACE_PERIOD with next_token set, and repeated refreshes in that time make chains
// a → b → c, every row of which still signs in (verify-session-jwt does not follow next_token). So a revoke removes the
// whole chain. The token is the primary key and a secret: the public id is its sha256, computed at read time, and it
// changes at each refresh. No activity, no event, no provider logout (clarify 2026-12-05), like DR's clearUserSessions.
import { createHash } from 'node:crypto';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { toDate } from '../password-policy/history.js';

export interface Session {
	id: string;
	ip: string | null;
	user_agent: string | null;
	origin: string | null;
	expires: string;
	date_created: string | null;
	last_used: string | null;
	passkey: boolean;
	current: boolean;
}

interface Row {
	token: string;
	next_token: string | null;
	ip: string | null;
	user_agent: string | null;
	origin: string | null;
	expires: unknown;
	bo_date_created: unknown;
	bo_last_used: unknown;
	bo_passkey: unknown;
}

export const sessionId = (token: string): string => createHash('sha256').update(token).digest('hex');

/** A timestamp as an ISO string; SQLite also gives epoch numbers (sometimes as strings) and `YYYY-MM-DD HH:MM:SS`. */
export function toIso(value: unknown): string | null {
	if (value === null || value === undefined) return null;
	return toDate(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value).toISOString();
}

/** The live rows of the user, share sessions left out. */
const rowsOf = (knex: Knex, user: string): Promise<Row[]> =>
	knex
		.select(
			'token',
			'next_token',
			'ip',
			'user_agent',
			'origin',
			'expires',
			'bo_date_created',
			'bo_last_used',
			'bo_passkey',
		)
		.from('directus_sessions')
		.where({ user })
		.whereNull('share')
		.andWhere('expires', '>=', new Date());

/** The token of the last row of the chain that starts at `token`; null when `token` is not a live row of the user. */
function lastOf(rows: Row[], token: string | null | undefined): string | null {
	const byToken = new Map(rows.map((r) => [r.token, r]));
	let row = token ? byToken.get(token) : undefined;
	if (!row) return null;

	// rows.length bounds the walk, so a cycle in hand-edited data cannot loop forever.
	for (let i = 0; i < rows.length && row.next_token && byToken.has(row.next_token); i++)
		row = byToken.get(row.next_token)!;

	return row.token;
}

/** `last` and every row whose next_token chain reaches it. */
function chainOf(rows: Row[], last: string): Set<string> {
	const chain = new Set([last]);

	for (let grew = true; grew; ) {
		grew = false;

		for (const row of rows) {
			if (row.next_token && chain.has(row.next_token) && !chain.has(row.token)) {
				chain.add(row.token);
				grew = true;
			}
		}
	}

	return chain;
}

/** The sessions of the user: the one in use (if any) first, then by expiry, latest first. */
export async function listSessions(
	knex: Knex,
	user: string,
	currentSession: string | null | undefined,
): Promise<Session[]> {
	const rows = await rowsOf(knex, user);
	const current = lastOf(rows, currentSession);

	return rows
		.filter((r) => !r.next_token)
		.map((r) => ({
			id: sessionId(r.token),
			ip: r.ip ?? null,
			user_agent: r.user_agent ?? null,
			origin: r.origin ?? null,
			expires: toIso(r.expires)!,
			date_created: toIso(r.bo_date_created),
			last_used: toIso(r.bo_last_used),
			passkey: Boolean(r.bo_passkey),
			current: r.token === current,
		}))
		.sort((a, b) => Number(b.current) - Number(a.current) || Date.parse(b.expires) - Date.parse(a.expires));
}

// shortcut: a refresh that runs between the read and the DELETE can add a row after it, so that session lives on until
// the next revoke (research R4, accepted); a lock shared with the refresh would be needed to close it.

/** Removes one session (every row of its chain). 403 for an id not on the list, 400 for the session in use. */
export async function revokeSession(
	knex: Knex,
	user: string,
	id: string,
	currentSession: string | null | undefined,
): Promise<number> {
	const rows = await rowsOf(knex, user);
	const target = rows.find((r) => !r.next_token && sessionId(r.token) === id);

	// The same answer for an unknown id, another user's, an expired one or an old row of a refreshed session.
	if (!target) throw new ForbiddenError();

	if (target.token === lastOf(rows, currentSession)) {
		throw new InvalidPayloadError({ reason: 'The session in use cannot be revoked here, sign out instead' });
	}

	return knex('directus_sessions')
		.whereIn('token', [...chainOf(rows, target.token)])
		.delete();
}

/** Removes every session of the user but the one in use (every row of its chain); all of them without one. */
export async function revokeOtherSessions(
	knex: Knex,
	user: string,
	currentSession: string | null | undefined,
): Promise<number> {
	const rows = await rowsOf(knex, user);
	const current = lastOf(rows, currentSession);
	const keep = current ? [...chainOf(rows, current)] : [];

	const query = knex('directus_sessions').where({ user }).whereNull('share');
	if (keep.length) query.whereNotIn('token', keep);

	return query.delete();
}
