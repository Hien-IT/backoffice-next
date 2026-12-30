// Spec 020 (T019, contracts/tests.md §3): helpers of the extensions parity files. The main pair and the second
// Backoffice of the `multi` profile load the fixture extensions of tests/fixtures/extensions from the shared S3 location
// (EXTENSIONS_LOCATION=s3); the rows of directus_extensions and bo_ext_log are read from the host with SELECT only.
import { setTimeout as sleep } from 'node:timers/promises';
import { hostDb } from '../auth/db-effects.js';
import { appPorts, secondBackofficePort } from '../config.js';
import { directusRequest } from '../directus-api.js';
import { compose } from '../docker.js';
import { storedUuid } from '../get-dbs-to-test.js';

export { admin } from '../files/helpers.js';
export { same } from '../system/helpers.js';

/** The fixture extensions loaded at the main pair (folder names under extensions/ of the shared storage). */
export const FIXTURES = [
	'parity-bundle-tools',
	'parity-display-badge',
	'parity-endpoint-demo',
	'parity-endpoint-express4',
	'parity-endpoint-express4-path',
	'parity-endpoint-sandbox',
	'parity-hook-audit',
	'parity-hook-sandbox',
	'parity-interface-color',
	'parity-layout-grid',
	'parity-module-report',
	'parity-operation-sandbox',
	'parity-operation-slack',
	'parity-panel-counter',
] as const;

/** Base URLs of the nodes sharing the database: Directus, Backoffice, the second Backoffice (profile `multi`). */
export function nodes(): { name: 'directus' | 'backoffice' | 'backoffice-2'; url: string }[] {
	return [
		{ name: 'directus', url: `http://127.0.0.1:${appPorts.directus}` },
		{ name: 'backoffice', url: `http://127.0.0.1:${appPorts.backoffice}` },
		{ name: 'backoffice-2', url: `http://127.0.0.1:${secondBackofficePort}` },
	];
}

/** Calls `fn` every 500 ms until it resolves without throwing, for at most `timeout` ms (SC-003: 10 s). */
export async function waitAll<T>(fn: () => Promise<T>, timeout = 10_000): Promise<T> {
	const deadline = Date.now() + timeout;

	for (;;) {
		try {
			return await fn();
		} catch (error) {
			if (Date.now() >= deadline) throw error;
			await sleep(500);
		}
	}
}

/** Log lines of a compose service written since `since` (a Date or a docker duration such as '30s'). */
export function containerLog(service: string, since: Date | string): string {
	const from = since instanceof Date ? since.toISOString() : since;
	return compose('logs', '--no-color', '--no-log-prefix', '--since', from, service);
}

export interface ExtensionRow {
	id: string;
	enabled: boolean;
	folder: string;
	source: string;
	bundle: string | null;
}

/** The rows of directus_extensions, booleans normalized (MySQL and SQLite store 0/1), ordered by folder. */
export async function extRows(): Promise<ExtensionRow[]> {
	const rows = await hostDb()('directus_extensions').select('*').orderBy(['folder', 'id']);
	return rows.map((row) => ({ ...row, enabled: Boolean(row.enabled) }));
}

export interface LogRow {
	id: number;
	kind: string;
	event: string;
	payload: unknown;
}

/** The rows bo_ext_log written after `afterId` by the parity-hook-audit fixture, payload parsed. */
export async function extLog(afterId = 0): Promise<LogRow[]> {
	const rows = await hostDb()('bo_ext_log').select('*').where('id', '>', afterId).orderBy('id');
	return rows.map((row) => ({
		...row,
		payload: typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload,
	}));
}

/** The highest id of bo_ext_log, the marker before a request. */
export async function lastLogId(): Promise<number> {
	return Number((await hostDb()('bo_ext_log').max({ m: 'id' }).first())?.['m'] ?? 0);
}

/** Runs `script` with the MinIO client inside the minio container, alias `local` set (the shared S3 storage). */
export function mc(script: string): string {
	return compose(
		'exec',
		'-T',
		'minio',
		'sh',
		'-c',
		`mc alias set local http://127.0.0.1:9000 minioadmin minioadmin >/dev/null && ${script}`,
	);
}

const field = (name: string, type: string, extra: Record<string, unknown> = {}) => ({ field: name, type, ...extra });

/**
 * The collections of the fixture extensions (apps/web/fixtures/interfaces/seed.mjs `extensionsCollections`), created
 * through Directus when missing: CI does not seed the fixture set for parity, and src/web/fixtures-seed.test.ts removes
 * it with `--clean`.
 */
export async function ensureExtensionCollections(): Promise<void> {
	const existing = new Set(
		((await directusRequest('GET', '/collections?limit=-1')).data as { collection: string }[]).map((c) => c.collection),
	);

	const id = field('id', 'integer', {
		schema: { is_primary_key: true, has_auto_increment: true },
		meta: { hidden: true },
	});

	const collections = [
		{ collection: 'bo_ext_items', fields: [id, field('title', 'string'), field('audited', 'boolean')] },
		{
			collection: 'bo_ext_log',
			fields: [id, field('kind', 'string'), field('event', 'string'), field('payload', 'text')],
		},
	];

	for (const collection of collections) {
		if (!existing.has(collection.collection)) {
			await directusRequest('POST', '/collections', { ...collection, schema: {}, meta: {} });
		}
	}
}

/**
 * Waits until every node has loaded the registry extension `id` (its row in each node's `GET /extensions` has a
 * `schema`). A node that syncs `extensions/.registry/*` while another uninstalls it reads a deleted file and Directus
 * exits on that (NoSuchKey), so a test uninstalls only once every node is done with the install.
 */
export async function loadedEverywhere(id: string, timeout = 30_000): Promise<void> {
	const { admin } = await import('../files/helpers.js');
	await waitAll(async () => {
		for (const node of nodes()) {
			const res = await fetch(`${node.url}/extensions`, { headers: await admin() });
			const rows = ((await res.json()) as { data?: { id: string; schema: unknown }[] }).data ?? [];
			if (!rows.some((row) => row.id === storedUuid(id) && row.schema))
				throw new Error(`${node.name} has not loaded ${id}`);
		}
	}, timeout);
}
