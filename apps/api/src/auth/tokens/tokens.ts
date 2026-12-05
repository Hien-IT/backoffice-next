// Backoffice (spec 037, D-221, research R2..R6): the named API tokens of a user (table backoffice_tokens, migration
// 20261205B). A value is `bo_` + 32 random bytes in base64url (46 characters): long enough that a sha256 lookup is safe
// (no slow hash needed, no guessing), and the prefix lets the DR static-token path skip this table. Only the sha256 hex
// and the last 4 characters are stored; the value leaves the server once, in the answer of createToken. No activity, no
// revision, no event (clarify 2026-12-05).
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { useLogger } from '../../logger/index.js';
import { isValidUuid } from '../../utils/is-valid-uuid.js';
import { toIso } from '../sessions/sessions.js';

export const TABLE = 'backoffice_tokens';
export const PREFIX = 'bo_';
export const MAX_TOKENS = 20;
/** last_used is written at most once per token in this time (clarify 2026-12-05, second round). */
const LAST_USED_INTERVAL_MS = 60_000;

export interface ApiToken {
	id: string;
	name: string;
	hint: string;
	expires: string | null;
	date_created: string;
	last_used: string | null;
}

export interface TokenInput {
	name: string;
	expires: Date | null;
}

const COLUMNS = ['id', 'name', 'hint', 'expires', 'date_created', 'last_used'];

const hash = (token: string): string => createHash('sha256').update(token).digest('hex');

const toToken = (row: Record<string, unknown>): ApiToken => ({
	id: String(row['id']),
	name: String(row['name']),
	hint: String(row['hint']),
	expires: toIso(row['expires']),
	date_created: toIso(row['date_created'])!,
	last_used: toIso(row['last_used']),
});

const time = (value: unknown): number => Date.parse(toIso(value)!);

/** Every token of the user, expired ones too (kept until deleted), latest first. */
export async function listTokens(knex: Knex, user: string): Promise<ApiToken[]> {
	const rows = await knex.select(COLUMNS).from(TABLE).where({ user }).orderBy('date_created', 'desc');
	return rows.map(toToken);
}

/** A new token of the user with its value, which is returned here only. 400 past MAX_TOKENS (expired ones count). */
export async function createToken(knex: Knex, user: string, input: TokenInput): Promise<ApiToken & { token: string }> {
	// shortcut: count then insert without a lock, so two creates at once can exceed the limit by one (research R6,
	// approved 2026-12-05); add a lock if the limit becomes a hard constraint.
	const counted = await knex(TABLE).where({ user }).count({ count: '*' }).first();

	if (Number(counted?.['count'] ?? 0) >= MAX_TOKENS) {
		throw new InvalidPayloadError({ reason: `A user can have at most ${MAX_TOKENS} API tokens` });
	}

	const token = PREFIX + randomBytes(32).toString('base64url');

	const row = {
		id: randomUUID(),
		user,
		name: input.name,
		token_hash: hash(token),
		hint: token.slice(-4),
		// Set here, not by the column default: millisecond order on every vendor and the clock expires is checked on.
		date_created: new Date(),
		expires: input.expires,
		last_used: null,
	};

	await knex(TABLE).insert(row);

	return { ...toToken(row), token };
}

/** The same 403 for an unknown id, a malformed one or one of another user (FR-025). */
async function updateOwn(knex: Knex, user: string, id: string, change: (query: Knex.QueryBuilder) => Promise<number>) {
	// A malformed id would be a 500 on a uuid column (Postgres).
	if (!isValidUuid(id) || (await change(knex(TABLE).where({ id, user }))) === 0) throw new ForbiddenError();
}

/** Changes only the name (expires and the value cannot change, FR-012). */
export async function renameToken(knex: Knex, user: string, id: string, name: string): Promise<ApiToken> {
	await updateOwn(knex, user, id, (query) => query.update({ name }));
	return toToken(await knex.select(COLUMNS).from(TABLE).where({ id }).first());
}

export async function removeToken(knex: Knex, user: string, id: string): Promise<void> {
	await updateOwn(knex, user, id, (query) => query.delete());
}

/**
 * The user of a live named token of an active user, else undefined (the caller answers 401 like a wrong token,
 * FR-015). Values without the prefix are not looked up. Records last_used without waiting (FR-017).
 */
export async function findTokenUser(knex: Knex, token: string): Promise<{ id: string; role: string | null } | undefined> {
	if (!token.startsWith(PREFIX)) return undefined;

	const row = await knex
		.select('t.id as token_id', 't.expires', 't.last_used', 'u.id', 'u.role')
		.from({ t: TABLE })
		.join({ u: 'directus_users' }, 'u.id', 't.user')
		.where({ 't.token_hash': hash(token), 'u.status': 'active' })
		.first();

	if (!row) return undefined;

	const now = Date.now();

	// Compared here, not in SQL: one rule for every vendor's timestamp type and time zone.
	if (row.expires !== null && row.expires !== undefined && time(row.expires) <= now) return undefined;

	if (row.last_used === null || row.last_used === undefined || now - time(row.last_used) >= LAST_USED_INTERVAL_MS) {
		knex(TABLE)
			.where({ id: row.token_id })
			.update({ last_used: new Date(now) })
			.catch((error: unknown) => useLogger().warn(error, `Could not record the last use of API token ${row.token_id}`));
	}

	return { id: row.id, role: row.role ?? null };
}

/** True when the value is a stored named token (a DR static token with the same prefix is not, research R4). */
export async function isNamedToken(knex: Knex, token: string | null | undefined): Promise<boolean> {
	if (!token?.startsWith(PREFIX)) return false;
	return Boolean(await knex.select('id').from(TABLE).where({ token_hash: hash(token) }).first());
}

/** Deletes the tokens of deleted users (no foreign key to directus_users, like backoffice_passkeys; FR-028). */
export async function deleteTokensOfUsers(knex: Knex, users: readonly (string | number)[]): Promise<void> {
	if (await knex.schema.hasTable(TABLE)) await knex(TABLE).whereIn('user', users).delete();
}
