// Backoffice (spec 035, FR-023..FR-028, FR-037, research R4, R14): the password history of local users, read and written
// with Knex only (the hash column must not go through the data services). A row is the exact argon2 string that was in
// directus_users.password, so "the current hash differs from the newest row" means "the password was set again" (argon2
// salts every hash). Checking a password only reads; rows are written after a successful save and when the app finds
// a password set elsewhere (DR app, CLI). At most 10 rows per user (clarify 2026-12-02 question 1).
import type { PrimaryKey, SchemaOverview } from '@backoffice/types';
import argon2 from 'argon2';
import type { Knex } from 'knex';
import { DEFAULT_AUTH_PROVIDER } from '../../constants.js';

export const HISTORY_TABLE = 'backoffice_password_history';
export const HISTORY_SIZE = 10;

export interface HistoryContext {
	knex: Knex;
	schema: SchemaOverview;
}

export interface HistoryRow {
	password: string;
	date_created: Date;
}

const available = (schema: SchemaOverview) => Boolean(schema.collections[HISTORY_TABLE]);

/**
 * The schema a data service of the history table works on (FR-026, owner 2026-12-02, T002 option A2): the hash column
 * is left out, so reading, filtering, grouping or aggregating it fails like an unknown field and exports, flows and
 * extensions never see it. A copy: the SchemaOverview shared with DR over Redis is never changed (a `conceal` special
 * in the shared schema would make it differ from the one DR builds).
 */
export function withoutHashColumn(schema: SchemaOverview): SchemaOverview {
	const collection = schema.collections[HISTORY_TABLE];
	if (!collection?.fields['password']) return schema;

	const { password: _hidden, ...fields } = collection.fields;
	return { ...schema, collections: { ...schema.collections, [HISTORY_TABLE]: { ...collection, fields } } };
}

/** Timestamps come back as Date (Postgres, MySQL), or as a UTC `YYYY-MM-DD HH:MM:SS` string or epoch number (SQLite). */
export function toDate(value: unknown): Date {
	if (value instanceof Date) return value;
	if (typeof value === 'number') return new Date(value);

	const text = String(value);
	return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(text)
		? new Date(text.replace(' ', 'T') + 'Z')
		: new Date(text);
}

/** The stored hash and provider of each user, read before a write so the replaced hash can be recorded after it. */
export async function readPasswords(
	users: PrimaryKey[],
	knex: Knex,
): Promise<Map<string, { password: string | null; provider: string | null }>> {
	const rows = users.length
		? await knex.select('id', 'password', 'provider').from('directus_users').whereIn('id', users)
		: [];

	return new Map(rows.map((r) => [String(r.id), { password: r.password ?? null, provider: r.provider ?? null }]));
}

async function newest(user: string, knex: Knex): Promise<HistoryRow | null> {
	const row = await knex
		.select('password', 'date_created')
		.from(HISTORY_TABLE)
		.where({ user })
		.orderBy('id', 'desc')
		.first();
	return row ? { password: row.password, date_created: toDate(row.date_created) } : null;
}

/** The newest history row of a user, or null. */
export async function lastRecorded(user: string, ctx: HistoryContext): Promise<HistoryRow | null> {
	return available(ctx.schema) ? newest(user, ctx.knex) : null;
}

async function insert(user: string, password: string, knex: Knex): Promise<void> {
	await knex.insert({ user, password, date_created: knex.fn.now() }).into(HISTORY_TABLE);
}

async function trim(user: string, knex: Knex): Promise<void> {
	const cut = await knex
		.select('id')
		.from(HISTORY_TABLE)
		.where({ user })
		.orderBy('id', 'desc')
		.offset(HISTORY_SIZE - 1)
		.first();

	if (cut) await knex(HISTORY_TABLE).where({ user }).andWhere('id', '<', cut.id).delete();
}

/**
 * Record the current hash of each local user when it is not the newest row yet. With `previous` (the hashes read before
 * a write), the replaced hash goes first, so the first change after 035 is installed still keeps the old password.
 */
export async function recordPasswords(
	users: PrimaryKey[],
	ctx: HistoryContext & { previous?: Map<string, { password: string | null }> },
): Promise<void> {
	if (!available(ctx.schema) || users.length === 0) return;

	const current = await readPasswords(users, ctx.knex);

	for (const [user, { password, provider }] of current) {
		if ((provider ?? DEFAULT_AUTH_PROVIDER) !== DEFAULT_AUTH_PROVIDER) continue;

		let latest = (await newest(user, ctx.knex))?.password ?? null;
		const before = ctx.previous?.get(user)?.password ?? null;

		if (before && before !== password && before !== latest) {
			await insert(user, before, ctx.knex);
			latest = before;
		}

		if (password && password !== latest) await insert(user, password, ctx.knex);

		await trim(user, ctx.knex);
	}
}

/**
 * Whether `password` is one of the `count` newest passwords of the user. The current hash always counts as the newest
 * one, recorded or not (FR-028). Reads only; verifies one hash at a time and stops at the first match.
 */
export async function reusedPassword(
	user: string,
	password: string,
	count: number,
	ctx: HistoryContext,
): Promise<boolean> {
	if (count <= 0) return false;

	const current =
		(await ctx.knex.select('password').from('directus_users').where({ id: user }).first())?.password ?? null;

	const rows: string[] = available(ctx.schema)
		? (
				await ctx.knex
					.select('password')
					.from(HISTORY_TABLE)
					.where({ user })
					.orderBy('id', 'desc')
					.limit(count + 1)
			).map((r) => r.password)
		: [];

	const hashes = [current, ...rows.filter((hash) => hash !== current)]
		.filter((h): h is string => Boolean(h))
		.slice(0, count);

	for (const hash of hashes) {
		try {
			if (await argon2.verify(hash, password)) return true;
		} catch {
			// Not an argon2 string (a row written by another tool): it cannot match.
		}
	}

	return false;
}

/** Delete the history of deleted users (no foreign key to directus_users, like backoffice_passkeys). */
export async function deleteHistory(users: PrimaryKey[], ctx: HistoryContext): Promise<void> {
	if (!available(ctx.schema) || users.length === 0) return;
	await ctx.knex(HISTORY_TABLE).whereIn('user', users).delete();
}
