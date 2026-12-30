// Spec 044 (contracts/api.md, contracts/validation.md, contracts/tests.md): the filter operators _ieq, _nieq and
// _nicontains. Directus 11.17.4 refuses them on every type (400 INVALID_QUERY, T002): each request goes to both apps,
// the difference is accepted as D-250 and the Backoffice body is checked against the expected items. Rules checked
// outside the database (validation, the Condition step of a flow) ignore the operators at Directus (D-250.5), and a row
// filter with one is refused by /permissions at Backoffice only (D-250.2). Requests without the operators stay
// identical (FR-014).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, appRequest, appUrl, type AppName } from '../directus-api.js';
import { cleanupFlows, seedFlow } from '../flows/helpers.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { assertParity, capture, parity, type ParityRequest, type ParityResult } from '../parity.js';
import {
	attachPolicy,
	cleanup,
	createField,
	createPolicy,
	createUser,
	createUserCollection,
	type TestUser,
} from '../permissions/fixtures.js';

const run = Math.random().toString(16).slice(2, 10);
const MAIN = `parity_insensitive_${run}`;
const RULES = `parity_insensitive_rules_${run}`;
const CATEGORIES = `parity_insensitive_categories_${run}`;
const COUNTRIES = `parity_insensitive_countries_${run}`;

const vendor = getDbsToTest()[0] ?? 'postgres';

const OPERATORS = ['_ieq', '_nieq', '_nicontains'] as const;
const A = 'aaaaaaaa-0000-4000-8000-000000000001';

const json = (value: unknown) => encodeURIComponent(JSON.stringify(value));

/** `code` of each item by its name. */
const CODES: Record<string, string | null> = {
	upper: 'ABC',
	lower: 'abc',
	other: 'Abd',
	null: null,
	empty: '',
	one: '1',
	true: 'true',
	TRUE: 'TRUE',
	five: '5',
	fiveabc: '5abc',
	percent: 'a%c',
	nulltext: 'null',
	danang: 'Đà Nẵng',
	danang_upper: 'ĐÀ NẴNG',
	danang_lower: 'đà nẵng',
	danang_plain: 'Da Nang',
};

const EXTRA: Record<string, Record<string, unknown>> = {
	upper: { body: 'Long TEXT', tags: ['Red', 'BLUE'], total: 5, ref: A, secret: 'x', country: 'Vn', category: 0 },
	lower: { body: 'long text', tags: ['red'], total: 6, ref: A, secret: 'x', country: 'us', category: 1 },
	other: { body: 'Other', tags: ['green'], total: 7, country: 'us', category: 1 },
};

/** Oracle stores an empty string as null. */
const isNull = (name: string) => CODES[name] === null || (vendor === 'oracle' && CODES[name] === '');
const allBut = (...names: string[]) =>
	Object.keys(CODES)
		.filter((name) => !isNull(name) && !names.includes(name))
		.sort();

let token: string;
let reader: TestUser; // reads id and name only
let viewer: TestUser; // reads the items with total >= 6
const flows: string[] = [];

const auth = (value = token) => ({ authorization: `Bearer ${value}` });

beforeAll(async () => {
	token = await adminToken('directus');

	await appRequest('directus', 'POST', '/collections', {
		collection: COUNTRIES,
		schema: {},
		meta: { hidden: true },
		fields: [
			{ field: 'iso', type: 'string', meta: {}, schema: { is_primary_key: true } },
			{ field: 'label', type: 'string' },
		],
	});

	await createUserCollection(CATEGORIES, [{ field: 'label', type: 'string' }]);

	await createUserCollection(MAIN, [
		{ field: 'name', type: 'string' },
		{ field: 'code', type: 'string' },
		{ field: 'body', type: 'text' },
		{ field: 'tags', type: 'csv', meta: { special: ['cast-csv'] } },
		{ field: 'total', type: 'integer' },
		{ field: 'price', type: 'decimal' },
		{ field: 'active', type: 'boolean' },
		{ field: 'at', type: 'timestamp', meta: { interface: 'datetime' } },
		// Without the special both apps read the char(36) column of MySQL and SQLite as a string field.
		{ field: 'ref', type: 'uuid', meta: { special: ['uuid'] } },
		{ field: 'meta', type: 'json', meta: { special: ['cast-json'] } },
		{ field: 'pass', type: 'hash', meta: { special: ['hash', 'conceal'] } },
		{ field: 'secret', type: 'string', meta: { special: ['conceal'] } },
	]);

	await createField(MAIN, { field: 'country', type: 'string', meta: { special: ['m2o'] } });
	await createField(MAIN, { field: 'category', type: 'integer', meta: { special: ['m2o'] } });
	await createField(CATEGORIES, { field: 'items', type: 'alias', meta: { special: ['o2m'] } });
	await appRequest('directus', 'POST', '/relations', {
		collection: MAIN,
		field: 'country',
		related_collection: COUNTRIES,
	});
	await appRequest('directus', 'POST', '/relations', {
		collection: MAIN,
		field: 'category',
		related_collection: CATEGORIES,
		meta: { one_field: 'items' },
	});

	await createUserCollection(RULES, [
		{ field: 'same', type: 'string', meta: { validation: { _and: [{ same: { _ieq: 'VN' } }] } } },
		{ field: 'differs', type: 'string', meta: { validation: { _and: [{ differs: { _nieq: 'VN' } }] } } },
		{ field: 'without', type: 'string', meta: { validation: { _and: [{ without: { _nicontains: 'TEST' } }] } } },
		{ field: 'free', type: 'string' },
	]);

	await appRequest('directus', 'POST', `/items/${COUNTRIES}`, [
		{ iso: 'Vn', label: 'Việt Nam' },
		{ iso: 'us', label: 'USA' },
	]);

	const categories = (
		(await appRequest('directus', 'POST', `/items/${CATEGORIES}`, [{ label: 'First' }, { label: 'Second' }])).data as {
			id: number;
		}[]
	).map((row) => row.id);

	await appRequest(
		'directus',
		'POST',
		`/items/${MAIN}`,
		Object.entries(CODES).map(([name, code]) => {
			const extra = EXTRA[name] ?? {};
			return { name, code, ...extra, category: 'category' in extra ? categories[extra['category'] as number] : null };
		}),
	);

	await appRequest('directus', 'POST', `/items/${RULES}`, { same: 'vn', differs: 'us', without: 'a', free: 'row' });

	reader = await createUser('directus', 'ins-reader');
	const readerPolicy = await createPolicy('directus', 'ins-reader', {
		permissions: [{ collection: MAIN, action: 'read', fields: ['id', 'name'], permissions: {} }],
	});
	await attachPolicy('directus', readerPolicy, { user: reader.id });

	viewer = await createUser('directus', 'ins-viewer');
	const viewerPolicy = await createPolicy('directus', 'ins-viewer', {
		permissions: [{ collection: MAIN, action: 'read', fields: ['*'], permissions: { total: { _gte: 6 } } }],
	});
	await attachPolicy('directus', viewerPolicy, { user: viewer.id });
}, 300_000);

afterAll(async () => {
	await cleanupFlows(flows);
	await cleanup();
	await appRequest('directus', 'DELETE', `/collections/${COUNTRIES}`);
}, 300_000);

const names = (result: ParityResult) =>
	((result.backoffice.json as { data: { name: string }[] }).data ?? []).map((row) => row.name).sort();

/** A request with one of the operators: Directus 400 INVALID_QUERY (D-250), only accepted differences. */
async function insensitive(req: ParityRequest): Promise<ParityResult> {
	const result = await parity({ ...req, headers: { ...auth(), 'cache-control': 'no-store', ...req.headers } });
	expect(result.differences, JSON.stringify(result.differences)).toEqual([]);
	expect(result.directus.status, result.directus.text).toBe(400);
	expect((result.directus.json as any).errors[0].extensions.code).toBe('INVALID_QUERY');
	expect(result.accepted.map((d) => d.id)).toContain('D-250');
	return result;
}

async function filtered(filter: unknown, bearer = token): Promise<string[]> {
	const result = await insensitive({
		path: `/items/${MAIN}?fields=name&limit=-1&filter=${json(filter)}`,
		headers: auth(bearer),
	});
	expect(result.backoffice.status, result.backoffice.text).toBe(200);
	return names(result);
}

/** One request to one app, for the paths outside the D-250 entries. */
const at = (app: AppName, req: ParityRequest) =>
	capture(appUrl(app), { ...req, headers: { ...auth(), 'cache-control': 'no-store', ...req.headers } });

const errorOf = (captured: { json: unknown }) => {
	const error = (captured.json as any).errors[0];
	return { code: error.extensions.code as string, message: error.message as string };
};

type Case = [string, Record<string, unknown>, string[]];

const CSV_IEQ: Case = ['csv is compared as its text', { tags: { _ieq: 'red,blue' } }, ['upper']];

const CASES: Case[] = [
	['string _ieq', { code: { _ieq: 'aBc' } }, ['lower', 'upper']],
	['string _nieq: a null item never matches', { code: { _nieq: 'aBc' } }, allBut('upper', 'lower')],
	['string _nicontains', { code: { _nicontains: 'B' } }, allBut('upper', 'lower', 'other', 'fiveabc')],
	['_ieq null is "is null"', { code: { _ieq: null } }, Object.keys(CODES).filter(isNull).sort()],
	['_nieq null is "is not null"', { code: { _nieq: null } }, allBut()],
	['_nicontains null is the text null', { code: { _nicontains: null } }, allBut('nulltext')],
	['the text "null" is null too, as for _eq', { code: { _ieq: 'null' } }, Object.keys(CODES).filter(isNull).sort()],
	['a boolean is compared as text', { code: { _ieq: true } }, ['TRUE', 'true']],
	['the text "true" is a boolean after parsing', { code: { _ieq: 'true' } }, ['TRUE', 'true']],
	['a number is compared as text', { code: { _ieq: 5 } }, ['five']],
	['a digit text', { code: { _ieq: '1' } }, ['one']],
	['_ieq: % is a plain character', { code: { _ieq: 'A%C' } }, ['percent']],
	[
		'_nicontains: % is a wildcard, as in _icontains',
		{ code: { _nicontains: 'A%C' } },
		allBut('upper', 'lower', 'fiveabc', 'percent'),
	],
	['a quote and a semicolon are data', { code: { _ieq: `a'"; drop table x --` } }, []],
	['$FIELD(...) is a plain text here', { code: { _ieq: '$FIELD(body)' } }, []],
	['text', { body: { _nicontains: 'LONG' } }, ['other']],
	// Oracle: see the CLOB test below.
	...(vendor === 'oracle' ? [] : [CSV_IEQ]),
	['csv _nicontains', { tags: { _nicontains: 'RED' } }, ['other']],
	['a many-to-one field with a string key', { country: { _ieq: 'VN' } }, ['upper']],
	['a many-to-one field with a string key, _nieq', { country: { _nieq: 'VN' } }, ['lower', 'other']],
	['through a many-to-one', { country: { label: { _nicontains: 'usa' } } }, ['upper']],
	['_and', { _and: [{ code: { _ieq: 'ABC' } }, { total: { _gt: 5 } }] }, ['lower']],
	['_or', { _or: [{ code: { _ieq: 'ABD' } }, { total: { _eq: 5 } }] }, ['other', 'upper']],
];

describe(`_ieq, _nieq, _nicontains on ${vendor}`, () => {
	it.each(CASES)('%s', async (_name, filter, expected) => {
		expect(await filtered(filter)).toEqual(expected);
	});

	// Oracle stores `text` and `csv` as CLOB, which no `=` can compare (FR-003); the _nicontains cases above work there.
	it.runIf(vendor === 'oracle')('text and csv on Oracle: _ieq and _nieq fail as _eq does at both apps', async () => {
		for (const [field, value] of [
			['body', 'other'],
			['tags', 'red,blue'],
		] as const) {
			const path = (operator: string) =>
				`/items/${MAIN}?fields=name&filter=${json({ [field]: { [operator]: value } })}`;

			for (const [app, operator] of [
				['directus', '_eq'],
				['backoffice', '_eq'],
				['backoffice', '_ieq'],
				['backoffice', '_nieq'],
			] as const) {
				const answer = await at(app, { path: path(operator) });
				expect(answer.status, `${app} ${field} ${operator}: ${answer.text}`).toBe(500);
				expect(errorOf(answer).message).toContain('ORA-00932');
			}

			for (const operator of ['_ieq', '_nieq']) {
				const nulls = await at('backoffice', {
					path: `/items/${MAIN}?fields=name&filter=${json({ [field]: { [operator]: null } })}`,
				});
				expect(nulls.status, `${field} ${operator} null: ${nulls.text}`).toBe(200);
			}
		}
	});

	it('letters with marks follow the database; every value finds its own item (FR-003, SC-003)', async () => {
		const found = await filtered({ code: { _ieq: 'Đà Nẵng' } });

		// MySQL: the collation of the environment, utf8mb4_unicode_ci, keeps Đ and D apart (utf8mb4_0900_ai_ci does not).
		if (['postgres', 'mysql'].includes(vendor)) expect(found).toEqual(['danang', 'danang_lower', 'danang_upper']);
		// SQLite folds ASCII letters only.
		else if (vendor === 'sqlite3') expect(found).toEqual(['danang']);

		for (const [name, code] of Object.entries(CODES)) {
			if (code === null || code === '' || code === 'null') continue;
			expect(await filtered({ code: { _ieq: code } }), code).toContain(name);
			expect(await filtered({ code: { _nieq: code } }), code).not.toContain(name);
		}
	});

	it('_some, _none and deep on the related items', async () => {
		const some = await insensitive({
			path: `/items/${CATEGORIES}?fields=label&filter=${json({ items: { _some: { code: { _ieq: 'aBC' } } } })}&sort=label`,
		});
		expect((some.backoffice.json as any).data).toEqual([{ label: 'First' }, { label: 'Second' }]);

		const none = await insensitive({
			path: `/items/${CATEGORIES}?fields=label&filter=${json({ items: { _none: { code: { _ieq: 'ABD' } } } })}`,
		});
		expect((none.backoffice.json as any).data).toEqual([{ label: 'First' }]);

		const deep = await insensitive({
			path: `/items/${CATEGORIES}?fields=label,items.name&sort=label&deep=${json({ items: { _filter: { code: { _nieq: 'abc' } } } })}`,
		});
		expect((deep.backoffice.json as any).data).toEqual([
			{ label: 'First', items: [] },
			{ label: 'Second', items: [{ name: 'other' }] },
		]);
	});

	it('SEARCH, filter_count, aggregate, ?export=csv and /utils/export use the same condition', async () => {
		const filter = { code: { _ieq: 'aBc' } };

		const search = await insensitive({
			method: 'SEARCH',
			path: `/items/${MAIN}`,
			body: { query: { fields: ['name'], filter } },
		});
		expect(names(search)).toEqual(['lower', 'upper']);

		const counted = await insensitive({ path: `/items/${MAIN}?limit=1&meta=filter_count&filter=${json(filter)}` });
		expect((counted.backoffice.json as any).meta.filter_count).toBe(2);

		const aggregated = await insensitive({ path: `/items/${MAIN}?aggregate[count]=*&filter=${json(filter)}` });
		expect(Number((aggregated.backoffice.json as any).data[0].count)).toBe(2);

		const csv = await insensitive({ path: `/items/${MAIN}?fields=name&export=csv&sort=name&filter=${json(filter)}` });
		expect(csv.backoffice.text.trim().split('\n')).toEqual(['"name"', '"lower"', '"upper"']);

		// Both answer 204 and run the export as a job, so each app is asked on its own: Directus fails inside the job.
		const title = `parity-insensitive-${run}`;
		const body = { format: 'csv', query: { filter, fields: ['name'], sort: ['name'] }, file: { title } };
		const exported = await at('backoffice', { method: 'POST', path: `/utils/export/${MAIN}`, body });
		expect(exported.status, exported.text).toBe(204);

		let files: { id: string }[] = [];

		for (let i = 0; i < 40 && files.length === 0; i++) {
			await new Promise((resolve) => setTimeout(resolve, 250));
			files = (await appRequest('directus', 'GET', `/files?filter=${json({ title: { _eq: title } })}&fields=id`)).data;
		}

		expect(files).toHaveLength(1);
		const file = await at('backoffice', { path: `/assets/${files[0]!.id}` });
		expect(file.text.trim().split('\n')).toEqual(['"name"', '"lower"', '"upper"']);
		await appRequest('directus', 'DELETE', `/files/${files[0]!.id}`);
	});

	it('requests without the operators and an unknown operator stay identical (FR-014)', async () => {
		for (const filter of [
			{ code: { _eq: 'abc' } },
			{ code: { _neq: 'abc' } },
			{ code: { _eq: null } },
			{ code: { _contains: 'b' } },
			{ code: { _ncontains: 'b' } },
			{ code: { _icontains: 'B' } },
			{ code: { _nistarts_with: 'A' } },
			{ code: { _foo: 'a' } },
			{ total: { _icontains: '5' } },
			{ country: { label: { _icontains: 'USA' } } },
		]) {
			const result = await parity({
				path: `/items/${MAIN}?fields=name&sort=name&limit=-1&filter=${json(filter)}`,
				headers: auth(),
			});
			assertParity(result);
			// D-01 (x-powered-by) only.
			expect(result.accepted.map((d) => d.id).filter((id) => id !== 'D-01')).toEqual([]);
		}
	});
});

describe('where the operators are refused (FR-008, FR-009)', () => {
	it.each(['total', 'price', 'active', 'at', 'ref', 'meta', 'pass', 'category'])(
		'%s: both apps answer the same 400',
		async (field) => {
			for (const operator of OPERATORS) {
				const result = await parity({
					path: `/items/${MAIN}?filter=${json({ [field]: { [operator]: 'a' } })}`,
					headers: auth(),
				});
				assertParity(result);
				expect(result.backoffice.status).toBe(400);
				expect(errorOf(result.backoffice).message).toContain(`does not contain the "${operator}" filter operator`);
			}
		},
	);

	it('an empty string and a list: both apps answer the same 400', async () => {
		for (const operator of OPERATORS) {
			for (const value of ['', ['a']]) {
				const result = await parity({
					path: `/items/${MAIN}?filter=${json({ code: { [operator]: value } })}`,
					headers: auth(),
				});
				assertParity(result);
				expect(result.backoffice.status).toBe(400);
			}
		}
	});

	it('a concealed field: 400 at both, Backoffice names the special as for _eq', async () => {
		const result = await insensitive({ path: `/items/${MAIN}?filter=${json({ secret: { _ieq: 'x' } })}` });
		expect(result.backoffice.status).toBe(400);
		expect(errorOf(result.backoffice)).toEqual({
			code: 'INVALID_QUERY',
			message: 'Invalid query. Field with "conceal" special does not allow the "_ieq" filter operator.',
		});
	});
});

describe('permissions (FR-012, FR-017, D-250.2)', () => {
	it('no read access to the field: the 403 of _eq at both apps; the row filter of the user still applies', async () => {
		for (const operator of ['_eq', ...OPERATORS]) {
			const result = await parity({
				path: `/items/${MAIN}?fields=name&filter=${json({ code: { [operator]: 'abc' } })}`,
				headers: auth(reader.token),
			});
			assertParity(result);
			expect(result.backoffice.status).toBe(403);
		}

		expect(await filtered({ code: { _ieq: 'ABC' } }, viewer.token)).toEqual(['lower']);
		expect(await filtered({ code: { _nicontains: 'x' } }, viewer.token)).toEqual(['lower', 'other']);
	});

	it('a row filter with an operator is refused at Backoffice, saved at Directus; the validation is saved', async () => {
		const policy = await createPolicy('directus', 'ins-perm');
		const row = { policy, collection: MAIN, action: 'create', fields: ['*'] };

		for (const operator of OPERATORS) {
			const permissions = { _or: [{ total: { _gt: 1 } }, { country: { label: { [operator]: 'a' } } }] };
			const created = await parity({
				method: 'POST',
				path: '/permissions',
				headers: auth(),
				body: { ...row, permissions },
			});
			expect(created.differences, JSON.stringify(created.differences)).toEqual([]);
			// The D-185 entry (same endpoints, same INVALID_PAYLOAD condition) accepts it; D-250.2 is a `doc` entry.
			expect(created.accepted.map((d) => d.id)).toContain('D-185');
			expect(created.directus.status).toBe(200);
			expect(created.backoffice.status).toBe(400);
			expect(errorOf(created.backoffice)).toEqual({
				code: 'INVALID_PAYLOAD',
				message: `Invalid payload. Permission filters cannot use the "${operator}" operator.`,
			});

			// The permission Directus saved: another key is written at both, the row filter only at Directus.
			const id = (created.directus.json as any).data.id as number;
			const other = await parity({
				method: 'PATCH',
				path: `/permissions/${id}`,
				headers: auth(),
				body: { fields: ['id', 'name'] },
			});
			assertParity(other);
			expect(other.backoffice.status).toBe(200);

			const patched = await parity({
				method: 'PATCH',
				path: `/permissions/${id}`,
				headers: auth(),
				body: { permissions },
			});
			expect(patched.differences).toEqual([]);
			expect([patched.directus.status, patched.backoffice.status]).toEqual([200, 400]);
			await appRequest('directus', 'DELETE', `/permissions/${id}`);
		}

		const validation = { _and: [{ code: { _ieq: 'a' } }, { code: { _nicontains: 'b' } }] };

		for (const app of ['directus', 'backoffice'] as const) {
			const saved = await appRequest(app, 'POST', '/permissions', { ...row, validation });
			expect(saved.data.validation, app).toEqual(validation);
			await appRequest(app, 'DELETE', `/permissions/${saved.data.id}`);
		}
	});

	it('the nested write of a policy and the GraphQL mutation are refused at Backoffice too', async () => {
		const policy = await createPolicy('directus', 'ins-nested');
		const permission = { collection: MAIN, action: 'read', fields: ['*'], permissions: { code: { _nieq: 'a' } } };
		const count = async () =>
			(await appRequest('directus', 'GET', `/permissions?filter=${json({ policy: { _eq: policy } })}&fields=id`)).data
				.length;

		// Oracle has no boolean column: the GraphQL schema of both apps has Int there.
		const off = vendor === 'oracle' ? 0 : false;

		const nested: ParityRequest = {
			method: 'PATCH',
			path: `/policies/${policy}`,
			body: { permissions: { create: [permission], update: [], delete: [] } },
		};
		const mutation: ParityRequest = {
			method: 'POST',
			path: '/graphql/system',
			body: {
				query: 'mutation ($data: create_directus_permissions_input!) { create_permissions_item(data: $data) { id } }',
				// The input asks for the required fields of the policy, also for one that exists.
				variables: {
					data: {
						...permission,
						policy: { id: policy, name: 'ins-nested', enforce_tfa: off, admin_access: off, app_access: off },
					},
				},
			},
		};

		for (const req of [nested, mutation]) {
			const refused = await at('backoffice', req);
			expect(errorOf(refused).code, refused.text).toBe('INVALID_PAYLOAD');
			expect(errorOf(refused).message).toContain('cannot use the "_nieq" operator');
		}

		expect(await count()).toBe(0);

		for (const req of [nested, mutation]) {
			const saved = await at('directus', req);
			expect(saved.status, saved.text).toBe(200);
			expect((saved.json as any).errors, saved.text).toBeUndefined();
		}

		expect(await count()).toBe(2);
	});

	it('a rule Directus saved filters at Backoffice, every read of the policy fails at Directus', async () => {
		const user = await createUser('directus', 'ins-rule');
		const policy = await createPolicy('directus', 'ins-rule', {
			permissions: [
				{ collection: MAIN, action: 'read', fields: ['name', 'code'], permissions: { code: { _ieq: 'ABC' } } },
			],
		});
		await attachPolicy('directus', policy, { user: user.id });

		const result = await insensitive({ path: `/items/${MAIN}?fields=name`, headers: auth(user.token) });
		expect(names(result)).toEqual(['lower', 'upper']);
	});

	it('the export toggle of 024 and the export permission of 025 refuse as with _eq', async () => {
		const path = (operator: string) => `/items/${MAIN}?export=csv&filter=${json({ code: { [operator]: 'abc' } })}`;

		const [byEq, byIeq] = await Promise.all(
			['_eq', '_ieq'].map((operator) => at('backoffice', { path: path(operator), headers: auth(viewer.token) })),
		);
		expect(byEq!.status, byEq!.text).toBe(403);
		expect([byIeq!.status, byIeq!.json]).toEqual([byEq!.status, byEq!.json]);

		await appRequest('directus', 'PATCH', `/collections/${MAIN}`, { meta: { bo_show_export: false } });

		try {
			const [eq, ieq] = await Promise.all(
				['_eq', '_ieq'].map((operator) => at('backoffice', { path: path(operator) })),
			);
			expect(eq!.status, eq!.text).toBe(403);
			expect([ieq!.status, ieq!.json]).toEqual([eq!.status, eq!.json]);
		} finally {
			await appRequest('directus', 'PATCH', `/collections/${MAIN}`, { meta: { bo_show_export: true } });
		}
	});
});

// contracts/validation.md: Directus ignores the operators in a rule, so it writes the value.
describe('rules checked outside the database (FR-018, D-250.5)', () => {
	const GOOD = { same: 'Vn', differs: 'us', without: 'ok' };
	const BAD: [string, string, Record<string, unknown>, string][] = [
		['same', 'us', { type: 'ieq', valid: 'VN' }, `Value has to be "VN" (case-insensitive).`],
		['differs', 'vn', { type: 'nieq', invalid: 'VN' }, `Value can't be "VN" (case-insensitive).`],
		['without', 'a test', { type: 'nicontains', substring: 'TEST' }, `Value can't contain "TEST" (case-insensitive).`],
	];

	const refused = (result: ParityResult, field: string, extensions: Record<string, unknown>, text: string) => {
		expect(result.differences, JSON.stringify(result.differences)).toEqual([]);
		expect(result.accepted.map((d) => d.id)).toContain('D-250.5');
		expect(result.directus.status, result.directus.text).toBe(200);
		expect(result.backoffice.status, result.backoffice.text).toBe(400);
		expect((result.backoffice.json as any).errors).toEqual([
			{
				message: `Validation failed for field "${field}". ${text}`,
				extensions: { code: 'FAILED_VALIDATION', field, path: [], ...extensions },
			},
		]);
	};

	it('values that fit the rules are written at both apps', async () => {
		const fields = Object.keys(GOOD).join(',');
		const created = await parity({
			method: 'POST',
			path: `/items/${RULES}?fields=${fields}`,
			headers: auth(),
			body: GOOD,
		});
		assertParity(created);
		expect(created.backoffice.json).toEqual({ data: GOOD });

		const patched = await parity({
			method: 'PATCH',
			path: `/items/${RULES}/1?fields=${fields}`,
			headers: auth(),
			body: { ...GOOD, same: 'VN' },
		});
		assertParity(patched);
		expect(patched.backoffice.status).toBe(200);
	});

	it.each(BAD)('%s: "%s" breaks the rule of the field', async (field, value, extensions, text) => {
		const body = { ...GOOD, [field]: value };
		refused(await parity({ method: 'POST', path: `/items/${RULES}`, headers: auth(), body }), field, extensions, text);

		refused(
			await parity({ method: 'PATCH', path: `/items/${RULES}/1`, headers: auth(), body: { [field]: value } }),
			field,
			extensions,
			text,
		);
	});

	it('the validation of a permission', async () => {
		const user = await createUser('directus', 'ins-writer');
		const policy = await createPolicy('directus', 'ins-writer', {
			permissions: [
				{ collection: RULES, action: 'read', fields: ['*'], permissions: {} },
				{ collection: RULES, action: 'create', fields: ['*'], validation: { free: { _nicontains: 'SECRET' } } },
			],
		});
		await attachPolicy('directus', policy, { user: user.id });
		const send = (free: string) =>
			parity({
				method: 'POST',
				path: `/items/${RULES}?fields=free`,
				headers: auth(user.token),
				body: { ...GOOD, free },
			});

		assertParity(await send('open'));
		refused(
			await send('a secret'),
			'free',
			{ type: 'nicontains', substring: 'SECRET' },
			`Value can't contain "SECRET" (case-insensitive).`,
		);
	});

	it('the Condition step of a flow: Backoffice takes the right branch, Directus always the first', async () => {
		for (const [rule, code] of [
			[{ _ieq: 'VN' }, 'us'],
			[{ _nieq: 'VN' }, 'vn'],
			[{ _nicontains: 'V' }, 'vn'],
		] as const) {
			const flow = await seedFlow({
				trigger: 'webhook',
				options: { method: 'POST', return: '$last' },
				operations: [
					{
						key: 'check',
						type: 'condition',
						options: { filter: { $trigger: { body: { code: rule } } } },
						resolve: 'yes',
						reject: 'no',
					},
					{ key: 'yes', type: 'transform', options: { json: { branch: 'yes' } } },
					{ key: 'no', type: 'transform', options: { json: { branch: 'no' } } },
				],
			});
			flows.push(flow.id);

			const trigger = (app: AppName, value: string) =>
				at(app, { method: 'POST', path: `/flows/trigger/${flow.id}`, body: { code: value } });

			expect((await trigger('directus', code)).json, JSON.stringify(rule)).toEqual({ branch: 'yes' });
			expect((await trigger('backoffice', code)).json, JSON.stringify(rule)).toEqual({ branch: 'no' });
			expect((await trigger('backoffice', code === 'us' ? 'Vn' : 'us')).json).toEqual({ branch: 'yes' });
		}
	});
});
