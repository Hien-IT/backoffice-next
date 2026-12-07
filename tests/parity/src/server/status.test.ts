// Spec 040 (T010, T016, T051, contracts/tests.md "Parity"): GET /backoffice/status lives at Backoffice only (D-224,
// Directus 404), so it is called on each app on its own. D-224.2: the answer also lists every Backoffice node on the same
// Redis and bus namespace. Rows are read or written on the host DB only where the vendor allows it
// (SQLite on Linux CI belongs to the containers: SELECT only).
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { type App, cleanupFixtures, createRole, createUser, urls } from '../auth/fixtures.js';
import { signAccessToken } from '../auth/tokens.js';
import { snapshot } from '../db-snapshot.js';
import { adminToken, appRequest } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { capture, type Captured } from '../parity.js';
import { cleanup, createUserCollection } from '../permissions/fixtures.js';
import { profileUrls } from '../profiles.js';

vi.setConfig({ testTimeout: 120_000 });

const [vendor] = getDbsToTest();
const SQLITE = vendor === 'sqlite3';
const VENDOR = vendor!.startsWith('postgres')
	? 'postgres'
	: SQLITE
		? 'sqlite'
		: /^(mysql|maria)/.test(vendor!)
			? 'mysql'
			: vendor!;

const PATH = '/backoffice/status';
const SECTIONS = ['app', 'database', 'migrations', 'indexes', 'cache', 'redis', 'storage', 'extensions', 'flows'];
const LEVELS = ['ok', 'warn', 'error'];
const run = Math.random().toString(16).slice(2, 10);
const C = `parity_status_${run}`;
const base = urls();

let admin: string;
let failedIndex: string | undefined;

const get = (app: App, token?: string, headers: Record<string, string> = {}): Promise<Captured> =>
	capture(base[app], { path: PATH, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers } });

const data = (res: Captured) => (res.json as { data: any }).data;
const code = (res: Captured) =>
	(res.json as { errors?: { extensions: { code: string } }[] }).errors?.[0]?.extensions.code;

async function status(token = admin, headers: Record<string, string> = {}): Promise<any> {
	const res = await get('backoffice', token, headers);
	expect(res.status, res.text).toBe(200);
	expect(res.headers['cache-control']).toBe('no-cache');
	return data(res);
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = 60_000): Promise<T> {
	const started = Date.now();

	for (;;) {
		const value = await read();
		if (done(value)) return value;
		if (Date.now() - started > timeoutMs)
			throw new Error(`not reached after ${timeoutMs} ms: ${JSON.stringify(value)}`);
		await new Promise((r) => setTimeout(r, 500));
	}
}

beforeAll(async () => {
	admin = await adminToken('backoffice');
	await createUserCollection(C, [{ field: 'provider', type: 'string', meta: {} }]);
	// Two equal values: a unique index on them fails (030).
	await appRequest('backoffice', 'POST', `/items/${C}`, [{ provider: 'p' }, { provider: 'p' }]);
});

afterAll(async () => {
	if (failedIndex) {
		await appRequest('backoffice', 'DELETE', `/backoffice/collections/${C}/indexes/${failedIndex}`).catch(
			() => undefined,
		);
	}

	await cleanupFixtures();
	await cleanup();
	await closeHostDb();
}, 60_000);

describe('D-224: the route exists at Backoffice only', () => {
	it('Directus answers 404 ROUTE_NOT_FOUND to its own admin', async () => {
		const res = await get('directus', await adminToken('directus'));
		expect(res.status).toBe(404);
		expect(code(res)).toBe('ROUTE_NOT_FOUND');
	});
});

describe('admin (US1)', () => {
	it('200 with the nine sections, an overall level, the instance, the vendor and the Backoffice migrations', async () => {
		const answer = await status();

		expect(Object.keys(answer.sections)).toEqual(SECTIONS);
		expect(LEVELS).toContain(answer.status);
		expect(answer.instance).toMatch(/\S/);

		for (const name of SECTIONS) expect(LEVELS).toContain(answer.sections[name].status);

		expect(answer.sections.database.vendor).toBe(VENDOR);
		if (['postgres', 'mysql', 'sqlite'].includes(VENDOR)) expect(answer.sections.database.version).toMatch(/\d/);

		const { migrations } = answer.sections;
		expect(migrations).toMatchObject({ status: 'ok', missing: [], unknown: [] });
		expect(migrations.total).toBeGreaterThan(0);
		expect(migrations.applied).toBe(migrations.total);
	});

	it('a failed index shows by collection and name only, at warn; it is gone once deleted (FR-010)', async () => {
		const created = await appRequest('backoffice', 'POST', `/backoffice/collections/${C}/indexes`, {
			fields: ['provider'],
			unique: true,
		});
		failedIndex = created.data.name as string;
		const item = { collection: C, name: failedIndex };

		await until(
			async () => (await appRequest('backoffice', 'GET', `/backoffice/collections/${C}/indexes`)).data,
			(rows: { name: string; status: string }[]) => rows.find((r) => r.name === failedIndex)?.status === 'failed',
		);

		const { indexes } = (await status()).sections;
		expect(indexes.status).toBe('warn');
		expect(indexes.failed).toBeGreaterThanOrEqual(1);
		expect(indexes.items).toContainEqual(item);
		for (const row of indexes.items) expect(Object.keys(row)).toEqual(['collection', 'name']);

		await appRequest('backoffice', 'DELETE', `/backoffice/collections/${C}/indexes/${failedIndex}`);
		failedIndex = undefined;

		const after = (await status()).sections.indexes;
		expect(after.items).not.toContainEqual(item);
		if (after.failed === 0) expect(after.status).toBe('ok');
	});

	it('an active manual flow counts once loaded, and the answer never comes from the shared cache (FR-022)', async () => {
		// No `no-store`: the request may be answered from the response cache (CACHE_ENABLED in the parity env).
		const cacheable = { 'cache-control': 'max-age=0' };
		const before = (await status(admin, cacheable)).sections.flows;
		const flow = await appRequest('backoffice', 'POST', '/flows', {
			name: `parity status ${run}`,
			icon: 'bolt',
			status: 'active',
			trigger: 'manual',
			accountability: 'all',
			options: { collections: [C] },
		});

		try {
			const after = await until(
				async () => (await status(admin, cacheable)).sections.flows,
				(flows: any) => flows.active === before.active + 1 && flows.loaded === flows.active,
			);
			expect(after.by_trigger.manual).toBe((before.by_trigger.manual ?? 0) + 1);
		} finally {
			await appRequest('backoffice', 'DELETE', `/flows/${flow.data.id}`);
		}
	});

	// SQLite: the host cannot write the containers' file on Linux CI.
	it.skipIf(SQLITE)('an extension row whose folder is gone is missing, at warn', async () => {
		const id = randomUUID();
		const folder = `parity-status-missing-${run}`;
		await hostDb()('directus_extensions').insert({ id, enabled: true, folder, source: 'local', bundle: null });

		try {
			const { extensions } = (await status()).sections;
			expect(extensions.status).toBe('warn');
			expect(extensions.missing_total).toBeGreaterThanOrEqual(1);
			if (extensions.missing_total <= 20) expect(extensions.missing).toContain(folder);
		} finally {
			await hostDb()('directus_extensions').where({ id }).delete();
		}
	});
});

describe('every instance (D-224.2, US6)', () => {
	const nameAt = async (url: string) => {
		const res = await capture(url, { path: PATH, headers: { authorization: `Bearer ${admin}` } });
		expect(res.status, res.text).toBe(200);
		return data(res).instance as string;
	};

	it('one coordinator, the instance that answered, with its nine sections; every listed node answers', async () => {
		// A node stopped by an earlier test file without a clean shutdown stays listed up to 30 s (FR-041).
		const answer = await until(status, (a: any) => a.instances.every((i: any) => i.answered), 45_000);
		const coordinators = answer.instances.filter((i: any) => i.coordinator);

		expect(answer.peers_unreachable).toBe(false);
		expect(coordinators).toHaveLength(1);
		expect(coordinators[0]).toMatchObject({ name: answer.instance, answered: true });
		expect(coordinators[0].sections).toEqual(answer.sections);

		for (const instance of answer.instances) {
			expect(Object.keys(instance.sections), instance.name).toEqual(SECTIONS);
			expect(LEVELS).toContain(instance.status);
			// A peer reads its sections in the system context: no section may lack rights (Indexes did, 040 lượt 4).
			for (const key of SECTIONS) expect(instance.sections[key].error, `${instance.name} ${key}`).not.toBe('FORBIDDEN');
		}
	});

	it.skipIf(!process.env['BACKOFFICE_URL_2'])(
		'the second Backoffice of profile multi is listed by its hostname',
		async () => {
			const name = await nameAt(process.env['BACKOFFICE_URL_2']!);
			const answer = await until(status, (a: any) => a.instances.some((i: any) => i.name === name && i.answered));
			expect(answer.instances.find((i: any) => i.name === name).coordinator).toBe(false);
		},
	);

	it.skipIf(!profileUrls('cache-config'))(
		'a node on another bus namespace (cache-config) is never listed',
		async () => {
			const other = await nameAt(profileUrls('cache-config')!.backofficeUrl!);
			expect((await status()).instances.map((i: any) => i.name)).not.toContain(other);
		},
	);
});

describe('who may call, and nothing secret (US2)', () => {
	it('401 without a token and with a share session, 403 for a user who is not admin; no data', async () => {
		const none = await get('backoffice');
		expect([none.status, code(none)]).toEqual([401, 'INVALID_CREDENTIALS']);

		const role = await createRole(`parity status reader ${run}`, { app: true });
		const token = `parity-status-reader-${run}`;
		await createUser('status-reader', { role, token });
		const forbidden = await get('backoffice', token);
		expect([forbidden.status, code(forbidden)]).toEqual([403, 'FORBIDDEN']);

		const item = (await appRequest('backoffice', 'POST', `/items/${C}`, { provider: 'share' })).data.id;
		const share = (await appRequest('backoffice', 'POST', '/shares', { name: 'parity status', collection: C, item }))
			.data.id;

		try {
			const login = await capture(base.backoffice, {
				method: 'POST',
				path: '/shares/auth',
				body: { share, mode: 'json' },
			});
			expect(login.status, login.text).toBe(200);
			const shared = await get('backoffice', data(login).access_token);
			expect([shared.status, code(shared)]).toEqual([401, 'INVALID_CREDENTIALS']);
		} finally {
			await appRequest('backoffice', 'DELETE', `/shares/${share}`);
		}

		for (const res of [none, forbidden]) expect((res.json as { data?: unknown }).data).toBeUndefined();
	});

	it('admin by static token and by a named API token: 200', async () => {
		const role = await createRole(`parity status admin ${run}`, { admin: true, app: true });
		const token = `parity-status-admin-${run}`;
		await createUser('status-admin', { role, token });
		expect(Object.keys((await status(token)).sections)).toEqual(SECTIONS);

		const named = await capture(base.backoffice, {
			method: 'POST',
			path: '/backoffice/users/me/tokens',
			headers: { authorization: `Bearer ${token}` },
			body: { name: 'status', expires: null },
		});
		expect(named.status, named.text).toBe(200);
		// The token row goes with the user (cleanupFixtures, D-221.3).
		expect(Object.keys((await status(data(named).token)).sections)).toEqual(SECTIONS);
	});

	it('no secret, host, user or path of the env files in the answer (SC-003)', async () => {
		const sensitive =
			/^(SECRET|ADMIN_PASSWORD|ADMIN_TOKEN|DB_(HOST|USER|PASSWORD|DATABASE|FILENAME|CONNECTION_STRING)|REDIS(_HOST|_USERNAME|_PASSWORD)?|STORAGE_[A-Z0-9]+_(KEY|SECRET|BUCKET|ENDPOINT|ROOT)|EXTENSIONS_PATH)$/;
		const values = new Set<string>();

		for (const file of [`${vendor}.env`, 'extensions.env']) {
			for (const line of readFileSync(new URL(`../../env/${file}`, import.meta.url), 'utf8').split('\n')) {
				const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
				if (!match || !sensitive.test(match[1]!)) continue;

				const value = match[2]!.replace(/^"(.*)"$/, '$1');
				values.add(value);

				if (/^[a-z]+:\/\//.test(value)) {
					const url = new URL(value);
					for (const part of [url.hostname, url.username, url.password]) values.add(decodeURIComponent(part));
				}
			}
		}

		const answer = await status();
		// The vendor name and the cache store are shown on purpose (FR-018 closed list); in the parity env they are also
		// the DB user (`postgres`) and the Redis host (`redis`).
		const shown = new Set([answer.sections.database.vendor, answer.sections.cache.store]);
		const body = JSON.stringify(answer);
		const leaks = [...values].filter((v) => v.length > 2 && !/^\d+$/.test(v) && !shown.has(v) && body.includes(v));

		expect(values.size).toBeGreaterThan(3);
		expect(leaks).toEqual([]);
	});

	it('two calls write nothing to the database (FR-023, Principle V)', async () => {
		const row = await hostDb()('directus_users').where({ email: 'admin@example.com' }).first();
		const jwt = signAccessToken({ id: row.id, role: row.role, app_access: true, admin_access: true });

		const before = await snapshot(hostDb());
		await status(jwt);
		await status(jwt);
		expect(await snapshot(hostDb())).toEqual(before);
	});
});
