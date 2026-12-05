// Backoffice (spec 035, FR-001..FR-006, FR-010, D-218, research R6): the rows of backoffice_password_policies. Written
// like a system collection (activity, revisions) by admins only (the controller checks); the engine runs as admin
// because no permission row covers this table. Deleting a password policy nulls its assignments on the settings and
// on every access policy in the same transaction (FR-010).
import { RecordNotUniqueError } from '@backoffice/errors';
import type { AbstractServiceOptions, Item, MutationOptions, PrimaryKey, SchemaOverview } from '@backoffice/types';
import { FailedValidationError, type FailedValidationErrorExtensions } from '@backoffice/validation';
import { InvalidPayloadError, type BackofficeError } from '@backoffice/errors';
import { ASSIGNMENT, POLICIES_TABLE } from '../auth/password-policy/rules.js';
import { compilePattern } from '../auth/password-policy/check.js';
import { transaction } from '../utils/transaction.js';
import { ItemsService } from './items.service.js';

export const TABLE = POLICIES_TABLE;

const BOOLEANS = ['require_uppercase', 'require_lowercase', 'require_number', 'require_special'];
const RANGES: Record<string, number> = {
	min_length: 128,
	expiry_days: 3650,
	min_age_days: 365,
	history_count: 10,
	// Spec 038 (FR-002): a lockout rule needs both; 0 and null mean no rule.
	lockout_attempts: 100,
	lockout_minutes: 1440,
};
const FIELDS = ['id', 'name', 'regex', ...BOOLEANS, ...Object.keys(RANGES)];

export class BackofficePasswordPoliciesService extends ItemsService {
	constructor(options: AbstractServiceOptions) {
		const caller = options.accountability ?? null;

		super(TABLE, {
			...options,
			accountability: caller ? { ...caller, admin: true } : null,
			schema: withSpecials(options.schema),
		});
	}

	override async createOne(data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey> {
		const payload = await this.validate(data, null);
		return super.createOne(payload, opts);
	}

	override async updateMany(keys: PrimaryKey[], data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey[]> {
		if ('id' in data) throw new InvalidPayloadError({ reason: `"id" can't be changed` });

		for (const key of keys) await this.validate(data, key);

		return super.updateMany(keys, normalize(data), opts);
	}

	override async deleteMany(keys: PrimaryKey[], opts?: MutationOptions): Promise<PrimaryKey[]> {
		if (keys.length === 0) return keys;

		return transaction(this.knex, async (trx) => {
			for (const table of ['directus_settings', 'directus_policies']) {
				if (this.schema.collections[table]?.fields[ASSIGNMENT]) {
					await trx(table)
						.update({ [ASSIGNMENT]: null })
						.whereIn(ASSIGNMENT, keys);
				}
			}

			const service = new ItemsService(TABLE, { knex: trx, schema: this.schema, accountability: this.accountability });
			return service.deleteMany(keys, opts);
		});
	}

	/**
	 * FR-004: one error per wrong field, the name unique after trimming, min age below expiry when both are on; spec 038:
	 * the two lockout rules together or not at all.
	 */
	private async validate(data: Partial<Item>, key: PrimaryKey | null): Promise<Partial<Item>> {
		const unknown = Object.keys(data).filter((field) => !FIELDS.includes(field));
		if (unknown.length > 0) throw new InvalidPayloadError({ reason: `Unknown field "${unknown[0]}"` });

		const payload = normalize(data);
		const errors: BackofficeError<unknown>[] = [];
		const fail = (extensions: Omit<FailedValidationErrorExtensions, 'path'>) =>
			errors.push(new FailedValidationError({ path: [], ...extensions }));

		if (key === null || 'name' in payload) {
			if (typeof payload['name'] !== 'string' || payload['name'] === '') fail({ field: 'name', type: 'required' });
		}

		for (const [field, max] of Object.entries(RANGES)) {
			const value = payload[field];
			if (value === null || value === undefined) continue;

			if (!Number.isInteger(value) || value < 0) fail({ field, type: 'gte', valid: 0 });
			else if (value > max) fail({ field, type: 'lte', valid: max });
		}

		if (typeof payload['regex'] === 'string' && payload['regex'] !== '') {
			try {
				compilePattern(payload['regex']);
			} catch {
				fail({ field: 'regex', type: 'regex' });
			}
		}

		const stored = key === null ? {} : ((await this.knex.select('*').from(TABLE).where({ id: key }).first()) ?? {});
		const merged = { ...stored, ...payload };
		const minAge = Number(merged['min_age_days']) || 0;
		const expiry = Number(merged['expiry_days']) || 0;

		if (minAge > 0 && expiry > 0 && minAge >= expiry) fail({ field: 'min_age_days', type: 'lt', valid: expiry });

		// Given = not null, empty or 0; a value out of range is given and already has its own error above.
		const attempts = Boolean(Number(merged['lockout_attempts']));
		const minutes = Boolean(Number(merged['lockout_minutes']));

		if (attempts !== minutes) fail({ field: attempts ? 'lockout_minutes' : 'lockout_attempts', type: 'required' });

		if (errors.length > 0) throw errors;

		if (typeof payload['name'] === 'string') {
			const same = this.knex.select('id').from(TABLE).where({ name: payload['name'] });
			if (key !== null) same.whereNot({ id: key });

			if ((await same).length > 0) {
				throw new RecordNotUniqueError({ collection: TABLE, field: 'name', value: payload['name'] });
			}
		}

		return payload;
	}
}

/** Trim the name; empty strings of the number and regex fields mean off (null). */
function normalize(data: Partial<Item>): Partial<Item> {
	const payload: Partial<Item> = { ...data };

	if (typeof payload['name'] === 'string') payload['name'] = payload['name'].trim();
	if (payload['regex'] === '') payload['regex'] = null;

	for (const field of Object.keys(RANGES)) {
		if (payload[field] === '') payload[field] = null;
		if (typeof payload[field] === 'string' && /^\d+$/.test(payload[field])) payload[field] = Number(payload[field]);
	}

	return payload;
}

/**
 * The SchemaOverview shared with DR has no `special` for this table (no directus_fields rows): uuid ids and boolean
 * casts on a copy, so the shared object is never changed (like withCasts of backoffice-permissions.service.ts).
 */
export function withSpecials(schema: SchemaOverview): SchemaOverview {
	const collection = schema.collections[TABLE];
	if (!collection) return schema;

	const fields = { ...collection.fields };

	if (fields['id']) fields['id'] = { ...fields['id'], special: ['uuid'] };

	for (const name of BOOLEANS) {
		if (fields[name]) fields[name] = { ...fields[name], special: ['cast-boolean'] };
	}

	return { ...schema, collections: { ...schema.collections, [TABLE]: { ...collection, fields } } };
}
