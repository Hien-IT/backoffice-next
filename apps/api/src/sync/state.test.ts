// Backoffice (spec 032, contracts/tests.md §1): readState reads each group from its table with the real columns only,
// leaves the encrypted ones out, nests operations and panels, and names bundle entries after their bundle.
import type { SchemaOverview } from '@backoffice/types';
import { afterEach, expect, test, vi } from 'vitest';
import { ExtensionsService } from '../services/extensions.service.js';
import { ItemsService } from '../services/items.service.js';
import { getSnapshot } from '../utils/get-snapshot.js';
import { columnsOf, hiddenSettingsFields, readState } from './state.js';

vi.mock('../services/items.service.js', async () => {
	const { mockItemsService } = await import('../test-utils/services/items-service.js');
	return mockItemsService();
});

vi.mock('../services/extensions.service.js', () => ({
	ExtensionsService: vi.fn(function () {
		return { readAll: vi.fn() };
	}),
}));

vi.mock('../utils/get-snapshot.js', () => ({
	getSnapshot: vi.fn(async () => ({
		version: 1,
		directus: '11.17.4',
		vendor: 'sqlite',
		collections: [],
		fields: [],
		systemFields: [{ collection: 'directus_users', field: 'email', schema: { is_indexed: true } }],
		relations: [],
	})),
}));

const f = (field: string, type = 'string', special: string[] = []) => ({ field, type, special });

const table = (name: string, fields: ReturnType<typeof f>[]) => ({
	collection: name,
	primary: 'id',
	fields: Object.fromEntries(fields.map((x) => [x.field, x])),
});

const schema = {
	collections: {
		directus_flows: table('directus_flows', [f('id'), f('name'), f('operations', 'alias', ['o2m'])]),
		directus_operations: table('directus_operations', [f('id'), f('flow'), f('key')]),
		directus_presets: table('directus_presets', [
			f('id', 'integer'),
			f('collection'),
			f('bookmark'),
			f('user'),
			f('role'),
		]),
		backoffice_endpoints: table('backoffice_endpoints', [
			f('id'),
			f('name'),
			f('method'),
			f('path'),
			f('path_shape'),
			f('params', 'json'),
			f('steps', 'json'),
			f('policies', 'json'),
			f('row_limit', 'integer'),
			f('timeout', 'integer'),
		]),
		backoffice_password_policies: table('backoffice_password_policies', [
			f('id'),
			f('name'),
			f('require_uppercase', 'boolean'),
			f('require_number', 'boolean'),
		]),
		directus_settings: table('directus_settings', [
			f('id'),
			f('project_name'),
			f('ai_openai_api_key', 'string', ['encrypt']),
		]),
	},
	relations: [],
} as unknown as SchemaOverview;

const ctx = { knex: {} as never, schema, accountability: { admin: true } as never };

afterEach(() => vi.clearAllMocks());

test('columnsOf drops alias and encrypted columns; hiddenSettingsFields lists the encrypted ones', () => {
	expect(columnsOf(schema, 'directus_flows')).toEqual(['id', 'name']);
	expect(columnsOf(schema, 'directus_settings')).toEqual(['id', 'project_name']);
	expect(columnsOf(schema, 'missing')).toEqual([]);
	expect(hiddenSettingsFields(schema)).toEqual(['ai_openai_api_key']);
});

test('flows nest their operations; presets read only the global ones; a missing table gives no rows', async () => {
	vi.mocked(ItemsService.prototype.readByQuery).mockImplementation(async function (this: ItemsService) {
		if (this.collection === 'directus_flows') return [{ id: 'f1', name: 'A' }];
		if (this.collection === 'directus_operations')
			return [
				{ id: 'o1', flow: 'f1' },
				{ id: 'o2', flow: 'f9' },
			];
		return [{ id: 1, collection: 'articles', bookmark: null }];
	});

	const state = await readState(['flows', 'presets', 'folders'], ctx);

	expect(state.flows).toEqual([{ id: 'f1', name: 'A', operations: [{ id: 'o1', flow: 'f1' }] }]);
	expect(state.presets).toHaveLength(1);
	expect(state.folders).toEqual([]);

	const presetQuery = vi
		.mocked(ItemsService.prototype.readByQuery)
		.mock.calls.find((_, i) => vi.mocked(ItemsService).mock.instances[i]?.collection === 'directus_presets')?.[0];

	expect(presetQuery).toMatchObject({
		fields: ['id', 'collection', 'bookmark', 'user', 'role'],
		limit: -1,
		filter: { _and: [{ user: { _null: true } }, { role: { _null: true } }] },
	});
});

test('settings without the encrypted fields; schema without systemFields; extensions named after their bundle', async () => {
	vi.mocked(ItemsService.prototype.readByQuery).mockResolvedValue([{ id: 1, project_name: 'Stg' }]);
	vi.mocked(ExtensionsService).mockImplementation(function () {
		return {
			readAll: vi.fn(async () => [
				{ id: 'b1', bundle: null, meta: { enabled: true, folder: 'x' }, schema: { name: 'tools' } },
				{ id: 'e1', bundle: 'b1', meta: { enabled: false, folder: 'hook' }, schema: { name: 'hook' } },
			]),
		} as never;
	});

	const state = await readState(['settings', 'schema', 'extensions'], ctx);

	expect(vi.mocked(ItemsService.prototype.readByQuery).mock.calls[0]![0]).toMatchObject({
		fields: ['id', 'project_name'],
	});
	expect(state.settings).toEqual({ id: 1, project_name: 'Stg' });
	expect(state.schema).not.toHaveProperty('systemFields');
	expect(state.extensions).toEqual([
		{ id: 'b1', name: 'tools', bundle: null, enabled: true },
		{ id: 'e1', name: 'tools/hook', bundle: 'tools', enabled: false },
	]);
});

// Spec 035 (FR-055, FR-056, research R8): password policies read with true/false whatever the vendor gives; the history
// table is never read.
test('password policies come with the access group, booleans cast; the password history is never read', async () => {
	vi.mocked(ItemsService.prototype.readByQuery).mockImplementation(async function (this: ItemsService) {
		if (this.collection === 'backoffice_password_policies')
			return [
				{ id: 'pp1', name: 'P', require_uppercase: 1, require_number: 0, lockout_attempts: 3, lockout_minutes: 60 },
			];
		return [];
	});

	const state = await readState(['access'], ctx);

	expect(state.access?.password_policies).toEqual([
		// Spec 038 (FR-032): the two lockout rules travel with the password policy.
		{ id: 'pp1', name: 'P', require_uppercase: true, require_number: false, lockout_attempts: 3, lockout_minutes: 60 },
	]);

	const read = vi.mocked(ItemsService).mock.instances.map((i) => i.collection);
	expect(read).not.toContain('backoffice_password_history');
	// Spec 038 (FR-032): the lock state lives on directus_users, which no group reads.
	expect(read).not.toContain('directus_users');
	expect(JSON.stringify(state)).not.toContain('password_history');
});

// Spec 042 (contracts/sync.md, plan points 21, 22, M-16, T069).
test('endpoints: JSON columns as arrays (text on SQLite, MySQL), no path_shape, no ids of deleted policies', async () => {
	vi.mocked(ItemsService.prototype.readByQuery).mockImplementation(async function (this: ItemsService) {
		if (this.collection !== 'backoffice_endpoints') return [];

		return [
			{
				id: 'e1',
				name: 'Paid',
				method: 'GET',
				path: '/orders/:status',
				path_shape: '/orders/:',
				params: '[{"name":"status","in":"path","type":"string"}]',
				steps: null,
				policies: '["p-live","p-gone"]',
				row_limit: '100',
				timeout: 5,
			},
		];
	});

	const knex = { select: () => ({ from: async () => [{ id: 'p-live' }, { id: 'p-other' }] }) };
	const state = await readState(['endpoints'], { ...ctx, knex: knex as never });

	expect(state.endpoints).toEqual([
		{
			id: 'e1',
			name: 'Paid',
			method: 'GET',
			path: '/orders/:status',
			params: [{ name: 'status', in: 'path', type: 'string' }],
			steps: null,
			policies: ['p-live'],
			row_limit: 100,
			timeout: 5,
		},
	]);
});

// D-214.3 (FR-047, FR-048): a partial export never sits under `schema`.
test('readState with collections: schema_partial with its sorted scope instead of schema; an unknown name is a 400', async () => {
	const snapshot = {
		version: 1,
		directus: '11.17.4',
		vendor: 'sqlite',
		collections: [{ collection: 'orders' }, { collection: 'invoices' }, { collection: 'tags' }],
		fields: [
			{ collection: 'orders', field: 'id' },
			{ collection: 'tags', field: 'id' },
		],
		systemFields: [],
		relations: [{ collection: 'invoices', field: 'order', related_collection: 'orders' }],
	};
	vi.mocked(getSnapshot)
		.mockResolvedValueOnce(snapshot as never)
		.mockResolvedValueOnce(snapshot as never);

	const state = await readState(['schema'], ctx, ['orders', 'invoices']);
	expect(state).toEqual({
		schema_partial: {
			scope: ['invoices', 'orders'],
			version: 1,
			directus: '11.17.4',
			vendor: 'sqlite',
			collections: [{ collection: 'orders' }, { collection: 'invoices' }],
			fields: [{ collection: 'orders', field: 'id' }],
			relations: [{ collection: 'invoices', field: 'order', related_collection: 'orders' }],
		},
	});

	await expect(readState(['schema'], ctx, ['orders', 'nope'])).rejects.toMatchObject({
		status: 400,
		message: expect.stringContaining('Unknown collection "nope"'),
	});
});
