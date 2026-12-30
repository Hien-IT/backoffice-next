// Feature 010, US1 (spec FR-010 to FR-012, FR-014, contracts/system-api.md §1): /settings at both apps. Reads go to
// both apps at once; writes run as scenarios (Directus, then Backoffice) with the settings row each app leaves. The
// owner report goes to the test registry (COMPLIANCE_URL of the env): Directus sends one, Backoffice none (D-38).
// Changes made at one app take effect at the other (password policy, failed logins, /server/info).
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { urls } from '../auth/fixtures.js';
import { assertSameTranscripts, scenario } from '../auth/scenario.js';
import { registryPort } from '../config.js';
import { type AppName, appRequest } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { capture } from '../parity.js';
import { attachPolicy, cleanup, createPolicy, createUser, type TestUser } from '../permissions/fixtures.js';
import { admin, call, comparable, same, snap, warnLines, warnLinesAfter } from './helpers.js';

const [vendor] = getDbsToTest();

const OWNER_FIELDS = ['project_owner', 'project_usage', 'org_name', 'product_updates', 'project_status'];

const WRITTEN = [
	'project_name',
	'project_color',
	'project_logo',
	'theme_light_overrides',
	'custom_css',
	'auth_password_policy',
	'auth_login_attempts',
	'storage_asset_presets',
	'bo_default_save_action',
	...OWNER_FIELDS,
];

let original: Record<string, unknown>;
let appUser: TestUser; // app access: the minimal read of directus_settings
let updater: TestUser; // update on directus_settings, no read (no app access)

const bearer = (user: TestUser) => ({ authorization: `Bearer ${user.token}` });
const settingsRow = async () => comparable(await hostDb()('directus_settings').select(WRITTEN).orderBy('id').first());
const ownerReports = async () =>
	(await (await fetch(`http://127.0.0.1:${registryPort}/v1/owner`)).json()) as { count: number };

beforeAll(async () => {
	original = await hostDb()('directus_settings').select(WRITTEN).orderBy('id').first();

	const appPolicy = await createPolicy('directus', 'settings-app', { app: true });
	const updatePolicy = await createPolicy('directus', 'settings-update', {
		permissions: [{ collection: 'directus_settings', action: 'update', fields: ['*'], permissions: {} }],
	});

	appUser = await createUser('directus', 'settings-app');
	updater = await createUser('directus', 'settings-updater');
	await attachPolicy('directus', appPolicy, { user: appUser.id });
	await attachPolicy('directus', updatePolicy, { user: updater.id });
}, 300_000);

/** Puts the settings of the parity database back through Directus, as they were before this file. */
async function restore() {
	const { project_status: _s, ...values } = original;
	await appRequest('directus', 'PATCH', '/settings', values);
	await hostDb()('directus_settings').update({ project_status: original['project_status'] ?? null });
}

afterAll(async () => {
	await restore();
	await cleanup();
	await closeHostDb();
}, 120_000);

describe('GET /settings at both apps', () => {
	it('admin: whole row, fields, meta; app access user: the minimal read; public: 403', async () => {
		const headers = await admin();

		await same({ path: '/settings', headers });
		await same({ path: '/settings?fields=project_name,project_color,public_background.id', headers });
		await same({ path: '/settings?fields=*&meta=*', headers });
		await same({ path: '/settings?fields=project_name', headers: bearer(appUser) });
		await same({ path: '/settings' });
	});

	it('D-262: app access reads the settings fields the app needs, Directus gives every field', async () => {
		const read = async (path: string) => {
			const answers = await scenario(urls(), (ctx) => call(ctx, { path, headers: bearer(appUser) }));
			return { directus: answers.directus, backoffice: answers.backoffice };
		};

		const all = await read('/settings');
		const [directus, backoffice] = [all.directus, all.backoffice].map((res) => (res.json as any).data);
		const left = Object.keys(directus).filter((field) => !(field in backoffice));

		// The same values for the fields both have, nothing that only Backoffice has.
		expect(backoffice).toEqual(Object.fromEntries(Object.keys(backoffice).map((field) => [field, directus[field]])));
		expect(Object.keys(backoffice)).toEqual(expect.arrayContaining(['project_name', 'module_bar', 'default_language']));
		expect(left).toEqual(
			expect.arrayContaining([
				'ai_openai_api_key',
				'auth_login_attempts',
				'auth_password_policy',
				'project_owner',
				'public_registration_role',
			]),
		);

		const one = await read('/settings?fields=auth_login_attempts');
		expect([one.directus.status, one.backoffice.status]).toEqual([200, 403]);

		const own = await read('/permissions/me/directus_settings');
		expect([own.directus.status, own.backoffice.status]).toEqual([200, 200]);
	});

	it('OPTIONS and HEAD like the Directus router', async () => {
		const headers = await admin();

		await same({ method: 'OPTIONS', path: '/settings' });
		await same({ method: 'OPTIONS', path: '/settings/owner' });
		await same({ method: 'OPTIONS', path: '/settings/other' });
		await same({ method: 'HEAD', path: '/settings', headers });
	});
});

describe('PATCH /settings as scenarios', () => {
	afterEach(restore, 60_000);

	it('admin: branding and theme written, the row and the response read again match', async () => {
		const transcripts = await scenario(urls(), async (ctx) => {
			const headers = await admin();
			const patched = await call(ctx, {
				method: 'PATCH',
				path: '/settings?fields=project_name,project_color,theme_light_overrides,custom_css',
				headers,
				body: {
					project_name: 'Parity Project',
					project_color: '#112233',
					theme_light_overrides: { primary: '#ff0000' },
					custom_css: 'body { color: red; }',
				},
			});

			const row = await settingsRow();
			await restore();
			return { patched: snap(patched, '/settings'), row };
		});

		assertSameTranscripts(transcripts, 'PATCH /settings');
	});

	it('update without read: 204 without a body; bad field: same error', async () => {
		const transcripts = await scenario(urls(), async (ctx) => {
			const ok = await call(ctx, {
				method: 'PATCH',
				path: '/settings',
				headers: bearer(updater),
				body: { project_descriptor: 'by updater' },
			});
			const bad = await call(ctx, {
				method: 'PATCH',
				path: '/settings',
				headers: await admin(),
				body: { project_name: 'x'.repeat(5000) },
			});
			const row = await settingsRow();
			await restore();
			return { ok: snap(ok, '/settings'), bad: snap(bad, '/settings'), row };
		});

		assertSameTranscripts(transcripts, 'PATCH /settings without read');
		expect(transcripts.backoffice.ok.status).toBe(204);
	});
});

// Spec 046 (D-252): a column of a Backoffice migration, a plain field at Directus.
describe('bo_default_save_action (spec 046)', () => {
	const FIELD = 'bo_default_save_action';
	const path = `/settings?fields=${FIELD}`;
	const patch = (app: AppName, value: string | null) => appRequest(app, 'PATCH', '/settings', { [FIELD]: value });

	afterEach(restore, 60_000);

	it('admin: every value, null, an unknown string and a string over 255 characters write alike', async () => {
		const values = ['save-and-quit', 'save-and-stay', 'save-and-create-new', null, 'nonsense', 'x'.repeat(300)];

		const transcripts = await scenario(urls(), async (ctx) => {
			const headers = await admin();
			const answers = [];

			for (const value of values) {
				const patched = await call(ctx, { method: 'PATCH', path, headers, body: { [FIELD]: value } });
				const row = await hostDb()('directus_settings').select(FIELD).orderBy('id').first();
				answers.push({ patched: snap(patched, '/settings'), row });
			}

			await restore();
			return { answers };
		});

		assertSameTranscripts(transcripts, `PATCH ${path}`);

		const { answers } = transcripts.backoffice;
		// The API takes any string (FR-019); the app reads an unknown one as not chosen.
		expect(answers.slice(0, 5).map(({ patched }) => patched.status)).toEqual([200, 200, 200, 200, 200]);
		expect(answers.slice(0, 5).map(({ row }) => row[FIELD])).toEqual(values.slice(0, 5));
		// SQLite does not check the length of a string column.
		if (vendor !== 'sqlite3') expect(answers[5]!.patched.status).toBe(400);
	});

	it('the field is a select with its en-US and vi-VN labels at both apps', async () => {
		const { backoffice } = await same({ path: `/fields/directus_settings/${FIELD}`, headers: await admin() });
		const field = (backoffice.json as any).data;

		expect(field).toMatchObject({ type: 'string', meta: { interface: 'select-dropdown', width: 'half', note: null } });
		expect(field.meta.options.choices.map((choice: any) => choice.value)).toEqual([
			'save-and-quit',
			'save-and-stay',
			'save-and-create-new',
		]);
		expect(field.meta.translations.map((t: any) => t.language)).toEqual(['en-US', 'vi-VN']);
	});

	it.each(['directus', 'backoffice'] as const)(
		'written at %s: app access alone reads the value at both apps, and may not write it (FR-005)',
		async (writer) => {
			await patch(writer, 'save-and-stay');
			const headers = bearer(appUser);

			const { directus, backoffice } = await same({ path, headers });
			expect([directus.status, backoffice.status]).toEqual([200, 200]);
			expect((backoffice.json as any).data).toEqual({ [FIELD]: 'save-and-stay' });

			// What the app sends: no `fields`.
			const whole = await capture(urls().backoffice, { path: '/settings', headers });
			expect((whole.json as any).data).toMatchObject({ [FIELD]: 'save-and-stay' });

			const refused = await same({ method: 'PATCH', path, headers, body: { [FIELD]: 'save-and-quit' } });
			expect(refused.backoffice.status).toBe(403);
		},
	);

	it('GET /server/info does not carry it', async () => {
		await patch('backoffice', 'save-and-stay');
		const { directus, backoffice } = await same({ path: '/server/info' });
		for (const res of [directus, backoffice]) expect(JSON.stringify(res.json)).not.toContain(FIELD);
	});
});

describe('POST /settings/owner (FR-012, D-38)', () => {
	afterEach(restore, 60_000);

	it('same row and response at both apps; Directus reports to COMPLIANCE_URL, Backoffice does not', async () => {
		const reports: Record<AppName, number> = { directus: 0, backoffice: 0 };
		const warnings = warnLines('backoffice-api', 'owner report is out of scope');

		const transcripts = await scenario(urls(), async (ctx) => {
			const before = (await ownerReports()).count;
			const res = await call(ctx, {
				method: 'POST',
				path: '/settings/owner',
				headers: await admin(),
				body: {
					project_owner: 'owner@example.com',
					project_usage: 'commercial',
					org_name: 'Parity',
					product_updates: true,
				},
			});

			// The report is sent without waiting (sendReport is not awaited by Directus).
			await new Promise((resolve) => setTimeout(resolve, 1_000));
			reports[ctx.app] = (await ownerReports()).count - before;
			const row = await settingsRow();
			await restore();
			return { res: snap(res, '/settings/owner'), row };
		});

		assertSameTranscripts(transcripts, 'POST /settings/owner');
		expect(transcripts.backoffice.row).toMatchObject({ project_owner: 'owner@example.com', project_status: null });
		expect(reports).toEqual({ directus: 1, backoffice: 0 });
		expect(await warnLinesAfter('backoffice-api', 'owner report is out of scope', warnings + 1)).toBe(warnings + 1);
	});

	it('a user without update permission on directus_settings: same error', async () => {
		await same({
			method: 'POST',
			path: '/settings/owner',
			headers: bearer(appUser),
			body: { project_owner: 'x@example.com', project_usage: null, org_name: null, product_updates: false },
		});
	});
});

describe('settings written at one app take effect at the other (FR-014)', () => {
	afterEach(restore, 60_000);

	const pairs: [AppName, AppName][] = [
		['backoffice', 'directus'],
		['directus', 'backoffice'],
	];

	it.each(pairs)('project_name written at %s is the project name of /server/info at %s', async (writer, reader) => {
		await appRequest(writer, 'PATCH', '/settings', { project_name: `Parity ${writer}` });
		const res = await capture(urls()[reader], { path: '/server/info', headers: { 'cache-control': 'no-store' } });
		expect((res.json as any).data.project.project_name).toBe(`Parity ${writer}`);
	});

	// D-219.1: only Directus checks the settings regex; Backoffice takes the password.
	it.each(pairs)('auth_password_policy written at %s: a weak password at %s', async (writer, reader) => {
		const user = await createUser('directus', 'settings-policy');
		await appRequest(writer, 'PATCH', '/settings', { auth_password_policy: '/^.{20,}$/' });

		const res = await capture(urls()[reader], {
			method: 'PATCH',
			path: `/users/${user.id}`,
			headers: await admin(),
			body: { password: 'short-password' },
		});

		if (reader === 'directus') {
			expect(res.status).toBe(400);
			expect((res.json as any).errors[0].extensions.code).toBe('FAILED_VALIDATION');
		} else {
			expect(res.status, res.text).toBe(200);
		}
	});

	it.each(pairs)('auth_login_attempts written at %s suspends the user at %s', async (writer, reader) => {
		const user = await createUser('directus', 'settings-attempts');
		await appRequest(writer, 'PATCH', '/settings', { auth_login_attempts: 2 });

		for (let i = 0; i < 3; i++) {
			await capture(urls()[reader], {
				method: 'POST',
				path: '/auth/login',
				body: { email: user.email, password: 'wrong' },
			});
		}

		expect((await hostDb()('directus_users').select('status').where({ id: user.id }).first()).status).toBe('suspended');
	});
});
