// Backoffice (spec 042, FR-090, Principle IV, research R5): the active endpoints, kept per process as a copy of the
// shared table that can always be rebuilt. Every write clears it here and on the other replicas through the bus; a
// lost message keeps an old copy at most 60 s (G-8), as the first call after that reloads. A request keeps the
// definition it read when it started: the list is replaced, never changed in place.
import type { Knex } from 'knex';
import { parseJSON } from '@backoffice/utils';
import { useBus } from '../bus/index.js';
import { useLogger } from '../logger/index.js';
import { checkDefinition } from './checks.js';
import type { CustomApiVendor } from './enabled.js';
import type { Endpoint } from './types.js';

export const CHANNEL = 'backoffice-custom-api';
export const MAX_AGE_MS = 60_000;

let cache: { endpoints: Endpoint[]; loaded: number } | null = null;
let generation = 0;
let subscribed = false;

/** JSON columns come back as text on MySQL and SQLite. */
export const fromJson = <T>(value: unknown, fallback: T): T =>
	value === null || value === undefined ? fallback : typeof value === 'string' ? (parseJSON(value) as T) : (value as T);

export function toEndpoint(row: Record<string, any>): Endpoint {
	return {
		id: row['id'],
		name: row['name'],
		method: row['method'],
		path: row['path'],
		status: row['status'],
		params: fromJson(row['params'], []),
		sql: row['sql'] ?? null,
		steps: null,
		policies: fromJson(row['policies'], []),
		row_limit: Number(row['row_limit']),
		timeout: Number(row['timeout']),
	};
}

/**
 * The save rules (text only, no database read) run again on load: a row written past the service, as through `/items`
 * of DR on the same database, is not served (audit 2026-12-21). A row the service saved passes the same rules.
 */
export async function getActiveEndpoints(knex: Knex, vendor: CustomApiVendor): Promise<Endpoint[]> {
	if (!subscribed) {
		subscribed = true;
		useBus().subscribe<{ type: string }>(CHANNEL, (message) => {
			if (message?.type === 'reload') clearLocal();
		});
	}

	if (cache && Date.now() - cache.loaded < MAX_AGE_MS) return cache.endpoints;

	const started = generation;
	const rows = await knex('backoffice_endpoints').select('*').where({ status: 'active' });
	const endpoints = rows.map(toEndpoint).filter((endpoint) => {
		const issues = checkDefinition(endpoint, vendor);
		if (issues.length === 0) return true;

		useLogger().warn(
			`Custom API ${endpoint.id} ${endpoint.method} ${endpoint.path} not served: it breaks the save rules (${issues.map((issue) => issue.type).join(', ')})`,
		);
		return false;
	});

	// A reload that came in during the select may have been about a write the select did not see.
	if (started === generation) cache = { endpoints, loaded: Date.now() };

	return endpoints;
}

function clearLocal(): void {
	cache = null;
	generation++;
}

/** After a write of a definition (service, policy delete, sync): every replica reads the table again. */
export async function reloadDefinitions(): Promise<void> {
	clearLocal();
	await useBus().publish(CHANNEL, { type: 'reload' });
}

/** Tests only. */
export function _resetDefinitions(): void {
	clearLocal();
	subscribed = false;
}
