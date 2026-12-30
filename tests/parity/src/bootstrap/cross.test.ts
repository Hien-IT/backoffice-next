// Spec 021 US2 and US4 on profile bootstrap (FR-020, FR-024, FR-035, FR-036, FR-101, SC-002, SC-004): restarting on an
// installed database only runs the pending migrations; the custom migrations of fixtures/migrations run the same way in
// both apps; Directus 11.17.4 runs and migrates the database Backoffice bootstrapped, and the two apps take turns on
// migrate up/down of that database with the response cache flushed after each step. The file leaves both databases as
// it found them (custom migrations rolled back, test collection removed, services back on the default MIGRATIONS_PATH).
import { createInspector } from '@backoffice/schema';
import type { Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { bootstrapCrossPort } from '../config.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { profileUrls } from '../profiles.js';
import { type CliResult, cli, cliRun, composeOk, profileEnv, serviceLogs } from './cli.js';
import { type BootstrapApp, bootstrapDb } from './dump.js';
import { normalizeLogs } from './normalize.js';

// A recreated container is healthy after about 10 s. In four CI runs the first one took 98 to 128 s, more than the default
// 30 s of a test (in the last run the health checks of all containers also stopped for 72 to 121 s at another moment).
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const pair = profileUrls('bootstrap');
const vendor = getDbsToTest()[0]!;
const CROSS = `http://127.0.0.1:${bootstrapCrossPort}`;
const SERVICES: Record<BootstrapApp, string> = {
	directus: 'directus-bootstrap',
	backoffice: 'backoffice-api-bootstrap',
};
const OK = '/directus/migrations/ok';
const OK_VERSIONS = ['20990101A', '20990102A', '20990103A'];
const CACHE_COLLECTION = 'bo_bootstrap_cache';

const dbs = {} as Record<BootstrapApp, Knex>;

const versions = async (db: Knex) =>
	(await db.select('version', 'name').from('directus_migrations').orderBy('version')).map(
		(r) => `${r.version} ${r.name}`,
	);

/** What the custom migrations of fixtures/migrations/ok change: their rows, the sample table columns and rows. */
async function migrationState(db: Knex) {
	const inspector = createInspector(db);
	const hasSample = await inspector.hasTable('bo_migration_sample');

	return {
		migrations: await versions(db),
		columns: hasSample ? (await inspector.columnInfo('bo_migration_sample')).map((c) => c.name).sort() : null,
		rows: hasSample ? (await db.select('name').from('bo_migration_sample').orderBy('name')).map((r) => r.name) : null,
	};
}

async function rowCounts(db: Knex) {
	const tables = (await createInspector(db).tables()).filter((t) => t.startsWith('directus_')).sort();
	const counts: Record<string, number> = {};
	for (const table of tables) counts[table] = Number((await db(table).count('* as n'))[0]!['n']);
	return counts;
}

/** Recreates services of the profile so they read the current BOOTSTRAP_MIGRATIONS_DIR, and waits until healthy. */
const recreate = (...services: string[]) =>
	composeOk('up', '-d', '--force-recreate', '--no-deps', '--wait', ...services);

const output = (result: CliResult) => result.stdout + result.stderr;
const token = () => profileEnv(vendor)['ADMIN_TOKEN']!;

async function api(url: string, path: string, init: RequestInit = {}) {
	const res = await fetch(`${url}${path}`, {
		...init,
		headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json', ...init.headers },
	});

	return { status: res.status, cache: res.headers.get('x-cache-status'), body: await res.text() };
}

/** First read of the test collection is a MISS at `first`, the same read is a HIT at the other app (shared cache). */
async function expectFlushedThenShared(first: string, second: string) {
	expect((await api(first, `/items/${CACHE_COLLECTION}`)).cache).toBe('MISS');
	expect((await api(second, `/items/${CACHE_COLLECTION}`)).cache).toBe('HIT');
}

describe.skipIf(!pair)('profile bootstrap: installed database and shared migrations (US2, US4)', () => {
	beforeAll(() => {
		dbs.directus = bootstrapDb(vendor, 'directus');
		dbs.backoffice = bootstrapDb(vendor, 'backoffice');
	});

	afterAll(async () => {
		// Undo what this file applied, newest first, then put the services back on the default MIGRATIONS_PATH.
		for (const app of ['directus', 'backoffice'] as const) {
			const applied = (await versions(dbs[app])).filter((v) => OK_VERSIONS.includes(v.split(' ')[0]!));

			for (let i = 0; i < applied.length; i++) {
				cli(SERVICES[app], ['database', 'migrate:down'], { MIGRATIONS_PATH: OK });
			}
		}

		await api(CROSS, `/collections/${CACHE_COLLECTION}`, { method: 'DELETE' });
		delete process.env['BOOTSTRAP_MIGRATIONS_DIR'];
		recreate(SERVICES.directus, SERVICES.backoffice);

		await dbs.directus.destroy();
		await dbs.backoffice.destroy();
	});

	test('a restart with no new migration only logs the Directus lines and writes no row (US2)', async () => {
		const before = await rowCounts(dbs.backoffice);

		recreate(SERVICES.backoffice);

		const messages = normalizeLogs(serviceLogs(SERVICES.backoffice)).map((l) => l.msg);
		const from = messages.indexOf('Initializing bootstrap...');

		expect(messages.slice(from, from + 4)).toEqual([
			'Initializing bootstrap...',
			'Database already initialized, skipping install',
			'Running migrations...',
			'Done',
		]);
		expect(await rowCounts(dbs.backoffice)).toEqual(before);
	});

	test('Directus 11.17.4 starts, signs in, writes and migrates on the database Backoffice bootstrapped (FR-035)', async () => {
		const health = await api(CROSS, '/server/health');
		expect(health.body).not.toContain('"error"');
		expect(serviceLogs('directus-on-backoffice-db')).not.toContain('Database migrations have not all been run');

		const env = profileEnv(vendor);
		const login = await fetch(`${CROSS}/auth/login`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ email: env['ADMIN_EMAIL'], password: env['ADMIN_PASSWORD'] }),
		});
		expect(login.status).toBe(200);

		const collection = await api(CROSS, '/collections', {
			method: 'POST',
			body: JSON.stringify({ collection: CACHE_COLLECTION, schema: {}, meta: {} }),
		});
		expect(collection.status).toBe(200);
		expect((await api(CROSS, `/items/${CACHE_COLLECTION}`, { method: 'POST', body: '{}' })).status).toBe(200);

		const migrate = cli('directus-on-backoffice-db', ['database', 'migrate:latest']);
		expect(migrate.code).toBe(0);
		expect(output(migrate)).toContain('Database up to date');
		expect(output(migrate)).not.toContain('Applying');
	});

	test('custom migrations in MIGRATIONS_PATH run at start in both apps (US2, FR-020)', async () => {
		const before = { directus: await versions(dbs.directus), backoffice: await versions(dbs.backoffice) };

		process.env['BOOTSTRAP_MIGRATIONS_DIR'] = OK;
		recreate(SERVICES.directus, SERVICES.backoffice);

		const added = {
			directus: (await versions(dbs.directus)).filter((v) => !before.directus.includes(v)),
			backoffice: (await versions(dbs.backoffice)).filter((v) => !before.backoffice.includes(v)),
		};

		expect(added.directus).toEqual([
			'20990101A Create Sample',
			'20990102A Add Column Default',
			'20990103A In Transaction',
		]);
		expect(added.backoffice).toEqual(added.directus);
		expect(await migrationState(dbs.backoffice)).toEqual(await migrationState(dbs.directus));
	});

	test('the two apps take turns on migrate down/up of one database, the cache flushed after each step (US4)', async () => {
		const backofficeUrl = pair?.backofficeUrl ?? '';
		const latest = await migrationState(dbs.backoffice);

		await expectFlushedThenShared(backofficeUrl, CROSS);

		const step = async (service: string, direction: 'up' | 'down') => {
			const result = cli(service, ['database', `migrate:${direction}`], { MIGRATIONS_PATH: OK });
			expect(result.code, output(result)).toBe(0);
			return migrationState(dbs.backoffice);
		};

		const downByDirectus = await step('directus-on-backoffice-db', 'down');
		expect(downByDirectus.migrations).toEqual(latest.migrations.slice(0, -1));
		await expectFlushedThenShared(CROSS, backofficeUrl);

		expect(await step(SERVICES.backoffice, 'up')).toEqual(latest);
		await expectFlushedThenShared(backofficeUrl, CROSS);

		expect(await step(SERVICES.backoffice, 'down')).toEqual(downByDirectus);
		await expectFlushedThenShared(CROSS, backofficeUrl);

		expect(await step('directus-on-backoffice-db', 'up')).toEqual(latest);
		await expectFlushedThenShared(backofficeUrl, CROSS);
	});

	describe('custom migrations both apps refuse (FR-020, FR-024)', () => {
		const run = async (directory: string) => {
			const result = {} as Record<BootstrapApp, { code: number; logs: string[]; added: string[]; text: string }>;

			for (const app of ['directus', 'backoffice'] as const) {
				const before = await versions(dbs[app]);
				const res = cli(SERVICES[app], ['database', 'migrate:latest'], { MIGRATIONS_PATH: directory });
				const after = await versions(dbs[app]);

				result[app] = {
					code: res.code,
					logs: normalizeLogs(output(res))
						.filter((l) => l.level >= 40)
						.map((l) => `${l.level} ${l.msg}`),
					added: after.filter((v) => !before.includes(v)),
					text: output(res),
				};
			}

			expect(result.backoffice.code).toBe(result.directus.code);
			expect(result.backoffice.logs).toEqual(result.directus.logs);
			expect(result.backoffice.added).toEqual([]);
			expect(result.directus.added).toEqual([]);
			return result;
		};

		test('a version that collides with a system migration', async () => {
			const result = await run('/directus/migrations/collide');
			expect(result.directus.code).toBe(1);
			expect(result.backoffice.text).toContain('Migration keys collide!');
		});

		test('.ts files and names without "-" are ignored', async () => {
			const result = await run('/directus/migrations/nodash');
			expect(result.directus.code).toBe(0);
			expect(result.backoffice.text).toContain('Database up to date');
		});

		test('a migration without `up`', async () => {
			const result = await run('/directus/migrations/noup');
			expect(result.directus.code).toBe(1);
			expect(result.backoffice.logs[0]).toContain(`Couldn't find the "up" function from migration`);
		});
	});

	test('an unknown version: bootstrap exits 0, start exits 1 and lists it (FR-036, 001 D-05)', async () => {
		await dbs.backoffice('directus_migrations').insert({ version: '20990199A', name: 'Unknown' });

		try {
			const bootstrap = cliRun(SERVICES.backoffice, ['bootstrap'], { MIGRATIONS_PATH: OK });
			expect(bootstrap.code, output(bootstrap)).toBe(0);

			const start = cliRun(SERVICES.backoffice, ['start'], { MIGRATIONS_PATH: OK });
			expect(start.code).toBe(1);
			expect(output(start)).toContain('Unknown migrations (not part of Directus 11.17.4): 20990199A');
		} finally {
			await dbs.backoffice('directus_migrations').where({ version: '20990199A' }).delete();
		}
	});

	describe('Backoffice migrations (spec 022 US3, US4, D-180)', () => {
		const BO_COLUMNS = ['bo_show_search', 'bo_show_import', 'bo_show_export'];
		// Spec 025 (D-189.5): migration 20261028A creates backoffice_permissions. Spec 029 (D-207.1, D-207.5): 20261101A
		// creates backoffice_passkeys and adds directus_sessions.bo_passkey.
		const BO_VERSIONS = [
			'20261026A Add Collection UI Toggles',
			'20261028A Create Backoffice Permissions',
			'20261101A Create Backoffice Passkeys',
			// Spec 030 (D-210.2): 20261103A creates backoffice_indexes.
			'20261103A Create Backoffice Indexes',
			// Spec 034 (D-217): 20261201A adds directus_users.bo_password_change_required and its directus_fields row.
			'20261201A Add Password Change Required',
			// Spec 035 (D-218.5): 20261202A creates backoffice_password_policies, backoffice_password_history and the two
			// bo_password_policy columns with their directus_fields rows.
			'20261202A Create Password Policies',
			// Spec 036 (D-220): 20261205A adds directus_sessions.bo_date_created and bo_last_used with their directus_fields rows.
			'20261205A Add Session Dates',
			// Spec 037 (D-221.3): 20261205B creates backoffice_tokens.
			'20261205B Create Backoffice Tokens',
			// Spec 038 (D-222): 20261205C adds the two lockout columns of backoffice_password_policies and
			// directus_users.bo_locked_until with its directus_fields row.
			'20261205C Add Login Lockout',
			// Spec 042 (D-237.2): 20261219A creates backoffice_endpoints.
			'20261219A Create Backoffice Endpoints',
			// Spec 046 (D-252): 20261231A adds directus_settings.bo_default_save_action with its directus_fields row.
			'20261231A Add Default Save Action',
		];
		const boVersions = async (db: Knex) =>
			(await db.select('version', 'name').from('backoffice_migrations').orderBy('version')).map(
				(r) => `${r.version} ${r.name}`,
			);

		test('the database Backoffice bootstrapped has them; the one Directus bootstrapped has none of them', async () => {
			expect(await boVersions(dbs.backoffice)).toEqual(BO_VERSIONS);

			const columns = (await createInspector(dbs.backoffice).columnInfo('directus_collections')).map((c) => c.name);
			expect(columns).toEqual(expect.arrayContaining(BO_COLUMNS));

			expect(await createInspector(dbs.directus).hasTable('backoffice_migrations')).toBe(false);
			expect(await createInspector(dbs.directus).hasTable('backoffice_permissions')).toBe(false);
			expect(await createInspector(dbs.backoffice).hasTable('backoffice_permissions')).toBe(true);
			expect(await createInspector(dbs.directus).hasTable('backoffice_passkeys')).toBe(false);
			expect(await createInspector(dbs.backoffice).hasTable('backoffice_passkeys')).toBe(true);
			expect(await createInspector(dbs.directus).hasTable('backoffice_indexes')).toBe(false);
			expect(await createInspector(dbs.backoffice).hasTable('backoffice_indexes')).toBe(true);
			// Spec 035 (D-218.5): the password policies and the password history; spec 037 (D-221.3): the API tokens; spec 042
			// (D-237.2): the Custom API endpoints.
			for (const table of [
				'backoffice_password_policies',
				'backoffice_password_history',
				'backoffice_tokens',
				'backoffice_endpoints',
			]) {
				expect(await createInspector(dbs.directus).hasTable(table)).toBe(false);
				expect(await createInspector(dbs.backoffice).hasTable(table)).toBe(true);
			}
			const sessionColumns = async (db: Knex) =>
				(await createInspector(db).columnInfo('directus_sessions')).map((c) => c.name);
			expect(await sessionColumns(dbs.backoffice)).toContain('bo_passkey');
			expect(await sessionColumns(dbs.directus)).not.toContain('bo_passkey');
			// Spec 036 (D-220): the session dates and their field rows, at Backoffice only.
			for (const column of ['bo_date_created', 'bo_last_used']) {
				expect(await sessionColumns(dbs.backoffice)).toContain(column);
				expect(await sessionColumns(dbs.directus)).not.toContain(column);
			}
			expect(
				await dbs
					.backoffice('directus_fields')
					.where({ collection: 'directus_sessions' })
					.whereIn('field', ['bo_date_created', 'bo_last_used']),
			).toHaveLength(2);
			// Spec 034 (D-217): the temporary password flag and its field row, at Backoffice only.
			const userColumns = async (db: Knex) =>
				(await createInspector(db).columnInfo('directus_users')).map((c) => c.name);
			expect(await userColumns(dbs.backoffice)).toContain('bo_password_change_required');
			expect(await userColumns(dbs.directus)).not.toContain('bo_password_change_required');
			expect(
				await dbs
					.backoffice('directus_fields')
					.where({ collection: 'directus_users', field: 'bo_password_change_required' }),
			).toHaveLength(1);
			// Spec 038 (D-222): the lock end with its hidden field row and the two lockout rules, at Backoffice only.
			expect(await userColumns(dbs.backoffice)).toContain('bo_locked_until');
			expect(await userColumns(dbs.directus)).not.toContain('bo_locked_until');
			expect(
				await dbs.backoffice('directus_fields').where({ collection: 'directus_users', field: 'bo_locked_until' }),
			).toHaveLength(1);
			expect(
				(await createInspector(dbs.backoffice).columnInfo('backoffice_password_policies')).map((c) => c.name),
			).toEqual(expect.arrayContaining(['lockout_attempts', 'lockout_minutes']));
			// Spec 046 (D-252): the default save action and its field row, at Backoffice only.
			const settingsColumns = async (db: Knex) =>
				(await createInspector(db).columnInfo('directus_settings')).map((c) => c.name);
			expect(await settingsColumns(dbs.backoffice)).toContain('bo_default_save_action');
			expect(await settingsColumns(dbs.directus)).not.toContain('bo_default_save_action');
			expect(
				await dbs
					.backoffice('directus_fields')
					.where({ collection: 'directus_settings', field: 'bo_default_save_action' }),
			).toHaveLength(1);
			const directusColumns = (await createInspector(dbs.directus).columnInfo('directus_collections')).map(
				(c) => c.name,
			);
			expect(directusColumns.filter((c) => c.startsWith('bo_'))).toEqual([]);

			// directus_migrations: the 101 versions only, never a Backoffice row.
			expect((await versions(dbs.backoffice)).filter((v) => !OK_VERSIONS.includes(v.split(' ')[0]!))).toHaveLength(101);
		});

		test('bootstrap again: "up to date", still one row (FR-014)', async () => {
			const bootstrap = cliRun(SERVICES.backoffice, ['bootstrap']);
			expect(bootstrap.code, output(bootstrap)).toBe(0);
			expect(output(bootstrap)).toContain('Backoffice migrations are up to date');
			expect(await boVersions(dbs.backoffice)).toEqual(BO_VERSIONS);
		});

		test('start without bootstrap stops on a missing one; bootstrap runs it again over the existing columns', async () => {
			await dbs.backoffice('backoffice_migrations').where({ version: '20261026A' }).delete();

			try {
				const start = cliRun(SERVICES.backoffice, ['start']);
				expect(start.code).toBe(1);
				expect(output(start)).toContain('Backoffice migrations do not match.');
				expect(output(start)).toContain('Missing Backoffice migrations (not run yet): 20261026A');
			} finally {
				const bootstrap = cliRun(SERVICES.backoffice, ['bootstrap']);
				expect(bootstrap.code, output(bootstrap)).toBe(0);
				expect(output(bootstrap)).toContain('Applying Add Collection UI Toggles...');
			}

			expect(await boVersions(dbs.backoffice)).toEqual(BO_VERSIONS);
			expect(
				await dbs
					.backoffice('directus_fields')
					.where({ collection: 'directus_collections' })
					.whereIn('field', BO_COLUMNS),
			).toHaveLength(3);
		});
	});
});
