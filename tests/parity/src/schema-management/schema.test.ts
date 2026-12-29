// Feature 006, US4 (FR-040 to FR-043, contracts/snapshot.md): /schema/snapshot, /schema/diff and /schema/apply. Reads
// go to both apps at once and must be equal byte for byte; apply runs in sequence on the shared database from the same
// starting model (ddlScenario with setup): same responses, same DDL and metadata. Snapshots taken at one app are
// diffed and applied at the other.
import { dump, load as loadYaml } from 'js-yaml';
import knex, { type Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { urls } from '../auth/fixtures.js';
import { knexConfig } from '../config.js';
import { type AppName, adminToken, appRequest, directusRequest } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { assertParity, capture, parity, type ParityRequest } from '../parity.js';
import { cleanup, createUser } from '../permissions/fixtures.js';
import { cleanupTables, ddlScenario } from './ddl-scenario.js';

// Each case runs every request twice in sequence, slower on SQLite (Knex rebuilds the table on ALTER) and with
// the emulated Directus image.
vi.setConfig({ testTimeout: 180_000 });

const [vendor] = getDbsToTest();
const P = 'parity_sm_schema';
const A = `${P}_a`;
const B = `${P}_b`;
const NEW = `${P}_new`;
// Deleted last first (cleanupTables): A before B, which A's foreign key points at.
const TABLES = [B, A, NEW];

let db: Knex;
let admin: string;

const pk = {
	field: 'id',
	type: 'integer',
	meta: { hidden: true },
	schema: { is_primary_key: true, has_auto_increment: true },
};

/** The starting model: B, A with a string and an m2o to B with its o2m alias. */
async function startingModel(app: AppName = 'directus') {
	await appRequest(app, 'POST', '/collections', { collection: B, schema: {}, meta: { icon: 'box' }, fields: [pk] });
	await appRequest(app, 'POST', '/collections', {
		collection: A,
		schema: {},
		meta: { note: 'start' },
		fields: [
			pk,
			{ field: 'title', type: 'string', meta: { interface: 'input' }, schema: { max_length: 100 } },
			{ field: 'b', type: 'integer', meta: { special: ['m2o'] } },
			{ field: 'old', type: 'text', meta: {} },
		],
	});
	await appRequest(app, 'POST', `/fields/${B}`, { field: 'as', type: 'alias', meta: { special: ['o2m'] } });
	await appRequest(app, 'POST', '/relations', {
		collection: A,
		field: 'b',
		related_collection: B,
		meta: { one_field: 'as' },
		schema: { on_delete: 'SET NULL' },
	});
}

/** The target model: edits, a new field, a deleted field, a new collection, another on_delete, an index on a system field. */
async function changeModel(app: AppName = 'directus') {
	await appRequest(app, 'PATCH', `/collections/${A}`, { meta: { note: 'target' } });
	await appRequest(app, 'PATCH', `/fields/${A}/title`, { schema: { max_length: 200, is_indexed: true } });
	await appRequest(app, 'POST', `/fields/${A}`, {
		field: 'rating',
		type: 'integer',
		meta: {},
		schema: { default_value: 1 },
	});
	await appRequest(app, 'DELETE', `/fields/${A}/old`);
	await appRequest(app, 'PATCH', `/relations/${A}/b`, {
		collection: A,
		field: 'b',
		related_collection: B,
		schema: { on_delete: 'CASCADE' },
	});
	await appRequest(app, 'POST', '/collections', {
		collection: NEW,
		schema: {},
		meta: { group: null },
		fields: [pk, { field: 'code', type: 'uuid', meta: {} }],
	});
	await appRequest(app, 'PATCH', '/fields/directus_users/title', { schema: { is_indexed: true } });
}

async function resetSystemIndex(app: AppName = 'directus') {
	await appRequest(app, 'PATCH', '/fields/directus_users/title', { schema: { is_indexed: false } }).catch(
		() => undefined,
	);
}

const fresh = { 'cache-control': 'no-store' };
const asAdmin = (req: ParityRequest): ParityRequest => ({
	...req,
	headers: { authorization: `Bearer ${admin}`, ...fresh, ...req.headers },
});

beforeAll(async () => {
	db = knex(knexConfig[vendor!]);
	admin = await adminToken('directus');
	await cleanupTables('directus', TABLES);
	await resetSystemIndex();
}, 120_000);

afterAll(async () => {
	await cleanupTables('directus', TABLES);
	await resetSystemIndex();
	await cleanup();
	await db.destroy();
}, 120_000);

describe('snapshot (FR-040)', () => {
	beforeAll(async () => {
		await startingModel();
	}, 120_000);

	afterAll(async () => {
		await cleanupTables('directus', TABLES);
	});

	it('JSON: byte for byte the same at both apps (Cache-Control: no-store, the route is cached)', async () => {
		const [d, b] = await Promise.all([
			capture(process.env['DIRECTUS_URL']!, asAdmin({ path: '/schema/snapshot' })),
			capture(process.env['BACKOFFICE_URL']!, asAdmin({ path: '/schema/snapshot' })),
		]);

		expect(d.status).toBe(200);
		expect(b.text).toBe(d.text);
		expect((d.json as any).data).toMatchObject({ version: 1, directus: '11.17.4' });
		assertParity(await parity(asAdmin({ path: '/schema/snapshot' })));
	});

	it('YAML export: the same document after parsing; bytes compared and logged (js-yaml 4.3.2 against 4.1.1)', async () => {
		const req = asAdmin({ path: '/schema/snapshot?export=yaml' });
		const [d, b] = await Promise.all([
			capture(process.env['DIRECTUS_URL']!, req),
			capture(process.env['BACKOFFICE_URL']!, req),
		]);

		expect(b.status).toBe(d.status);
		expect(loadYaml(b.text)).toEqual(loadYaml(d.text));
		// eslint-disable-next-line no-console -- T038: whether the YAML bytes match, read from the CI log
		console.info(`[T038] ${vendor} YAML snapshot bytes equal: ${b.text === d.text}`);
	});

	it('a snapshot of one app diffed at the other: 204 both ways', async () => {
		for (const [from, to] of [
			['directus', 'backoffice'],
			['backoffice', 'directus'],
		] as const) {
			const snapshot = (await appRequest(from, 'GET', '/schema/snapshot')).data;
			const res = await fetch(
				new URL('/schema/diff', process.env[to === 'directus' ? 'DIRECTUS_URL' : 'BACKOFFICE_URL']),
				{
					method: 'POST',
					headers: { authorization: `Bearer ${await adminToken(to)}`, 'content-type': 'application/json' },
					body: JSON.stringify(snapshot),
				},
			);
			expect(res.status, `${from} → ${to}`).toBe(204);
		}
	});

	it('errors: non-admin 403, invalid snapshots and their force rules, bodies and media types', async () => {
		const user = await createUser('directus', 'parity-sm-schema');
		const snapshot = (await appRequest('directus', 'GET', '/schema/snapshot')).data;

		for (const req of [
			{ path: '/schema/snapshot', headers: { authorization: `Bearer ${user.token}` } },
			{ method: 'POST', path: '/schema/diff', headers: { authorization: `Bearer ${user.token}` }, body: snapshot },
			{ path: '/schema/snapshot' },
		] as ParityRequest[]) {
			assertParity(await parity(req));
		}

		for (const [query, body] of [
			['', { ...snapshot, version: 2 }],
			['', { ...snapshot, directus: '11.16.0' }],
			['?force', { ...snapshot, directus: '11.16.0' }],
			['?force=false', { ...snapshot, directus: '11.16.0' }],
			['', { ...snapshot, vendor: undefined }],
			['', { ...snapshot, vendor: vendor === 'postgres' ? 'mysql' : 'postgres' }],
			['', { ...snapshot, fields: [{ collection: A, field: 'x', type: 'nope', meta: null, schema: null }] }],
			['', {}],
		] as const) {
			assertParity(await parity(asAdmin({ method: 'POST', path: `/schema/diff${query}`, body })));
		}

		assertParity(
			await parity(
				asAdmin({ method: 'POST', path: '/schema/diff', headers: { 'content-type': 'text/plain' }, body: 'x' }),
			),
		);
		assertParity(await parity(asAdmin({ method: 'POST', path: '/schema/apply', body: { hash: 'x' } })));
	});
});

// CockroachDB: Directus 11.17.4 answers 500 to the max_length change of the target model ("ALTER COLUMN TYPE is not
// supported inside a transaction"), so it cannot build the target (nightly run 38241348869).
describe.skipIf(vendor === 'cockroachdb')('diff and apply (FR-041 to FR-043)', () => {
	let target: unknown;
	let payload: { hash: string; diff: unknown };

	beforeAll(async () => {
		// The target snapshot, then the diff from the starting model to it, both through Directus.
		await startingModel();
		await changeModel();
		target = (await directusRequest('GET', '/schema/snapshot')).data;

		await cleanupTables('directus', TABLES);
		await resetSystemIndex();
		await startingModel();
		payload = (await directusRequest('POST', '/schema/diff', target)).data;
		await cleanupTables('directus', TABLES);
	}, 180_000);

	it('the same diff and hash at both apps', async () => {
		await startingModel();

		try {
			assertParity(
				await parity(asAdmin({ method: 'POST', path: '/schema/diff', body: target as Record<string, unknown> })),
			);
			const fromBackoffice = (await appRequest('backoffice', 'POST', '/schema/diff', target)).data;
			expect(fromBackoffice).toEqual(payload);
		} finally {
			await cleanupTables('directus', TABLES);
		}
	});

	it('apply from the same starting model: same responses, DDL and metadata; the target snapshot afterwards', async () => {
		const { directus, backoffice } = await ddlScenario(
			db,
			[
				{ method: 'POST', path: '/schema/apply', body: payload },
				{ path: '/schema/snapshot', headers: fresh },
				{ method: 'POST', path: '/schema/diff', body: target as Record<string, unknown> },
				{ method: 'POST', path: '/schema/apply', body: payload },
			],
			{ tables: TABLES, setup: () => startingModel(), cleanup: () => resetSystemIndex() },
		);

		// The diff of the target afterwards is not always empty: on MySQL a uuid column made by the apply reads back as
		// varchar where the target has char (Directus too); both apps answer the same, which ddlScenario checks.
		expect(directus.responses[0]!.status).toBe(204);
		expect(backoffice.responses[3]!.status).toBe(400);
	});

	it('apply a diff made at the other app (multipart YAML at the new app): the model Directus makes from it', async () => {
		const appliedBy = async (apply: () => Promise<unknown>) => {
			await startingModel();

			try {
				await apply();
				return (await appRequest('directus', 'GET', '/schema/snapshot')).data;
			} finally {
				await cleanupTables('directus', TABLES);
				await resetSystemIndex();
			}
		};

		const byDirectus = await appliedBy(() => directusRequest('POST', '/schema/apply', payload));

		const byBackoffice = await appliedBy(async () => {
			const form = new FormData();
			form.append('file', new Blob([dump(payload)], { type: 'text/yaml' }), 'diff.yaml');
			await appRequest('backoffice', 'POST', '/schema/apply', form);
		});

		expect(byBackoffice).toEqual(byDirectus);
	});

	// As with a file taken before the Backoffice migration that added the bo_show_* columns to directus_collections.
	it.each(['note', 'bo_show_search'])(
		'D-267: a file whose collection lacks meta.%s: Directus drops the collection, Backoffice keeps it',
		async (property) => {
			const kept: Partial<Record<AppName, boolean>> = {};

			for (const app of ['directus', 'backoffice'] as const) {
				await startingModel();

				try {
					const snapshot = (await appRequest(app, 'GET', '/schema/snapshot')).data;
					delete snapshot.collections.find((c: any) => c.collection === A).meta[property];

					// Backoffice answers 204: a property that is not in the file is no change
					const diff = (await appRequest(app, 'POST', '/schema/diff', snapshot))?.data;
					expect(Boolean(diff), app).toBe(app === 'directus');

					if (diff) await appRequest(app, 'POST', '/schema/apply', diff);
					kept[app] = await db.schema.hasTable(A);
				} finally {
					await cleanupTables('directus', TABLES);
				}
			}

			expect(kept).toEqual({ directus: false, backoffice: true });
		},
	);

	it('D-267: a file from before the Backoffice migrations deletes their columns at Directus only', async () => {
		const deleted: Partial<Record<AppName, boolean>> = {};

		for (const app of ['directus', 'backoffice'] as const) {
			const snapshot = (await appRequest(app, 'GET', '/schema/snapshot')).data;
			const ours = (f: any) => f.collection.startsWith('directus_') && f.field.startsWith('bo_');
			expect(snapshot.fields.filter(ours).length, app).toBeGreaterThan(0);
			snapshot.fields = snapshot.fields.filter((f: any) => !ours(f));

			// Not applied: at Directus that would break the login of Backoffice for every other test.
			const diff = (await appRequest(app, 'POST', '/schema/diff', snapshot))?.data?.diff;
			deleted[app] = Boolean(diff?.fields.some((f: any) => ours(f) && f.diff[0].kind === 'D'));
		}

		expect(deleted).toEqual({ directus: true, backoffice: false });
	});

	it('D-267: a table that is a folder in the file: Directus drops it with its items, Backoffice refuses the file', async () => {
		const answers: Record<string, unknown> = {};

		for (const app of ['directus', 'backoffice'] as const) {
			await startingModel();

			try {
				const snapshot = (await appRequest(app, 'GET', '/schema/snapshot')).data;
				delete snapshot.collections.find((c: any) => c.collection === A).schema;
				for (const key of ['fields', 'relations']) snapshot[key] = snapshot[key].filter((r: any) => r.collection !== A);

				const diff = (await appRequest(app, 'POST', '/schema/diff', snapshot)).data;
				const res = await capture(urls()[app], asAdmin({ method: 'POST', path: '/schema/apply', body: diff }));
				answers[app] = { status: res.status, table: await db.schema.hasTable(A) };
			} finally {
				await cleanupTables('directus', TABLES);
			}
		}

		expect(answers).toEqual({ directus: { status: 204, table: false }, backoffice: { status: 400, table: true } });
	});

	it('hash and diff errors: every detailed reason of validateApplyDiff, force', async () => {
		await startingModel();

		try {
			const create = { collection: A, diff: [{ kind: 'N', rhs: { collection: A, meta: {}, schema: { name: A } } }] };
			const deleteMissing = { collection: 'nope', diff: [{ kind: 'D', lhs: { collection: 'nope' } }] };
			const empty = { collections: [], fields: [], systemFields: [], relations: [] };

			for (const body of [
				{ hash: 'stale', diff: { ...empty, collections: [create] } },
				{ hash: 'stale', diff: { ...empty, collections: [deleteMissing] } },
				{
					hash: 'stale',
					diff: { ...empty, fields: [{ collection: A, field: 'title', diff: [{ kind: 'N', rhs: {} }] }] },
				},
				{
					hash: 'stale',
					diff: {
						...empty,
						systemFields: [{ collection: 'directus_users', field: 'title', diff: [{ kind: 'N', rhs: {} }] }],
					},
				},
				{
					hash: 'stale',
					diff: {
						...empty,
						systemFields: [
							{
								collection: 'directus_users',
								field: 'title',
								diff: [{ kind: 'E', path: ['schema', 'is_unique'], lhs: false, rhs: true }],
							},
						],
					},
				},
				{
					hash: 'stale',
					diff: {
						...empty,
						relations: [{ collection: A, field: 'b', related_collection: B, diff: [{ kind: 'N', rhs: {} }] }],
					},
				},
				{ hash: 'stale', diff: payload.diff },
				{ hash: 'stale', diff: empty },
				{ diff: empty },
			]) {
				assertParity(await parity(asAdmin({ method: 'POST', path: '/schema/apply', body })));
			}
		} finally {
			await cleanupTables('directus', TABLES);
		}
	});
});
