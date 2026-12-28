// Ported from directus/api/src/utils/get-schema.ts (getSchema with the in-memory cache, the shared
// `schemaCache--preparing` lock and the `schemaCache--done` bus message, and getDatabaseSchema). Relations are read
// by read-relations.ts (no ItemsService, feature 001).
import { useEnv } from '@backoffice/env';
import type { SchemaInspector } from '@backoffice/schema';
import { createInspector } from '@backoffice/schema';
import { systemCollectionRows } from '@backoffice/system-data';
import type { Filter, SchemaOverview } from '@backoffice/types';
import { parseJSON, toArray, toBoolean } from '@backoffice/utils';
import type { Knex } from 'knex';
import { mapValues } from 'lodash-es';
import { useBus } from '../bus/index.js';
import { getMemorySchemaCache, setMemorySchemaCache } from '../cache.js';
import { ALIAS_TYPES } from '../constants.js';
import getDatabase from '../database/index.js';
import { useLock } from '../lock/index.js';
import { useLogger } from '../logger/index.js';
import getDefaultValue from './get-default-value.js';
import { getSystemFieldRowsWithAuthProviders } from './get-field-system-rows.js';
import getLocalType from './get-local-type.js';
import { readRelations } from './read-relations.js';

export async function getSchema(
	options?: {
		database?: Knex;

		/**
		 * To bypass any cached schema if bypassCache is enabled.
		 * Used to ensure schema snapshot/apply is not using outdated schema
		 */
		bypassCache?: boolean;
	},
	attempt = 0,
): Promise<SchemaOverview> {
	const MAX_ATTEMPTS = 3;

	const env = useEnv();
	const logger = useLogger();

	if (options?.bypassCache || env['CACHE_SCHEMA'] === false) {
		const database = options?.database || getDatabase();
		const schemaInspector = createInspector(database);

		return await getDatabaseSchema(database, schemaInspector);
	}

	const cached = getMemorySchemaCache();

	if (cached) {
		return cached;
	}

	if (attempt >= MAX_ATTEMPTS) {
		throw new Error(`Failed to get Schema information: hit infinite loop`);
	}

	const lock = useLock();
	const bus = useBus();

	const lockKey = 'schemaCache--preparing';
	const messageKey = 'schemaCache--done';
	const processId = await lock.increment(lockKey);

	if (processId >= (env['CACHE_SCHEMA_MAX_ITERATIONS'] as number)) {
		await lock.delete(lockKey);
	}

	const currentProcessShouldHandleOperation = processId === 1;

	if (currentProcessShouldHandleOperation === false) {
		logger.trace('Schema cache is prepared in another process, waiting for result.');

		// Backoffice (DR 12 PR 28178): the timeout also ends the subscription; DR 11 leaves the listener on the bus until
		// the next message, and the timer running after a message.
		const subscription = new Promise<SchemaOverview>((resolve, reject) => {
			const timeout = setTimeout(() => {
				cleanup();
				reject();
			}, env['CACHE_SCHEMA_SYNC_TIMEOUT'] as number);

			bus.subscribe(messageKey, busListener).catch(reject);

			function busListener(options: { schema: SchemaOverview | null }) {
				cleanup();

				if (options.schema === null) {
					return reject();
				}

				try {
					setMemorySchemaCache(options.schema);
					resolve(options.schema);
				} catch (e) {
					reject(e);
				}
			}

			function cleanup() {
				clearTimeout(timeout);
				bus.unsubscribe(messageKey, busListener).catch(reject);
			}
		});

		return subscription.catch(() => getSchema(options, attempt + 1));
	}

	let schema: SchemaOverview | null = null;

	try {
		const database = options?.database || getDatabase();
		const schemaInspector = createInspector(database);

		schema = await getDatabaseSchema(database, schemaInspector);
		setMemorySchemaCache(schema);
		return schema;
	} finally {
		await bus.publish(messageKey, { schema });
		await lock.delete(lockKey);
	}
}

export async function getDatabaseSchema(database: Knex, schemaInspector: SchemaInspector): Promise<SchemaOverview> {
	const env = useEnv();
	const logger = useLogger();

	const result: SchemaOverview = {
		collections: {},
		relations: [],
	};

	const systemFieldRows = getSystemFieldRowsWithAuthProviders();

	const schemaOverview = await schemaInspector.overview();

	const collections = [
		...(await database
			.select('collection', 'singleton', 'note', 'sort_field', 'accountability')
			.from('directus_collections')),
		...systemCollectionRows,
	];

	for (const [collection, info] of Object.entries(schemaOverview)) {
		if (toArray(env['DB_EXCLUDE_TABLES']).includes(collection)) {
			logger.trace(`Collection "${collection}" is configured to be excluded and will be ignored`);
			continue;
		}

		if (!info.primary) {
			logger.warn(`Collection "${collection}" doesn't have a primary key column and will be ignored`);
			continue;
		}

		if (collection.includes(' ')) {
			logger.warn(`Collection "${collection}" has a space in the name and will be ignored`);
			continue;
		}

		const collectionMeta = collections.find((collectionMeta) => collectionMeta.collection === collection);

		result.collections[collection] = {
			collection,
			primary: info.primary,
			singleton: toBoolean(collectionMeta?.singleton),
			note: collectionMeta?.note || null,
			sortField: collectionMeta?.sort_field || null,
			accountability: collectionMeta ? collectionMeta.accountability : 'all',
			fields: mapValues(schemaOverview[collection]?.columns, (column) => {
				return {
					field: column.column_name,
					defaultValue: getDefaultValue(column) ?? null,
					nullable: column.is_nullable ?? true,
					generated: column.is_generated ?? false,
					type: getLocalType(column),
					dbType: column.data_type,
					precision: column.numeric_precision || null,
					scale: column.numeric_scale || null,
					special: [],
					note: null,
					validation: null,
					alias: false,
					searchable: true,
				};
			}),
		};
	}

	const fields = [
		...(await database
			.select<
				{
					id: number;
					collection: string;
					field: string;
					special: string;
					note: string | null;
					validation: string | Record<string, any> | null;
					searchable: boolean;
				}[]
			>('id', 'collection', 'field', 'special', 'note', 'validation', 'searchable')
			.from('directus_fields')),
		...systemFieldRows,
	].filter((field) => (field.special ? toArray(field.special) : []).includes('no-data') === false);

	for (const field of fields) {
		if (!result.collections[field.collection]) continue;

		const existing = result.collections[field.collection]?.fields[field.field];
		const column = schemaOverview[field.collection]?.columns[field.field];
		const special = field.special ? toArray(field.special) : [];

		if (ALIAS_TYPES.some((type) => special.includes(type)) === false && !existing) continue;

		const type = (existing && getLocalType(column, { special })) || 'alias';
		let validation = field.validation ?? null;

		if (validation && typeof validation === 'string') validation = parseJSON(validation);

		result.collections[field.collection]!.fields[field.field] = {
			field: field.field,
			defaultValue: existing?.defaultValue ?? null,
			nullable: existing?.nullable ?? true,
			generated: existing?.generated ?? false,
			type: type,
			dbType: existing?.dbType || null,
			precision: existing?.precision || null,
			scale: existing?.scale || null,
			special: special,
			note: field.note,
			alias: existing?.alias ?? true,
			validation: (validation as Filter) ?? null,
			searchable: toBoolean(field.searchable) ?? true,
		};
	}

	result.relations = await readRelations(database, schemaInspector);

	return result;
}
