// Spec 005 (D-270): `_some` and `_none` with several conditions. Directus 11.17.4 skips such a filter, so every row
// matches, also in the rule of a permission; Backoffice answers the rows where one related item matches them all. Both
// answer 200, so the bodies are checked per app. One condition, or none, stays identical.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminToken, appRequest, appUrl } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';
import { assertParity, capture, parity } from '../parity.js';
import {
	APP_NAMES,
	attachPolicy,
	cleanup,
	createField,
	createPolicy,
	createUser,
	createUserCollection,
	type TestUser,
} from '../permissions/fixtures.js';

const run = Math.random().toString(16).slice(2, 10);
const ORDERS = `parity_quantifier_${run}`;
const LINES = `parity_quantifier_lines_${run}`;

const ALL = ['Alpha', 'Beta', 'Gamma'];
const RED_AND_MANY = { qty: { _gt: 3 }, color: { _eq: 'red' } };

let token: string;

const json = (value: unknown) => encodeURIComponent(JSON.stringify(value));

// `no-store`: both apps share the response cache (feature 005)
const headers = (auth: string) => ({ authorization: `Bearer ${auth}`, 'cache-control': 'no-store' });
const listPath = (filter?: unknown) =>
	`/items/${ORDERS}?fields=title&sort=title${filter ? `&filter=${json(filter)}` : ''}`;

/** The titles each app answers. */
async function titles(filter?: unknown, auth = token) {
	const answers = await Promise.all(
		APP_NAMES.map((app) => capture(appUrl(app), { path: listPath(filter), headers: headers(auth) })),
	);

	return Object.fromEntries(
		answers.map(({ status, json, text }, index) => {
			expect(status, text).toBe(200);
			return [APP_NAMES[index], (json as { data: { title: string }[] }).data.map(({ title }) => title)];
		}),
	);
}

async function createReader(prefix: string, permissions: Parameters<typeof createPolicy>[2]): Promise<TestUser> {
	const user = await createUser('directus', prefix);
	await attachPolicy('directus', await createPolicy('directus', prefix, permissions), { user: user.id });
	return user;
}

beforeAll(async () => {
	token = await adminToken('directus');

	await createUserCollection(ORDERS, [{ field: 'title', type: 'string' }]);

	await createUserCollection(LINES, [
		{ field: 'qty', type: 'integer' },
		{ field: 'color', type: 'string' },
		{ field: 'order', type: 'integer' },
	]);

	await createField(ORDERS, { field: 'lines', type: 'alias', meta: { special: ['o2m'] } });

	await appRequest('directus', 'POST', '/relations', {
		collection: LINES,
		field: 'order',
		related_collection: ORDERS,
		meta: { one_field: 'lines' },
	});

	// Beta matches both conditions too, but with two different lines
	await appRequest('directus', 'POST', `/items/${ORDERS}`, [
		{
			title: 'Alpha',
			lines: [
				{ qty: 5, color: 'red' },
				{ qty: 1, color: 'blue' },
			],
		},
		{
			title: 'Beta',
			lines: [
				{ qty: 1, color: 'red' },
				{ qty: 5, color: 'blue' },
			],
		},
		{ title: 'Gamma' },
	]);
}, 300_000);

afterAll(async () => {
	await cleanup();
}, 300_000);

// MSSQL: a read rule with _some or _none answers 500 at both apps, one condition is enough (a subquery inside COUNT).
const itRule = it.skipIf(getDbsToTest()[0] === 'mssql');

describe('several conditions under _some and _none (D-270)', () => {
	it.each([
		['_some, two fields', { _some: RED_AND_MANY }, ['Alpha']],
		['_none, two fields', { _none: RED_AND_MANY }, ['Beta', 'Gamma']],
		['_some, two operators of one field', { _some: { qty: { _gt: 1, _lt: 5 } } }, []],
		['_some with _or', { _some: { _or: [{ qty: { _gt: 9 } }, { color: { _eq: 'blue' } }] } }, ['Alpha', 'Beta']],
	])('%s', async (_name, lines, expected) => {
		expect(await titles({ lines })).toEqual({ directus: ALL, backoffice: expected });
	});

	it('GraphQL', async () => {
		const query = `{ ${ORDERS}(filter: { lines: { _some: { qty: { _gt: 3 }, color: { _eq: "red" } } } }) { title } }`;
		const { json } = await capture(appUrl('backoffice'), {
			method: 'POST',
			path: '/graphql',
			body: { query },
			headers: headers(token),
		});

		expect(json).toEqual({ data: { [ORDERS]: [{ title: 'Alpha' }] } });
	});

	itRule(
		'a permission rule with another condition: only the rows of the whole rule can be read and changed',
		async () => {
			const rule = { title: { _neq: 'Gamma' }, lines: { _some: RED_AND_MANY } };

			const editor = await createReader('quantifier-rule', {
				permissions: [
					{ collection: ORDERS, action: 'read', fields: ['*'], permissions: rule },
					{ collection: ORDERS, action: 'update', fields: ['*'], permissions: rule },
					{ collection: LINES, action: 'read', fields: ['*'], permissions: {} },
				],
			});

			expect(await titles(undefined, editor.token)).toEqual({ directus: ['Alpha', 'Beta'], backoffice: ['Alpha'] });

			const { data } = await appRequest('directus', 'GET', `/items/${ORDERS}?fields=id&filter[title][_eq]=Beta`);

			const update = await capture(appUrl('backoffice'), {
				method: 'PATCH',
				path: `/items/${ORDERS}/${data[0].id}`,
				body: { title: 'Beta' },
				headers: headers(editor.token),
			});

			expect(update.status).toBe(403);
		},
	);

	// Directus answers 500 on Postgres (`CASE WHEN 1`) and every row on SQLite
	itRule('a permission rule of its own', async () => {
		const reader = await createReader('quantifier-lone', {
			permissions: [
				{ collection: ORDERS, action: 'read', fields: ['*'], permissions: { lines: { _some: RED_AND_MANY } } },
				{ collection: LINES, action: 'read', fields: ['*'], permissions: {} },
			],
		});

		const { json } = await capture(appUrl('backoffice'), { path: listPath(), headers: headers(reader.token) });
		expect(json).toEqual({ data: [{ title: 'Alpha' }] });
	});
});

describe('identical answers', () => {
	it.each([
		['one condition', { lines: { _some: { color: { _eq: 'blue' } } } }],
		['_none with one condition', { lines: { _none: { color: { _eq: 'blue' } } } }],
		['no condition', { lines: { _some: {} } }],
	])('%s', async (_name, filter) => {
		assertParity(await parity({ path: listPath(filter), headers: headers(token) }));
	});

	it('403 for a field the caller may not read, next to one that can be read', async () => {
		const reader = await createReader('quantifier-narrow', {
			permissions: [
				{ collection: ORDERS, action: 'read', fields: ['*'], permissions: {} },
				{ collection: LINES, action: 'read', fields: ['color'], permissions: {} },
			],
		});

		const result = await parity({ path: listPath({ lines: { _some: RED_AND_MANY } }), headers: headers(reader.token) });
		assertParity(result);
		expect(result.backoffice.status).toBe(403);
	});
});
