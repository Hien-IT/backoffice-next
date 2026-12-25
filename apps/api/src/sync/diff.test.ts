// Backoffice (spec 032, contracts/tests.md §1): rows, states, dependencies, cascades and the hash of a comparison.
import type { SchemaOverview, Snapshot } from '@backoffice/types';
import { describe, expect, test } from 'vitest';
import { diffStates, hashStates, stable } from './diff.js';
import type { SyncRow, SyncState } from './types.js';

const field = (name: string, special: string[] = [], type = 'string') => ({
	field: name,
	type,
	special,
	alias: false,
	nullable: true,
	defaultValue: null,
	dbType: null,
	precision: null,
	scale: null,
	generated: false,
	note: null,
	searchable: true,
	validation: null,
});

const schema = {
	collections: {
		articles: { collection: 'articles', primary: 'id', fields: { id: field('id') } },
		directus_settings: {
			collection: 'directus_settings',
			primary: 'id',
			fields: {
				id: field('id'),
				project_name: field('project_name'),
				project_logo: field('project_logo'),
				storage_default_folder: field('storage_default_folder'),
				ai_openai_api_key: field('ai_openai_api_key', ['encrypt']),
			},
		},
	},
	relations: [
		{ collection: 'directus_settings', field: 'project_logo', related_collection: 'directus_files' },
		{ collection: 'directus_settings', field: 'storage_default_folder', related_collection: 'directus_folders' },
	],
} as unknown as SchemaOverview;

const ctx = {
	schema,
	targetRefs: {
		files: new Set<string>(),
		folders: new Set<string>(),
		roles: new Set<string>(),
		passwordPolicies: new Set<string>(),
	},
};
const find = (rows: SyncRow[], id: string) => rows.find((r) => r.id === id)!;

const access = (over: Partial<NonNullable<SyncState['access']>> = {}): NonNullable<SyncState['access']> => ({
	roles: [],
	policies: [],
	links: [],
	permissions: [],
	bo_permissions: [],
	...over,
});

describe('table groups', () => {
	test('four states for flows matched by id; operations compared inside the flow; ignored columns left out', () => {
		const source: SyncState = {
			flows: [
				{ id: 'f1', name: 'Same', status: 'active', date_created: 'a', operations: [] },
				{ id: 'f2', name: 'Changed', status: 'active', operations: [{ id: 'o1', key: 'log', options: { a: 1 } }] },
				{ id: 'f3', name: 'New', status: 'active', operations: [] },
			],
		};

		const target: SyncState = {
			flows: [
				{ id: 'f1', name: 'Same', status: 'active', date_created: 'b', operations: [] },
				{ id: 'f2', name: 'Changed', status: 'inactive', operations: [{ id: 'o2', key: 'old' }] },
				{ id: 'f4', name: 'Only target', status: 'active', operations: [] },
			],
		};

		const rows = diffStates(source, target, ['flows'], ctx);

		// Sorted by label within the group.
		expect(rows.map((r) => [r.id, r.state])).toEqual([
			['flows/flow:f2', 'changed'],
			['flows/flow:f3', 'source_only'],
			['flows/flow:f4', 'target_only'],
			['flows/flow:f1', 'same'],
		]);

		const changed = find(rows, 'flows/flow:f2');
		expect(changed.changes!.map((c) => c.path).sort()).toEqual(['operations.o1', 'operations.o2', 'status']);
		expect(find(rows, 'flows/flow:f3').impact).toEqual({ active: true });
		expect(find(rows, 'flows/flow:f1').selectable).toBe(false);
	});

	test('permissions match on policy, collection, action whatever their ids; a duplicate key cannot be ticked', () => {
		const source: SyncState = {
			access: access({
				policies: [{ id: 'p1', name: 'Editor', admin_access: false }],
				permissions: [
					{ id: 1, policy: 'p1', collection: 'articles', action: 'read', fields: ['*'] },
					{ id: 2, policy: 'p1', collection: 'articles', action: 'read', fields: ['id'] },
				],
			}),
		};

		const target: SyncState = {
			access: access({
				policies: [{ id: 'p1', name: 'Editor', admin_access: false }],
				permissions: [{ id: 99, policy: 'p1', collection: 'articles', action: 'read', fields: ['*'] }],
			}),
		};

		const rows = diffStates(source, target, ['access'], ctx);
		expect(find(rows, 'access/permission:p1:articles:read')).toMatchObject({
			state: 'same',
			label: 'Editor · articles · read',
		});
		expect(rows.find((r) => r.id.startsWith('access/permission:p1:articles:read#'))).toMatchObject({
			selectable: false,
			reason: 'sync_duplicate_key',
		});
	});

	test('depends: a new permission needs its new policy; a link needs role and policy; same rows are dropped', () => {
		const source: SyncState = {
			access: access({
				roles: [{ id: 'r1', name: 'Writers', parent: null }],
				policies: [{ id: 'p2', name: 'Writer', admin_access: false }],
				links: [{ id: 'l1', role: 'r1', policy: 'p2' }],
				permissions: [{ id: 5, policy: 'p2', collection: 'articles', action: 'create' }],
			}),
		};

		const target: SyncState = { access: access({ roles: [{ id: 'r1', name: 'Writers', parent: null }] }) };
		const rows = diffStates(source, target, ['access'], ctx);

		expect(find(rows, 'access/permission:p2:articles:create').depends).toEqual(['access/policy:p2']);
		expect(find(rows, 'access/link:l1').depends).toEqual(['access/policy:p2']);
	});

	test('a dependency that exists at the target, even changed, is not needed (only a missing row is)', () => {
		const source: SyncState = {
			access: access({
				policies: [{ id: 'p1', name: 'Renamed', admin_access: false }],
				permissions: [{ id: 1, policy: 'p1', collection: 'articles', action: 'read' }],
			}),
		};

		const target: SyncState = { access: access({ policies: [{ id: 'p1', name: 'Old name', admin_access: false }] }) };
		const rows = diffStates(source, target, ['access'], ctx);

		expect(find(rows, 'access/policy:p1').state).toBe('changed');
		expect(find(rows, 'access/permission:p1:articles:read').depends).toEqual([]);
	});

	test('a permission on a collection the target does not have is blocked when the data model is not compared', () => {
		const source: SyncState = {
			access: access({
				policies: [{ id: 'p1', name: 'Editor' }],
				permissions: [{ id: 1, policy: 'p1', collection: 'missing', action: 'read' }],
			}),
		};

		const rows = diffStates(source, { access: access({ policies: [{ id: 'p1', name: 'Editor' }] }) }, ['access'], ctx);
		expect(find(rows, 'access/permission:p1:missing:read')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
			missing: ['schema/collection:missing'],
		});
	});

	test('deletes: an admin policy or role cannot be ticked; a deleted policy takes its permissions and links (cascade)', () => {
		const target: SyncState = {
			access: access({
				roles: [
					{ id: 'admin-role', name: 'Administrator' },
					{ id: 'r2', name: 'Old' },
				],
				policies: [
					{ id: 'admin-policy', name: 'Admin', admin_access: true },
					{ id: 'p3', name: 'Old policy', admin_access: false },
				],
				links: [
					{ id: 'l-admin', role: 'admin-role', policy: 'admin-policy' },
					{ id: 'l-old', role: 'r2', policy: 'p3' },
				],
				permissions: [{ id: 9, policy: 'p3', collection: 'articles', action: 'read' }],
			}),
		};

		const rows = diffStates({ access: access() }, target, ['access'], ctx);

		expect(find(rows, 'access/policy:admin-policy')).toMatchObject({
			selectable: false,
			reason: 'sync_admin_protected',
		});
		expect(find(rows, 'access/role:admin-role')).toMatchObject({ selectable: false, reason: 'sync_admin_protected' });
		expect(find(rows, 'access/policy:p3').cascade.sort()).toEqual([
			'access/link:l-old',
			'access/permission:p3:articles:read',
		]);
		expect(find(rows, 'access/role:r2')).toMatchObject({ selectable: true, cascade: ['access/link:l-old'] });
	});

	test('a deleted folder takes its target_only children; a child kept under another parent must move first', () => {
		const source: SyncState = { folders: [{ id: 'c2', name: 'Kept', parent: null }] };
		const target: SyncState = {
			folders: [
				{ id: 'p', name: 'Parent', parent: null },
				{ id: 'c1', name: 'Child', parent: 'p' },
				{ id: 'g1', name: 'Grandchild', parent: 'c1' },
				{ id: 'c2', name: 'Kept', parent: 'p' },
			],
		};

		const parent = find(diffStates(source, target, ['folders'], ctx), 'folders/folder:p');
		expect(parent.cascade.sort()).toEqual(['folders/folder:c1', 'folders/folder:g1']);
		expect(parent.depends).toEqual(['folders/folder:c2']);
	});
});

describe('password policies (spec 035, FR-055)', () => {
	test('rows of their own, labelled by name; an access policy picking a new one depends on it', () => {
		const source: SyncState = {
			access: access({
				password_policies: [{ id: 'pp1', name: 'PCI-DSS', min_length: 12 }],
				policies: [{ id: 'p1', name: 'Staff', admin_access: false, bo_password_policy: 'pp1' }],
			}),
		};
		const target: SyncState = {
			access: access({ policies: [{ id: 'p1', name: 'Staff', admin_access: false, bo_password_policy: null }] }),
		};

		const rows = diffStates(source, target, ['access'], ctx);

		expect(find(rows, 'access/password_policy:pp1')).toMatchObject({
			state: 'source_only',
			label: 'PCI-DSS',
			selectable: true,
		});
		expect(find(rows, 'access/policy:p1').depends).toEqual(['access/password_policy:pp1']);
	});

	test('a name another password policy has at the target cannot be ticked', () => {
		const source: SyncState = { access: access({ password_policies: [{ id: 'pp1', name: 'PCI-DSS' }] }) };
		const target: SyncState = { access: access({ password_policies: [{ id: 'pp9', name: 'PCI-DSS' }] }) };

		expect(find(diffStates(source, target, ['access'], ctx), 'access/password_policy:pp1')).toMatchObject({
			selectable: false,
			reason: 'sync_duplicate_name',
		});
	});

	test('the settings default needs that password policy at the target or ticked along', () => {
		const rows = diffStates(
			{ settings: { id: 1, project_name: 'x', bo_password_policy: 'pp1' } },
			{ settings: { id: 1, project_name: 'x', bo_password_policy: null } },
			['settings'],
			ctx,
		);
		expect(find(rows, 'settings/field:bo_password_policy')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
		});

		const known = { ...ctx, targetRefs: { ...ctx.targetRefs, passwordPolicies: new Set(['pp1']) } };
		const ok = diffStates(
			{ settings: { id: 1, bo_password_policy: 'pp1' } },
			{ settings: { id: 1, bo_password_policy: null } },
			['settings'],
			known,
		);
		expect(find(ok, 'settings/field:bo_password_policy')).toMatchObject({ selectable: true });
	});

	test('a changed rule changes the hash', () => {
		const a: SyncState = { access: access({ password_policies: [{ id: 'pp1', name: 'P', min_length: 8 }] }) };
		const b: SyncState = { access: access({ password_policies: [{ id: 'pp1', name: 'P', min_length: 12 }] }) };
		expect(hashStates(a, a, ['access'])).not.toBe(hashStates(b, a, ['access']));
	});
});

describe('settings, extensions, data model', () => {
	test('settings compare per field; a missing file blocks; encrypted fields are listed but never compared', () => {
		const rows = diffStates(
			{ settings: { id: 1, project_name: 'Stg', project_logo: 'file-1', storage_default_folder: 'folder-1' } },
			{ settings: { id: 1, project_name: 'Prod', project_logo: null, storage_default_folder: null } },
			['settings'],
			ctx,
		);

		expect(find(rows, 'settings/field:project_name')).toMatchObject({ state: 'changed', selectable: true });
		expect(find(rows, 'settings/field:project_logo')).toMatchObject({ selectable: false, reason: 'sync_file_missing' });
		expect(find(rows, 'settings/field:storage_default_folder')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
		});
		expect(find(rows, 'settings/field:ai_openai_api_key')).toMatchObject({
			selectable: false,
			reason: 'sync_value_hidden',
		});
		expect(rows.find((r) => r.id === 'settings/field:id')).toBeUndefined();
	});

	test('extensions: only `enabled` is compared; an extension on one side cannot be ticked', () => {
		const rows = diffStates(
			{
				extensions: [
					{ id: 's1', name: 'a', bundle: null, enabled: true },
					{ name: 'b', bundle: null, enabled: true },
				],
			},
			{ extensions: [{ id: 't1', name: 'a', bundle: null, enabled: false }] },
			['extensions'],
			ctx,
		);

		expect(find(rows, 'extensions/extension:a')).toMatchObject({ state: 'changed', selectable: true });
		expect(find(rows, 'extensions/extension:b')).toMatchObject({ selectable: false, reason: 'sync_extension_missing' });
	});

	test('a new collection carries its new fields; a field of an existing collection is its own row', () => {
		const snapshot = (collections: string[], fields: [string, string][]): Snapshot =>
			({
				version: 1,
				directus: '11.17.4',
				vendor: 'postgres',
				collections: collections.map((c) => ({
					collection: c,
					meta: { collection: c, group: null },
					schema: { name: c },
				})),
				fields: fields.map(([c, f]) => ({
					collection: c,
					field: f,
					type: 'string',
					meta: { collection: c, field: f },
					schema: { name: f, table: c },
				})),
				relations: [],
			}) as unknown as Snapshot;

		const rows = diffStates(
			{
				schema: snapshot(
					['articles', 'tags'],
					[
						['articles', 'id'],
						['articles', 'title'],
						['tags', 'id'],
					],
				),
			},
			{ schema: snapshot(['articles'], [['articles', 'id']]) },
			['schema'],
			ctx,
		);

		expect(find(rows, 'schema/collection:tags')).toMatchObject({ state: 'source_only' });
		expect((find(rows, 'schema/collection:tags').source!['fields'] as unknown[]).length).toBe(1);
		expect(find(rows, 'schema/field:articles.title')).toMatchObject({ state: 'source_only', depends: [] });
		expect(rows.find((r) => r.id === 'schema/field:tags.id')).toBeUndefined();
	});

	test('an upload folder in field options needs that folder at the target or ticked along', () => {
		const snapshot = (collections: string[], fields: [string, string, string | null][]): Snapshot =>
			({
				version: 1,
				directus: '11.17.4',
				vendor: 'postgres',
				collections: collections.map((c) => ({
					collection: c,
					meta: { collection: c, group: null },
					schema: { name: c },
				})),
				fields: fields.map(([c, f, folder]) => ({
					collection: c,
					field: f,
					type: 'uuid',
					meta: { collection: c, field: f, options: folder ? { folder } : null },
					schema: { name: f, table: c },
				})),
				relations: [],
			}) as unknown as Snapshot;

		const source: SyncState = {
			schema: snapshot(
				['articles', 'tags'],
				[
					['articles', 'id', null],
					['articles', 'cover', 'f-new'],
					['articles', 'photo', 'f-old'],
					['articles', 'same', 'f-gone'],
					['tags', 'icon', 'f-new'],
				],
			),
			folders: [{ id: 'f-new', name: 'New', parent: null }],
			settings: { id: 1, storage_default_folder: 'f-new' },
		};

		const target: SyncState = {
			schema: snapshot(
				['articles'],
				[
					['articles', 'id', null],
					['articles', 'same', 'f-gone'],
				],
			),
			folders: [],
			settings: { id: 1, storage_default_folder: null },
		};

		// The changed field keeps the folder the target already has; refs come from the target database.
		(source.schema as Snapshot).fields.find((f) => f.field === 'same')!.meta.note = 'changed';
		const refs = { ...ctx, targetRefs: { ...ctx.targetRefs, folders: new Set(['f-old']) } };

		const without = diffStates(source, target, ['schema', 'settings'], refs);
		expect(find(without, 'schema/field:articles.cover')).toMatchObject({ selectable: false, reason: 'sync_needs_row' });
		expect(find(without, 'schema/collection:tags')).toMatchObject({ selectable: false, reason: 'sync_needs_row' });
		expect(find(without, 'schema/field:articles.photo')).toMatchObject({ selectable: true, depends: [] });
		expect(find(without, 'schema/field:articles.same')).toMatchObject({ selectable: true, depends: [] });
		expect(find(without, 'settings/field:storage_default_folder')).toMatchObject({ selectable: false });

		const along = diffStates(source, target, ['schema', 'settings', 'folders'], refs);
		for (const id of [
			'schema/field:articles.cover',
			'schema/collection:tags',
			'settings/field:storage_default_folder',
		]) {
			expect(find(along, id)).toMatchObject({ selectable: true, depends: ['folders/folder:f-new'] });
		}
	});
});

// Spec 042 (D-237.4, contracts/sync.md, T069).
describe('Custom API endpoints', () => {
	const endpoint = (over: Record<string, unknown> = {}) => ({
		id: 'e-source',
		name: 'Paid orders',
		method: 'GET',
		path: '/orders/paid',
		status: 'active',
		params: [],
		sql: 'select id from orders',
		steps: null,
		policies: [],
		row_limit: 100,
		timeout: 5,
		date_created: 'x',
		...over,
	});

	const refs = (policies: string[] = []) => ({
		...ctx,
		targetRefs: { ...ctx.targetRefs, policies: new Set(policies) },
	});

	test('four states matched by method and path whatever the ids; labelled METHOD path', () => {
		const source: SyncState = {
			endpoints: [
				endpoint(),
				endpoint({ id: 's2', path: '/changed', sql: 'select 2' }),
				endpoint({ id: 's3', method: 'POST', path: '/orders/paid', sql: 'update orders set paid = true' }),
			],
		};
		const target: SyncState = {
			endpoints: [
				endpoint({ id: 'e-target', date_created: 'y' }),
				endpoint({ id: 't2', path: '/changed', sql: 'select 1' }),
				endpoint({ id: 't3', path: '/old' }),
			],
		};

		const rows = diffStates(source, target, ['endpoints'], refs());

		expect(rows.map((r) => [r.id, r.state, r.label])).toEqual([
			['endpoints/endpoint:GET:/changed', 'changed', 'GET /changed'],
			['endpoints/endpoint:GET:/old', 'target_only', 'GET /old'],
			['endpoints/endpoint:GET:/orders/paid', 'same', 'GET /orders/paid'],
			['endpoints/endpoint:POST:/orders/paid', 'source_only', 'POST /orders/paid'],
		]);
		expect(find(rows, 'endpoints/endpoint:GET:/changed').changes).toEqual([
			{ path: 'sql', source: 'select 2', target: 'select 1' },
		]);
	});

	test('FR-059: each listed policy is a dependency; one missing at the target blocks unless ticked along', () => {
		const source: SyncState = {
			access: access({ policies: [{ id: 'p-new', name: 'New', admin_access: false }] }),
			endpoints: [endpoint({ policies: ['p-old', 'p-new'] })],
		};
		const target: SyncState = { access: access(), endpoints: [] };

		const alone = diffStates({ endpoints: source.endpoints! }, { endpoints: [] }, ['endpoints'], refs(['p-old']));
		expect(find(alone, 'endpoints/endpoint:GET:/orders/paid')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
		});

		const along = diffStates(source, target, ['access', 'endpoints'], refs(['p-old']));
		expect(find(along, 'endpoints/endpoint:GET:/orders/paid')).toMatchObject({
			selectable: true,
			depends: ['access/policy:p-new'],
		});
	});

	test('FR-060: another database: every endpoint row cannot be ticked, with its reason; other groups run', () => {
		const source: SyncState = { endpoints: [endpoint()], folders: [{ id: 'f1', name: 'New', parent: null }] };
		const target: SyncState = { endpoints: [endpoint({ path: '/gone' })], folders: [] };

		const rows = diffStates(source, target, ['endpoints', 'folders'], { ...refs(), sameVendor: false });

		for (const id of ['endpoints/endpoint:GET:/orders/paid', 'endpoints/endpoint:GET:/gone']) {
			expect(find(rows, id)).toMatchObject({ selectable: false, reason: 'sync_vendor_mismatch' });
		}
		expect(find(rows, 'folders/folder:f1')).toMatchObject({ selectable: true });
	});

	test('the hash leaves out id, path_shape and dates; a definition change changes it', () => {
		const a: SyncState = { endpoints: [endpoint()] };
		const b: SyncState = { endpoints: [endpoint({ id: 'other', date_created: 'z' })] };
		const c: SyncState = { endpoints: [endpoint({ timeout: 6 })] };

		expect(hashStates(a, a, ['endpoints'])).toBe(hashStates(b, b, ['endpoints']));
		expect(hashStates(a, a, ['endpoints'])).not.toBe(hashStates(c, a, ['endpoints']));
	});
});

test('hash: ignored values and extension ids do not change it; a compared value does', () => {
	const a: SyncState = {
		flows: [{ id: 'f1', name: 'A', date_created: 'x', operations: [] }],
		extensions: [{ id: '1', name: 'e', bundle: null, enabled: true }],
	};
	const b: SyncState = {
		flows: [{ id: 'f1', name: 'A', date_created: 'y', operations: [] }],
		extensions: [{ id: '2', name: 'e', bundle: null, enabled: true }],
	};
	const c: SyncState = { flows: [{ id: 'f1', name: 'B', operations: [] }], extensions: [] };

	expect(hashStates(a, a, ['flows', 'extensions'])).toBe(hashStates(b, b, ['flows', 'extensions']));
	expect(hashStates(a, a, ['flows'])).not.toBe(hashStates(c, a, ['flows']));
	expect(stable({ b: 1, a: [2, { d: 1, c: 0 }] })).toBe('{"a":[2,{"c":0,"d":1}],"b":1}');
});

// D-214.3 (FR-050): the file holds some collections only; what a row needs outside them must exist at the target.
describe('partial data model (D-214.3)', () => {
	const snapshot = (
		collections: [string, string | null][],
		relations: { collection: string; field: string; related_collection: string | null; meta?: unknown }[] = [],
	): Snapshot =>
		({
			version: 1,
			directus: '11.17.4',
			vendor: 'postgres',
			collections: collections.map(([c, group]) => ({ collection: c, meta: { collection: c, group }, schema: null })),
			fields: relations.map((r) => ({
				collection: r.collection,
				field: r.field,
				type: 'integer',
				meta: {},
				schema: {},
			})),
			relations: relations.map((r) => ({ meta: null, schema: null, ...r })),
		}) as unknown as Snapshot;

	const scoped = (scope: string[], atTarget: string[]) => ({
		...ctx,
		scope: { names: new Set(scope), atTarget: new Set(atTarget) },
	});

	const relations = [
		{ collection: 'orders', field: 'customer', related_collection: 'customers' },
		{ collection: 'orders', field: 'author', related_collection: 'articles' },
		{ collection: 'orders', field: 'owner', related_collection: 'directus_users' },
		{
			collection: 'orders',
			field: 'item',
			related_collection: null,
			meta: { one_allowed_collections: ['articles', 'customers'] },
		},
	];
	const source = { schema: snapshot([['orders', null]], relations) };
	const target = { schema: snapshot([['orders', null]]) };

	test('a relation to a collection outside the file is blocked only while the target lacks that collection', () => {
		// `articles` is a table at the target (ctx.schema); `customers` exists nowhere there.
		const rows = diffStates(source, target, ['schema'], scoped(['orders'], ['orders', 'articles']));

		// FR-050: the row names what the target lacks.
		expect(find(rows, 'schema/relation:orders.customer')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
			missing: ['schema/collection:customers'],
		});
		expect(find(rows, 'schema/relation:orders.item')).toMatchObject({ selectable: false, reason: 'sync_needs_row' });
		expect(find(rows, 'schema/relation:orders.author')).toMatchObject({ selectable: true });
		expect(find(rows, 'schema/relation:orders.author')).not.toHaveProperty('missing');
		expect(find(rows, 'schema/relation:orders.owner')).toMatchObject({ selectable: true });

		// The target's own relation already lists the missing name: another change of that relation is not blocked.
		const held = {
			schema: snapshot([['orders', null]], [{ ...relations[3]!, meta: { ...relations[3]!.meta, sort_field: 's' } }]),
		};
		const changed = diffStates(
			{ schema: snapshot([['orders', null]], [relations[3]!]) },
			held,
			['schema'],
			scoped(['orders'], ['orders']),
		);
		expect(find(changed, 'schema/relation:orders.item')).toMatchObject({ state: 'changed', selectable: true });

		// The same file compared as a whole data model: nothing is blocked (as before the amendment).
		expect(diffStates(source, target, ['schema'], ctx).every((r) => r.selectable)).toBe(true);
	});

	test('the missing collection in the file too: the relation depends on its row instead of being blocked', () => {
		const both = {
			schema: snapshot(
				[
					['orders', null],
					['customers', null],
				],
				relations.slice(0, 1),
			),
		};
		const rows = diffStates(both, target, ['schema'], scoped(['orders', 'customers'], ['orders']));

		expect(find(rows, 'schema/relation:orders.customer')).toMatchObject({
			selectable: true,
			depends: expect.arrayContaining(['schema/collection:customers']),
		});
	});

	test('a collection under a folder outside the file needs that folder at the target', () => {
		const filed = { schema: snapshot([['orders', 'shop']]) };
		const empty = { schema: snapshot([]) };

		expect(
			find(diffStates(filed, empty, ['schema'], scoped(['orders'], [])), 'schema/collection:orders'),
		).toMatchObject({ state: 'source_only', selectable: false, reason: 'sync_needs_row' });
		// A folder has no table: it is known from the target's own data model.
		expect(
			find(diffStates(filed, empty, ['schema'], scoped(['orders'], ['shop'])), 'schema/collection:orders'),
		).toMatchObject({ selectable: true });
		// Moved under the folder at the source: a changed row, same rule.
		expect(
			find(diffStates(filed, target, ['schema'], scoped(['orders'], ['orders'])), 'schema/collection:orders'),
		).toMatchObject({ state: 'changed', selectable: false, reason: 'sync_needs_row' });
	});

	test('rows of other groups pointing outside the file follow the rule of a data model that is not compared', () => {
		const policies = [{ id: 'p1', name: 'Editor' }];
		const permission = (collection: string) => ({ id: collection, policy: 'p1', collection, action: 'read' });
		const rows = diffStates(
			{ ...source, access: access({ policies, permissions: ['missing', 'articles', 'orders'].map(permission) }) },
			{ ...target, access: access({ policies }) },
			['schema', 'access'],
			scoped(['orders'], ['orders', 'articles']),
		);

		expect(find(rows, 'access/permission:p1:missing:read')).toMatchObject({
			selectable: false,
			reason: 'sync_needs_row',
		});
		expect(find(rows, 'access/permission:p1:articles:read')).toMatchObject({ selectable: true });
		expect(find(rows, 'access/permission:p1:orders:read')).toMatchObject({ selectable: true });
	});
});
