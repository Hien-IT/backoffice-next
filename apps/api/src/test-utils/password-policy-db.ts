// Backoffice (spec 035): the auth test database with the 035 migration, and the helpers the password-policy tests share.
import { createInspector } from '@backoffice/schema';
import type { SchemaOverview } from '@backoffice/types';
import argon2 from 'argon2';
import type { Knex } from 'knex';
import { createAuthDb } from '../../test/directus-db.js';
import { up as upPasswordChangeRequired } from '../database/backoffice-migrations/20261201A-add-password-change-required.js';
import { up as upPasswordPolicies } from '../database/backoffice-migrations/20261202A-create-password-policies.js';
import { up as upLoginLockout } from '../database/backoffice-migrations/20261205C-add-login-lockout.js';
import { getDatabaseSchema } from '../schema/get-database-schema.js';

export const ROLE = 'a0000000-0000-4000-8000-000000000001';
export const PARENT_ROLE = 'a0000000-0000-4000-8000-000000000002';
export const POLICY_A = 'b0000000-0000-4000-8000-000000000001';
export const POLICY_B = 'b0000000-0000-4000-8000-000000000002';
export const USER = 'd0000000-0000-4000-8000-000000000001';
export const PP_A = 'e0000000-0000-4000-8000-000000000001';
export const PP_B = 'e0000000-0000-4000-8000-000000000002';
export const PP_DEFAULT = 'e0000000-0000-4000-8000-000000000003';

export async function createPolicyDb(): Promise<{ db: Knex; schema: () => Promise<SchemaOverview> }> {
	const db = await createAuthDb();
	await upPasswordChangeRequired(db);
	await upPasswordPolicies(db);
	await upLoginLockout(db);

	await db.insert({ id: 1 }).into('directus_settings');
	await db
		.insert([
			{ id: PARENT_ROLE, name: 'Parent' },
			{ id: ROLE, name: 'Role', parent: PARENT_ROLE },
		])
		.into('directus_roles');
	await db
		.insert([
			{ id: POLICY_A, name: 'A' },
			{ id: POLICY_B, name: 'B' },
		])
		.into('directus_policies');
	await db
		.insert({ id: USER, email: 'user@example.com', role: ROLE, password: await argon2.hash('Current-1!') })
		.into('directus_users');

	return { db, schema: () => getDatabaseSchema(db, createInspector(db)) };
}

export async function addPasswordPolicy(db: Knex, id: string, rules: Record<string, unknown>): Promise<void> {
	await db.insert({ id, name: `policy ${id.slice(-4)}`, ...rules }).into('backoffice_password_policies');
}

export async function link(db: Knex, policy: string, to: { role?: string; user?: string }): Promise<void> {
	await db
		.insert({ id: crypto.randomUUID(), policy, role: to.role ?? null, user: to.user ?? null })
		.into('directus_access');
}

export async function assign(db: Knex, policy: string, passwordPolicy: string | null): Promise<void> {
	await db('directus_policies').update({ bo_password_policy: passwordPolicy }).where({ id: policy });
}

export async function setDefault(db: Knex, passwordPolicy: string | null): Promise<void> {
	await db('directus_settings').update({ bo_password_policy: passwordPolicy });
}

/** Move every history row of a user `days` days into the past. */
export async function ageHistory(db: Knex, user: string, days: number): Promise<void> {
	const past = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
	await db('backoffice_password_history')
		.update({ date_created: past.toISOString().replace('T', ' ').slice(0, 19) })
		.where({ user });
}
