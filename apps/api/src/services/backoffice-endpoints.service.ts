// Backoffice (spec 042, FR-001..FR-012, FR-027, FR-040..FR-048, D-237, research R3): the rows of
// backoffice_endpoints. Written like the other backoffice_* tables (activity, revisions; M-17) by admins only (the
// controller checks); the engine runs as admin because no permission row covers this table. The save-time checks live
// here so every writer (the routes, Environment Sync) goes through them. Every write clears the definitions of every
// replica (R5).
import { performance } from 'node:perf_hooks';
import {
	ForbiddenError,
	InvalidPayloadError,
	RecordNotUniqueError,
	ServiceUnavailableError,
	type BackofficeError,
} from '@backoffice/errors';
import type { AbstractServiceOptions, Item, MutationOptions, PrimaryKey, SchemaOverview } from '@backoffice/types';
import { FailedValidationError } from '@backoffice/validation';
import Joi from 'joi';
import type { Knex } from 'knex';
import { checkDefinition, type DefinitionInput } from '../custom-api/checks.js';
import { fromJson, reloadDefinitions, toEndpoint } from '../custom-api/definitions.js';
import { isSupportedVendor, type CustomApiVendor } from '../custom-api/enabled.js';
import { testRunError } from '../custom-api/errors.js';
import { readValues } from '../custom-api/params.js';
import { pathShape } from '../custom-api/path.js';
import { CustomApiRunError, runSelect, TEST_ROW_LIMIT } from '../custom-api/runner.js';
import { METHODS, PARAM_TYPES } from '../custom-api/types.js';
import { getCustomApiDatabase, getDatabaseClient } from '../database/index.js';
import { ItemsService } from './items.service.js';

export const TABLE = 'backoffice_endpoints';

const param = Joi.object({
	name: Joi.string().required(),
	in: Joi.string().valid('path', 'query', 'body').required(),
	type: Joi.string()
		.valid(...PARAM_TYPES)
		.required(),
	array: Joi.boolean().default(false),
	max_items: Joi.number().integer().min(1).allow(null).default(null),
	required: Joi.boolean().default(false),
	default: Joi.any().default(null),
	min: Joi.number().allow(null).default(null),
	max: Joi.number().allow(null).default(null),
	max_length: Joi.number().integer().min(1).allow(null).default(null),
});

const definition = Joi.object({
	name: Joi.string().trim().min(1).max(255),
	method: Joi.string().valid(...METHODS),
	path: Joi.string().max(255),
	status: Joi.string().valid('active', 'inactive'),
	params: Joi.array().items(param),
	sql: Joi.string().allow('', null),
	// Owner change 2026-12-21: the script of a POST or PATCH endpoint is in `sql`; the column stays, always null.
	steps: Joi.valid(null),
	policies: Joi.array().items(Joi.string().guid()).unique(),
	row_limit: Joi.number().integer(),
	timeout: Joi.number().integer(),
});

const DEFAULTS = { status: 'active', params: [], sql: null, steps: null, policies: [], row_limit: 100, timeout: 5 };

const testBody = Joi.object({
	sql: Joi.string().allow('').required(),
	params: Joi.array().items(param).default([]),
	values: Joi.object().unknown(true).default({}),
	timeout: Joi.number().integer().default(5),
});

export interface TestResult {
	rows: Record<string, unknown>[];
	duration_ms: number;
	error: null;
}

export class BackofficeEndpointsService extends ItemsService {
	readonly vendor: CustomApiVendor;
	private readonly caller: AbstractServiceOptions['accountability'];

	constructor(options: AbstractServiceOptions) {
		const caller = options.accountability ?? null;

		super(TABLE, {
			...options,
			accountability: caller ? { ...caller, admin: true } : null,
			schema: withSpecials(options.schema),
		});

		const client = getDatabaseClient(this.knex);
		if (!isSupportedVendor(client)) throw unsupported(client);
		this.vendor = client;
		this.caller = caller;
	}

	override async createOne(data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey> {
		const key = await super.createOne(await this.validate(data, null), opts);
		await reloadDefinitions();
		return key;
	}

	override async updateMany(keys: PrimaryKey[], data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey[]> {
		let payload: Partial<Item> = {};
		for (const key of keys) payload = await this.validate(data, key);

		const result = await super.updateMany(keys, payload, opts);
		await reloadDefinitions();
		return result;
	}

	override async deleteMany(keys: PrimaryKey[], opts?: MutationOptions): Promise<PrimaryKey[]> {
		const result = await super.deleteMany(keys, opts);
		await reloadDefinitions();
		return result;
	}

	/**
	 * FR-027, contracts/api.md: run the select being written, unsaved, as the admin calling, at most 20 rows. The SQL
	 * and parameters go through the save-time checks of a GET endpoint, the values through those of `/api/*`.
	 */
	async test(body: unknown): Promise<TestResult> {
		const { value, error } = testBody.validate(body ?? {});
		if (error) throw new InvalidPayloadError({ reason: error.message });

		// A test has no path: one is built from the path parameters, so only the SQL and parameter rules can fail.
		const path = '/test' + value.params.flatMap((p: any) => (p.in === 'path' ? [`/:${p.name}`] : [])).join('');
		const input = {
			method: 'GET',
			path,
			params: value.params,
			sql: value.sql,
			row_limit: TEST_ROW_LIMIT,
			timeout: value.timeout,
		};
		failOn(checkDefinition(input, this.vendor));

		const params = value.params.map((p: any) => ({ ...p, in: 'query', required: p.required || p.in === 'path' }));
		const values = readValues(params, { path: {}, query: value.values, body: undefined });

		const started = performance.now();

		try {
			const rows = await runSelect(getCustomApiDatabase(this.knex), this.vendor, {
				sql: value.sql,
				bindings: { ...values, current_user: this.caller?.user ?? null, current_role: this.caller?.role ?? null },
				limit: TEST_ROW_LIMIT,
				timeout: value.timeout,
			});

			return { rows, duration_ms: Math.round(performance.now() - started), error: null };
		} catch (err) {
			if (err instanceof CustomApiRunError) throw testRunError(err);
			throw err;
		}
	}

	/** The payload to write: shape (400 INVALID_PAYLOAD), then every save-time rule on the merged definition. */
	private async validate(data: Partial<Item>, key: PrimaryKey | null): Promise<Partial<Item>> {
		const { value, error } = definition.validate(data ?? {});
		if (error) throw new InvalidPayloadError({ reason: error.message });

		if (key === null) {
			for (const field of ['name', 'method', 'path']) {
				if (value[field] === undefined) throw new InvalidPayloadError({ reason: `"${field}" is required` });
			}
		}

		const stored = key === null ? DEFAULTS : await this.stored(key);
		const merged = { ...stored, ...value } as DefinitionInput & { status: string; policies: string[] };
		if (merged.sql === '') merged.sql = null;

		failOn(checkDefinition(merged, this.vendor));

		const shape = pathShape(merged.path);
		const others = this.knex.select('path', 'path_shape').from(TABLE).where({ method: merged.method });
		if (key !== null) others.whereNot({ id: key });

		const rows = await others;

		if (rows.some((row) => row.path === merged.path)) {
			throw new RecordNotUniqueError({ collection: TABLE, field: 'path', value: merged.path });
		}

		if (rows.some((row) => row.path_shape === shape)) failOn([{ field: 'path', type: 'custom_api_path_shape' }]);

		// Owner change 2026-12-21: steps of an older row go with the next save.
		const payload: Partial<Item> = { ...value, steps: null, path_shape: shape };
		if (key === null) Object.assign(payload, { ...DEFAULTS, ...value, path_shape: shape });
		if ('sql' in payload && payload['sql'] === '') payload['sql'] = null;

		return payload;
	}

	private async stored(key: PrimaryKey): Promise<Record<string, unknown>> {
		const row = await this.knex.select('*').from(TABLE).where({ id: key }).first();
		// An unknown key answers 403 like readOne of the other backoffice_* routes.
		if (!row) throw new ForbiddenError();
		return { ...toEndpoint(row) };
	}
}

/**
 * R11, FR-062: the ids of deleted access policies leave the `policies` list of every endpoint, in the caller's
 * transaction. Returns how many endpoints changed; the caller reloads the definitions after its commit. Databases without
 * the table (tests, a node before the 042 migration) have nothing to change.
 */
export async function removePolicies(knex: Knex, keys: PrimaryKey[]): Promise<number> {
	if (keys.length === 0 || !(await knex.schema.hasTable(TABLE))) return 0;

	const gone = new Set(keys.map(String));
	let changed = 0;

	for (const row of await knex.select('id', 'policies').from(TABLE)) {
		const policies = fromJson<string[]>(row.policies, []);
		const kept = policies.filter((id) => !gone.has(id));
		if (kept.length === policies.length) continue;

		await knex(TABLE)
			.update({ policies: JSON.stringify(kept) })
			.where({ id: row.id });
		changed++;
	}

	return changed;
}

function failOn(issues: { field: string; type: string; invalid?: string; statement?: number }[]): void {
	if (issues.length === 0) return;

	const errors: BackofficeError<unknown>[] = issues.map(
		({ field, type, invalid, statement }) =>
			new FailedValidationError({
				// Owner change 2026-12-21: the 1-based statement of a POST or PATCH script.
				path: statement === undefined ? [] : [statement],
				field,
				type: type as `custom_api_${string}`,
				...(invalid === undefined ? {} : { invalid }),
			}),
	);

	throw errors;
}

export function unsupported(client: string): BackofficeError<unknown> {
	return new ServiceUnavailableError({ service: 'custom-api', reason: `Custom APIs do not run on ${client}` });
}

/**
 * The SchemaOverview shared with DR has no `special` for this table (no directus_fields rows): uuid id, JSON casts and
 * the created/updated columns on a copy, so the shared object is never changed (like withSpecials of 035).
 */
export function withSpecials(schema: SchemaOverview): SchemaOverview {
	const collection = schema.collections[TABLE];
	if (!collection) return schema;

	const specials: Record<string, string[]> = {
		id: ['uuid'],
		params: ['cast-json'],
		steps: ['cast-json'],
		policies: ['cast-json'],
		date_created: ['date-created'],
		user_created: ['user-created'],
		date_updated: ['date-updated'],
		user_updated: ['user-updated'],
	};

	const fields = { ...collection.fields };

	for (const [name, special] of Object.entries(specials)) {
		if (fields[name]) fields[name] = { ...fields[name], special };
	}

	return { ...schema, collections: { ...schema.collections, [TABLE]: { ...collection, fields } } };
}
