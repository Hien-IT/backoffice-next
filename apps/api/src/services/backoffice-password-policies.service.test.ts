// Backoffice (spec 035, T017 + T028, FR-001..FR-006, FR-010, FR-026): BackofficePasswordPoliciesService and the hidden
// hash column of the password history, on real SQLite tables.
import type { Accountability, SchemaOverview } from '@backoffice/types';
import type { Knex } from 'knex';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createPolicyDb, POLICY_A, PP_A, USER } from '../test-utils/password-policy-db.js';
import { recordPasswords } from '../auth/password-policy/history.js';
import { BackofficePasswordPoliciesService } from './backoffice-password-policies.service.js';
import { ItemsService } from './items.service.js';

const dataCache = { clear: vi.fn() };

vi.mock('../cache.js', () => ({
	getCache: () => ({ cache: dataCache, localSchemaCache: { get: async () => undefined, set: async () => undefined } }),
	clearSystemCache: vi.fn(),
	getCacheValue: vi.fn(),
	setCacheValue: vi.fn(),
}));

vi.mock('../logger/index.js', () => ({ useLogger: () => ({ warn: vi.fn(), trace: vi.fn(), error: vi.fn() }) }));

vi.mock('@backoffice/env', () => ({
	useEnv: () => ({
		MAX_BATCH_MUTATION: Infinity,
		CACHE_AUTO_PURGE: true,
		CACHE_AUTO_PURGE_IGNORE_LIST: ['directus_activity', 'directus_presets'],
	}),
}));

vi.mock('../database/index.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('../database/index.js')>();
	const getDatabase = () => db;

	return {
		...original,
		default: getDatabase,
		getDatabase,
		getDatabaseClient: (database?: Knex) => (database ? original.getDatabaseClient(database) : 'sqlite'),
	};
});

let db: Knex;
let schema: SchemaOverview;

const admin: Accountability = {
	user: USER,
	role: null,
	roles: [],
	admin: true,
	app: true,
	ip: '127.0.0.1',
} as Accountability;

beforeEach(async () => {
	const made = await createPolicyDb();
	db = made.db;
	schema = await made.schema();
});

afterEach(async () => {
	await db.destroy();
	vi.clearAllMocks();
});

const service = () => new BackofficePasswordPoliciesService({ knex: db, schema, accountability: admin });

const extensionsOf = async (promise: Promise<unknown>) => {
	try {
		await promise;
		return [];
	} catch (errors) {
		return (Array.isArray(errors) ? errors : [errors]).map((e: any) => ({ code: e.code, ...e.extensions }));
	}
};

describe('BackofficePasswordPoliciesService', () => {
	test('creates with a uuid v4 id and reads booleans as true/false', async () => {
		const id = await service().createOne({ name: ' PCI-DSS ', min_length: 12, require_uppercase: true });

		expect(String(id)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		expect(await service().readOne(id)).toMatchObject({
			name: 'PCI-DSS',
			min_length: 12,
			require_uppercase: true,
			require_lowercase: false,
		});
	});

	test('one error per wrong field', async () => {
		expect(
			await extensionsOf(
				service().createOne({
					name: '  ',
					min_length: -1,
					history_count: 11,
					expiry_days: 4000,
					min_age_days: 1.5,
					regex: '(',
				}),
			),
		).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'name', path: [], type: 'required' },
			{ code: 'FAILED_VALIDATION', field: 'min_length', path: [], type: 'gte', valid: 0 },
			{ code: 'FAILED_VALIDATION', field: 'expiry_days', path: [], type: 'lte', valid: 3650 },
			{ code: 'FAILED_VALIDATION', field: 'min_age_days', path: [], type: 'gte', valid: 0 },
			{ code: 'FAILED_VALIDATION', field: 'history_count', path: [], type: 'lte', valid: 10 },
			{ code: 'FAILED_VALIDATION', field: 'regex', path: [], type: 'regex' },
		]);
	});

	test('min age must stay below expiry, also when only one of them changes', async () => {
		expect(await extensionsOf(service().createOne({ name: 'A', expiry_days: 5, min_age_days: 5 }))).toContainEqual(
			expect.objectContaining({ field: 'min_age_days', type: 'lt', valid: 5 }),
		);

		const id = await service().createOne({ name: 'B', expiry_days: 10, min_age_days: 2 });
		expect(await extensionsOf(service().updateOne(id, { expiry_days: 2 }))).toContainEqual(
			expect.objectContaining({ field: 'min_age_days', type: 'lt', valid: 2 }),
		);
	});

	// Spec 038 (FR-002, research R7): the two lockout rules, 0 and empty mean no rule, one without the other is refused.
	test('lockout rules: ranges, and both or none', async () => {
		const id = await service().createOne({ name: 'L', lockout_attempts: 100, lockout_minutes: '1440' });
		expect(await service().readOne(id)).toMatchObject({ lockout_attempts: 100, lockout_minutes: 1440 });

		expect(
			await extensionsOf(service().createOne({ name: 'L2', lockout_attempts: 101, lockout_minutes: 1441 })),
		).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'lockout_attempts', path: [], type: 'lte', valid: 100 },
			{ code: 'FAILED_VALIDATION', field: 'lockout_minutes', path: [], type: 'lte', valid: 1440 },
		]);
		expect(await extensionsOf(service().createOne({ name: 'L3', lockout_attempts: -1, lockout_minutes: 1.5 }))).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'lockout_attempts', path: [], type: 'gte', valid: 0 },
			{ code: 'FAILED_VALIDATION', field: 'lockout_minutes', path: [], type: 'gte', valid: 0 },
		]);

		expect(await extensionsOf(service().createOne({ name: 'L4', lockout_attempts: 3 }))).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'lockout_minutes', path: [], type: 'required' },
		]);
		expect(await extensionsOf(service().createOne({ name: 'L5', lockout_attempts: 0, lockout_minutes: 10 }))).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'lockout_attempts', path: [], type: 'required' },
		]);
		// An update of one column is checked against the stored row.
		expect(await extensionsOf(service().updateOne(id, { lockout_minutes: null }))).toEqual([
			{ code: 'FAILED_VALIDATION', field: 'lockout_minutes', path: [], type: 'required' },
		]);

		await service().updateOne(id, { lockout_attempts: '', lockout_minutes: 0 });
		expect(await service().readOne(id)).toMatchObject({ lockout_attempts: null, lockout_minutes: 0 });
		await service().createOne({ name: 'L6', lockout_attempts: null, lockout_minutes: null });
	});

	test('a name already used (after trimming) is RECORD_NOT_UNIQUE; renaming a row to its own name is fine', async () => {
		const id = await service().createOne({ name: 'PCI-DSS' });

		expect(await extensionsOf(service().createOne({ name: 'PCI-DSS  ' }))).toEqual([
			expect.objectContaining({ code: 'RECORD_NOT_UNIQUE', field: 'name' }),
		]);
		await expect(service().updateOne(id, { name: 'PCI-DSS' })).resolves.toBe(id);
	});

	test('unknown fields and a changed id are refused', async () => {
		expect(await extensionsOf(service().createOne({ name: 'A', owner: 'x' }))).toEqual([
			expect.objectContaining({ code: 'INVALID_PAYLOAD' }),
		]);

		const id = await service().createOne({ name: 'A' });
		expect(await extensionsOf(service().updateOne(id, { id: 'other' }))).toEqual([
			expect.objectContaining({ code: 'INVALID_PAYLOAD' }),
		]);
	});

	test('delete nulls the assignments on the settings and every access policy (FR-010)', async () => {
		const id = await service().createOne({ name: 'A' });
		await db('directus_settings').update({ bo_password_policy: id });
		await db('directus_policies').update({ bo_password_policy: id }).where({ id: POLICY_A });

		await service().deleteOne(id);

		expect((await db('directus_settings').first()).bo_password_policy).toBeNull();
		expect((await db('directus_policies').where({ id: POLICY_A }).first()).bo_password_policy).toBeNull();
		expect(await db('backoffice_password_policies').where({ id })).toEqual([]);
	});

	test('create, update and delete are in the activity (FR-006)', async () => {
		const id = await service().createOne({ name: 'A' });
		await service().updateOne(id, { min_length: 8 });
		await service().deleteOne(id);

		const actions = (
			await db('directus_activity').where({ collection: 'backoffice_password_policies' }).orderBy('id')
		).map((r) => r.action);
		expect(actions).toEqual(['create', 'update', 'delete']);
	});

	test('the policy row an id of the 035 fixtures points at is readable', async () => {
		await db.insert({ id: PP_A, name: 'fixture' }).into('backoffice_password_policies');
		expect(await service().readOne(PP_A)).toMatchObject({ name: 'fixture' });
	});
});

describe('history hash column (FR-026, T002 option A2)', () => {
	const history = () => new ItemsService('backoffice_password_history', { knex: db, schema, accountability: admin });

	beforeEach(async () => {
		await recordPasswords([USER], { knex: db, schema });
	});

	test('a read with every field has no hash; the rows themselves are readable', async () => {
		const rows = await history().readByQuery({ fields: ['*'] });
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ user: USER });
		expect(rows[0]).not.toHaveProperty('password');
	});

	test('asking for, filtering, grouping or aggregating the hash fails', async () => {
		await expect(history().readByQuery({ fields: ['password'] })).rejects.toThrow();
		await expect(history().readByQuery({ filter: { password: { _starts_with: '$argon2' } } })).rejects.toThrow();
		await expect(history().readByQuery({ group: ['password'], aggregate: { count: ['*'] } })).rejects.toThrow();
		await expect(history().readByQuery({ aggregate: { max: ['password'] } })).rejects.toThrow();
	});

	test('the shared schema object keeps the column (only the service works on a copy)', () => {
		history();
		expect(schema.collections['backoffice_password_history']!.fields['password']).toBeDefined();
	});
});
