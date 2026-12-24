// Backoffice (spec 032, D-214, contracts/api.md): environment sync. The target reads the config of a source Backoffice
// (URL + static admin token, or an export file of the source since D-214.2; nothing stored), compares it with its own
// and applies the rows the admin ticked.
import { ForbiddenError, InvalidPayloadError, InvalidQueryError, ServiceUnavailableError } from '@backoffice/errors';
import type { AbstractServiceOptions, Accountability, SchemaOverview, Snapshot } from '@backoffice/types';
import type { Knex } from 'knex';
import { DIRECTUS_COMPAT_VERSION } from '../constants.js';
import getDatabase, { getDatabaseClient } from '../database/index.js';
import { checkMigrations } from '../database/validate-migrations.js';
import { useLock } from '../lock/index.js';
import { useLogger } from '../logger/index.js';
import { getSchema } from '../schema/get-database-schema.js';
import { afterCommit, applySchema, assertCallerAdmin, writeRows } from '../sync/apply.js';
import { diffStates, hashStates, optionFolder } from '../sync/diff.js';
import { narrowSnapshot } from '../sync/scope.js';
import { fetchInfo, fetchState, filterState, normalizeUrl, notAnExport, parseFile } from '../sync/source.js';
import { readState } from '../sync/state.js';
import {
	GROUP_KEYS,
	type GroupKey,
	type SyncInfo,
	type SyncResult,
	type SyncRow,
	type SyncState,
} from '../sync/types.js';
import { transaction } from '../utils/transaction.js';
import { validateSnapshot } from '../utils/validate-snapshot.js';
import { BACKOFFICE_VERSION } from '../version.js';

/** The source is either called (`url` + `token`) or read from an export file (`file`, D-214.2). */
export interface SyncRequest {
	url?: string;
	token?: string;
	file?: unknown;
	groups?: GroupKey[];
}

export interface SyncApplyRequest extends SyncRequest {
	hash: string;
	selected: string[];
}

export interface SyncDiff {
	hash: string;
	source: SyncInfo;
	groups: GroupKey[];
	rows: SyncRow[];
	/** D-214.3 (FR-052): the collections the data model group was compared for, when the file holds a part of it. */
	schema_scope?: string[];
}

/** `?groups=a,b` or a body list; empty means every group, an unknown name is a 400. */
export function parseGroups(raw: unknown): GroupKey[] {
	if (raw === undefined || raw === null || raw === '') return [...GROUP_KEYS];
	const list = Array.isArray(raw)
		? raw.map(String)
		: String(raw)
				.split(',')
				.map((g) => g.trim())
				.filter(Boolean);
	const unknown = list.filter((g) => !(GROUP_KEYS as readonly string[]).includes(g));
	if (unknown.length > 0) throw new InvalidQueryError({ reason: `Unknown sync group "${unknown[0]}"` });
	return GROUP_KEYS.filter((g) => list.includes(g));
}

/** D-214.3: `?collections=a,b` narrows the data model group of an export; absent means all of it. */
export function parseCollections(raw: unknown, groups: readonly GroupKey[]): string[] | undefined {
	if (raw === undefined) return undefined;
	const names = (Array.isArray(raw) ? raw.map(String) : String(raw).split(',')).map((c) => c.trim()).filter(Boolean);
	if (names.length === 0) throw new InvalidQueryError({ reason: '"collections" must name at least one collection' });
	if (!groups.includes('schema')) throw new InvalidQueryError({ reason: '"collections" needs the "schema" group' });
	return [...new Set(names)].sort();
}

/** Refuses before any config is read when the two instances do not run the same version and migrations (FR-005). */
export function compareInfo(source: SyncInfo, target: SyncInfo, groups: readonly GroupKey[]): void {
	if (source.backoffice !== target.backoffice) {
		throw new InvalidPayloadError({
			reason: `Version mismatch: source Backoffice ${source.backoffice}, target ${target.backoffice}`,
		});
	}

	if (source.directus !== target.directus) {
		throw new InvalidPayloadError({
			reason: `Version mismatch: source Directus ${source.directus}, target ${target.directus}`,
		});
	}

	const differ = (a: string[], b: string[]) =>
		a.filter((v) => !b.includes(v)).length + b.filter((v) => !a.includes(v)).length;
	const count =
		differ(source.migrations.directus, target.migrations.directus) +
		differ(source.migrations.backoffice, target.migrations.backoffice);

	if (count > 0) throw new InvalidPayloadError({ reason: `Migration mismatch: ${count} differ` });

	// Clarify 5: only the data model needs the same vendor (the snapshot check); the other groups run.
	if (groups.includes('schema') && source.vendor !== target.vendor) {
		throw new InvalidPayloadError({
			reason: `Data model cannot be compared between ${source.vendor} and ${target.vendor}`,
		});
	}
}

/**
 * The ticked rows, checked on the server whatever the page did (FR-020): known, tickable, with every dependency that
 * still needs applying, and a delete with every row deleted along. Returns them in comparison order.
 */
export function validateSelection(rows: SyncRow[], selected: string[]): SyncRow[] {
	const byId = new Map(rows.map((row) => [row.id, row]));
	const ticked = new Set(selected);

	for (const id of ticked) {
		const row = byId.get(id);
		if (!row) throw new InvalidPayloadError({ reason: `Unknown row "${id}"` });

		if (!row.selectable || row.state === 'same') {
			throw new InvalidPayloadError({ reason: `Row "${id}" cannot be applied: ${row.reason ?? 'same'}` });
		}

		const missing = row.depends.find((dep) => !ticked.has(dep));
		if (missing) throw new InvalidPayloadError({ reason: `Row "${id}" needs "${missing}"` });

		if (row.state === 'target_only') {
			const along = row.cascade.find((child) => !ticked.has(child));
			if (along) throw new InvalidPayloadError({ reason: `Deleting "${id}" also deletes "${along}"` });
		}
	}

	return rows.filter((row) => ticked.has(row.id));
}

const busy = () => new ServiceUnavailableError({ service: 'sync', reason: 'Another sync is being applied' });

/** Set while this process applies; with Redis the lock is the exclusion between instances (FR-026, research R6). */
let applying = false;

/** The answer of POST /backoffice/sync/diff: a `same` row carries no values. */
const slim = (row: SyncRow): SyncRow => {
	if (row.state !== 'same') return row;
	const { source: _s, target: _t, changes: _c, ...rest } = row;
	return rest;
};

export class BackofficeSyncService {
	knex: Knex;
	accountability: Accountability | null;
	schema: SchemaOverview;

	constructor(options: AbstractServiceOptions) {
		this.knex = options.knex ?? getDatabase();
		this.accountability = options.accountability ?? null;
		this.schema = options.schema;
	}

	private assertAdmin(): void {
		if (this.accountability?.admin !== true) throw new ForbiddenError();
	}

	private context() {
		return { knex: this.knex, schema: this.schema, accountability: this.accountability };
	}

	async info(): Promise<SyncInfo> {
		this.assertAdmin();
		const { completed, boCompleted } = await checkMigrations(this.knex);

		return {
			backoffice: BACKOFFICE_VERSION,
			directus: DIRECTUS_COMPAT_VERSION,
			vendor: getDatabaseClient(this.knex),
			migrations: { directus: completed, backoffice: boCompleted },
		};
	}

	async state(groups: GroupKey[], collections?: string[]): Promise<{ info: SyncInfo; state: SyncState }> {
		this.assertAdmin();
		return { info: await this.info(), state: await readState(groups, this.context(), collections) };
	}

	/** Reads both sides and compares them; shared by diff and apply (apply calls it again under the lock, FR-022). */
	async compare(request: SyncRequest): Promise<SyncDiff & { sourceState: SyncState; targetState: SyncState }> {
		this.assertAdmin();
		const groups = parseGroups(request.groups);
		const fromFile = request.file !== undefined;
		let source: SyncInfo;
		let sourceState: SyncState;

		if (fromFile) {
			const file = parseFile(request.file);
			source = file.info;
			compareInfo(source, await this.info(), groups);

			// A group the file lacks would read as empty and offer every target row for deletion.
			// D-214.3: the data model group is there under either key.
			const missing = groups.find(
				(group) => file.state[group] === undefined && !(group === 'schema' && file.state.schema_partial),
			);
			if (missing) throw new InvalidPayloadError({ reason: `The file has no "${missing}" group` });

			sourceState = filterState(file.state, groups, this.schema);
		} else {
			const base = normalizeUrl(request.url!);
			source = await fetchInfo(base, request.token!);
			compareInfo(source, await this.info(), groups);
			sourceState = await fetchState(base, request.token!, groups, this.schema);
		}

		// D-214.3 (FR-049): a partial export is compared as a data model of its collections only.
		let scope: string[] | undefined;

		if (sourceState.schema_partial) {
			const { schema_partial, ...rest } = sourceState;
			const { scope: names, ...snapshot } = schema_partial;
			scope = names;
			sourceState = { ...rest, schema: snapshot };
		}

		if (sourceState.schema) {
			try {
				validateSnapshot({ ...sourceState.schema, systemFields: [] } as Snapshot);
			} catch {
				if (fromFile) throw notAnExport();
				throw new ServiceUnavailableError({ service: 'sync', reason: 'The source returned an unexpected response' });
			}
		}

		let targetState = await readState(groups, this.context());
		const atTarget = new Set(targetState.schema?.collections.map((c) => c.collection));
		// The target narrowed like the export, so nothing outside the scope is a row or part of the hash (FR-053).
		if (scope && targetState.schema) {
			targetState = { ...targetState, schema: narrowSnapshot(targetState.schema, scope) };
		}

		const targetRefs = await this.targetRefs(sourceState);
		const rows = diffStates(sourceState, targetState, groups, {
			schema: this.schema,
			targetRefs,
			sameVendor: source.vendor === getDatabaseClient(this.knex),
			...(scope ? { scope: { names: new Set(scope), atTarget } } : {}),
		});
		await this.addImpact(rows);

		return {
			hash: hashStates(sourceState, targetState, groups),
			source,
			groups,
			rows,
			...(scope ? { schema_scope: scope } : {}),
			sourceState,
			targetState,
		};
	}

	async diff(request: SyncRequest): Promise<SyncDiff> {
		const { hash, source, groups, rows, schema_scope } = await this.compare(request);
		return { hash, source, groups, rows: rows.map(slim), ...(schema_scope ? { schema_scope } : {}) };
	}

	/**
	 * Applies the ticked rows: under the lock, both sides are read again and the hash checked (FR-022), then one
	 * transaction writes the data model and the rows and checks the caller is still admin; after the commit the caches,
	 * reloads and index jobs run once (research R4, R5, R6, R10).
	 */
	async apply(request: SyncApplyRequest): Promise<SyncResult> {
		this.assertAdmin();
		if (applying) throw busy();
		applying = true;

		try {
			return await useLock().usingLock('backoffice-sync-apply', () => this.applyLocked(request));
		} catch (error) {
			// Redlock gives up after its retries (about 5 s) while another instance holds the lock.
			if ((error as { name?: string } | null)?.name === 'ExecutionError') throw busy();
			throw error;
		} finally {
			applying = false;
		}
	}

	private async applyLocked(request: SyncApplyRequest): Promise<SyncResult> {
		const compared = await this.compare(request);

		// shortcut: applyDiff reads the parent folder of a new collection in the snapshot it is given, and the narrowed
		// one lacks folders outside the scope; lifted in wave 2 (T098), which gives it the whole target data model.
		if (compared.schema_scope) {
			throw new InvalidPayloadError({ reason: 'A partial data model export cannot be applied yet' });
		}

		if (compared.hash !== request.hash) {
			throw new InvalidPayloadError({ reason: 'The comparison is out of date, compare again' });
		}

		const rows = validateSelection(compared.rows, request.selected);
		const accountability = this.accountability!;
		const written = new Set<GroupKey>();
		const counts: Pick<SyncResult, 'created' | 'updated' | 'deleted' | 'deletedLabels'> = {
			created: {},
			updated: {},
			deleted: {},
			deletedLabels: [],
		};

		await transaction(this.knex, async (trx) => {
			let schema = this.schema;
			const schemaRows = rows.filter((r) => r.group === 'schema');

			if (compared.sourceState.schema && compared.targetState.schema) {
				const wrote = await applySchema(
					trx,
					schemaRows,
					{ ...compared.sourceState.schema, systemFields: [] } as Snapshot,
					{ ...compared.targetState.schema, systemFields: [] } as Snapshot,
					schema,
				);

				if (wrote) {
					written.add('schema');
					schema = await getSchema({ database: trx, bypassCache: true });

					for (const row of schemaRows) {
						const map =
							row.state === 'source_only' ? counts.created : row.state === 'changed' ? counts.updated : counts.deleted;
						map.schema = (map.schema ?? 0) + 1;
						if (row.state === 'target_only') counts.deletedLabels.push(row.label);
					}
				}
			}

			const ctx = { knex: trx, schema, accountability };
			const rest = await writeRows(
				rows.filter((r) => r.group !== 'schema' && r.group !== 'indexes'),
				ctx,
			);

			for (const key of ['created', 'updated', 'deleted'] as const) {
				for (const [group, n] of Object.entries(rest[key]) as [GroupKey, number][]) {
					counts[key][group] = (counts[key][group] ?? 0) + n;
					written.add(group);
				}
			}

			counts.deletedLabels.push(...rest.deletedLabels);
			await assertCallerAdmin(ctx);
		});

		const indexRows = rows.filter((r) => r.group === 'indexes');
		if (indexRows.length > 0) written.add('indexes');

		const schema = written.has('schema') ? await getSchema({ database: this.knex, bypassCache: true }) : this.schema;
		const after = await afterCommit(written, indexRows, { knex: this.knex, schema, accountability });

		for (const row of indexRows) {
			const map = row.state === 'source_only' ? counts.created : counts.deleted;
			map.indexes = (map.indexes ?? 0) + 1;
		}

		const total = (map: Partial<Record<GroupKey, number>>) => Object.values(map).reduce((a, b) => a + (b ?? 0), 0);
		useLogger().info(
			`Environment sync applied: ${total(counts.created)} created, ${total(counts.updated)} updated, ${total(counts.deleted)} deleted`,
		);

		return { ...counts, ...after };
	}

	/** Files, folders and roles at the target that settings fields and field options of the source point at (clarify 2). */
	private async targetRefs({ settings, schema, endpoints }: SyncState) {
		const refs = {
			files: new Set<string>(),
			folders: new Set<string>(),
			roles: new Set<string>(),
			passwordPolicies: new Set<string>(),
			policies: new Set<string>(),
		};

		// Spec 042 (FR-059): the access policies the source endpoints list.
		const listed = [...new Set((endpoints ?? []).flatMap((e) => (e['policies'] as string[] | undefined) ?? []))];

		if (listed.length > 0) {
			for (const { id } of await this.knex.select('id').from('directus_policies').whereIn('id', listed)) {
				refs.policies.add(String(id));
			}
		}

		// Upload folders in the field options of the source schema (FR-020).
		const folders = [...new Set(((schema as Snapshot | undefined)?.fields ?? []).map(optionFolder))].filter(
			(id): id is string => id !== null,
		);

		if (folders.length > 0) {
			for (const { id } of await this.knex.select('id').from('directus_folders').whereIn('id', folders)) {
				refs.folders.add(String(id));
			}
		}

		if (!settings) return refs;

		// Spec 035 (FR-055): the system default password policy (no relation row).
		const passwordPolicy = settings['bo_password_policy'];

		if (typeof passwordPolicy === 'string' && this.schema.collections['backoffice_password_policies']) {
			const found = await this.knex
				.select('id')
				.from('backoffice_password_policies')
				.where('id', passwordPolicy)
				.first();
			if (found) refs.passwordPolicies.add(passwordPolicy);
		}

		const tables = { directus_files: refs.files, directus_folders: refs.folders, directus_roles: refs.roles } as const;

		for (const relation of this.schema.relations.filter((r) => r.collection === 'directus_settings')) {
			const value = settings[relation.field];
			const set = tables[relation.related_collection as keyof typeof tables];
			if (typeof value !== 'string' || !set) continue;

			const found = await this.knex.select('id').from(relation.related_collection!).where('id', value).first();
			if (found) set.add(value);
		}

		return refs;
	}

	/** What a delete takes with it, for the confirm dialog (FR-021). */
	private async addImpact(rows: SyncRow[]): Promise<void> {
		const count = async (table: string, where?: Record<string, unknown>) => {
			const query = this.knex(table).count({ count: '*' });
			const result = await (where ? query.where(where) : query).first();
			return Number(result?.['count'] ?? 0);
		};

		for (const row of rows) {
			if (row.state !== 'target_only') continue;
			const id = row.target?.['id'];

			if (row.kind === 'collection' && this.schema.collections[row.key]) row.impact = { items: await count(row.key) };
			if (row.kind === 'role') row.impact = { users: await count('directus_users', { role: id }) };
			if (row.kind === 'policy') row.impact = { permissions: await count('directus_permissions', { policy: id }) };
			if (row.kind === 'folder') row.impact = { files: await count('directus_files', { folder: id }) };
		}
	}
}
