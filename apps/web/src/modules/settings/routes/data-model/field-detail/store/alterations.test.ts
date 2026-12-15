// Feature 016 (T050, SC-006): the ten alterations of the field detail store.
// 1. The port is the DR source: every alteration and data-model util differs from directus/app/src only in its
//    imports, the `_state` name of unused parameters and the one `return` of global.ts (noImplicitReturns).
// 2. Twenty sample edits (the simple-mode order: interface, key, related collection) give the `fieldUpdates`,
//    `collections`, `fields`, `relations` and `items` recorded in __snapshots__ (a change there is a behaviour change).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LocalType } from '@directus/types';
import { pick } from 'lodash-es';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useCollectionsStore } from '../../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../../stores/fields.ts';
import { useRelationsStore } from '../../../../../../stores/relations.ts';
import { useFieldDetailStore } from './index.ts';
import type { StateUpdates } from './types.ts';

vi.mock('../../../../../../api/sdk.ts', () => ({
	requestEndpoint: (path: string) => path,
	sdk: { request: () => Promise.resolve({}) },
}));

// Spec 041: the vendor of the type change of an existing field.
const env = vi.hoisted(() => ({ vendor: { value: 'postgres' as string | null } }));
vi.mock('../../../../../../composables/use-environment-sync.ts', () => ({
	useEnvironmentSync: () => ({ vendor: env.vendor }),
}));

const here = dirname(fileURLToPath(import.meta.url));
const directus = join(here, '../../../../../../../../../directus/app/src/modules/settings/routes/data-model');

function normalize(text: string): string {
	return text
		.split('\n')
		.filter(
			(line) => !line.startsWith('import ') && !line.startsWith('// Ported from') && !line.startsWith('// Backoffice'),
		)
		.join('\n')
		.replaceAll('_state: State', 'state: State')
		.replaceAll(".ts';", "';")
		.replace('\tif (!chosenInterface.value) return updates;', '\tif (!chosenInterface.value) return;')
		.trim();
}

describe('the port is the Directus source', () => {
	const files = [
		...readdirSync(join(here, 'alterations')).map((name) => [
			`field-detail/store/alterations/${name}`,
			join(here, 'alterations', name),
		]),
		...['collection-exists.ts', 'field-exists.ts', 'get-junction-collection-name.ts'].map((name) => [
			`utils/${name}`,
			join(here, '../../utils', name),
		]),
	];

	test.each(files)('%s', (source, port) => {
		expect(normalize(readFileSync(port!, 'utf8'))).toBe(normalize(readFileSync(join(directus, source!), 'utf8')));
	});
});

/* --------------------------------------------------------------------------------------------- sample edits */

const pk = (collection: string, field = 'id', type = 'integer') => ({
	collection,
	field,
	type,
	name: field,
	schema: { is_primary_key: true, has_auto_increment: type === 'integer' },
	meta: { id: 1, collection, field, special: null, interface: 'input', hidden: true },
});

const plain = (collection: string, field: string, type = 'string', meta: Record<string, unknown> = {}) => ({
	collection,
	field,
	type,
	name: field,
	schema: { is_primary_key: false },
	meta: { id: 2, collection, field, special: null, interface: 'input', ...meta },
});

beforeEach(() => {
	setActivePinia(createPinia());

	const collections = useCollectionsStore();
	collections.collections = [
		'articles',
		'authors',
		'languages',
		'articles_authors',
		'directus_users',
		'directus_files',
	].map((collection) => collections.prepareCollectionForApp({ collection, schema: {}, meta: {} } as never));

	useFieldsStore().fields = [
		pk('articles'),
		plain('articles', 'title'),
		pk('authors'),
		pk('languages', 'code', 'string'),
		pk('articles_authors'),
		plain('articles_authors', 'articles_id', 'integer'),
		plain('articles_authors', 'authors_id', 'integer'),
		pk('directus_users', 'id', 'uuid'),
		pk('directus_files', 'id', 'uuid'),
	] as never;

	useRelationsStore().relations = [];
});

/** Simple mode: pick the interface, type the key, then the relation settings of the configuration form. */
async function edit(localType: LocalType, iface: string | null, key: string, ...more: StateUpdates[]) {
	const store = useFieldDetailStore();
	await store.startEditing('articles', '+', localType);
	if (iface) store.update({ field: { meta: { interface: iface } } });
	store.update({ field: { field: key } });
	for (const updates of more) store.update(updates);
	return pick(store.$state, ['localType', 'fieldUpdates', 'collections', 'fields', 'relations', 'items']);
}

const m2o = (related_collection: string): StateUpdates => ({ relations: { m2o: { related_collection } } });

describe('alterations (SC-006)', () => {
	test.each([
		['m2o, related collection exists', 'm2o', 'select-dropdown-m2o', 'author', [m2o('authors')]],
		['m2o, related collection is new', 'm2o', 'select-dropdown-m2o', 'editor', [m2o('editors')]],
		[
			'o2m, related collection exists',
			'o2m',
			'list-o2m',
			'links',
			[{ relations: { o2m: { collection: 'articles_authors', field: 'articles_id' } } }],
		],
		[
			'o2m, related collection is new',
			'o2m',
			'list-o2m',
			'comments',
			[{ relations: { o2m: { collection: 'comments' } } }],
		],
		['m2m, related collection exists', 'm2m', 'list-m2m', 'writers', [m2o('authors')]],
		['m2m, related collection is new', 'm2m', 'list-m2m', 'tags', [m2o('tags')]],
		[
			'm2a, allowed collections exist',
			'm2a',
			'list-m2a',
			'blocks',
			[{ relations: { m2o: { meta: { one_allowed_collections: ['authors'] } } } }],
		],
		[
			'm2a, an allowed collection is new',
			'm2a',
			'list-m2a',
			'sections',
			[{ relations: { m2o: { meta: { one_allowed_collections: ['authors', 'headings'] } } } }],
		],
		['translations, languages collection exists', 'translations', 'translations', 'translations', [m2o('languages')]],
		['translations, languages collection is new', 'translations', 'translations', 'translations', [m2o('locales')]],
		['file', 'file', 'file', 'cover', []],
		['files', 'files', 'files', 'gallery', []],
		['standard string', 'standard', 'input', 'subtitle', []],
		['standard integer', 'standard', 'slider', 'rating', []],
		['presentation', 'presentation', 'presentation-divider', 'divider', []],
		['group', 'group', 'group-detail', 'meta_group', []],
		['m2o to itself', 'm2o', 'select-dropdown-m2o', 'parent', [m2o('articles')]],
		[
			'o2m to itself',
			'o2m',
			'list-o2m',
			'children',
			[{ relations: { o2m: { collection: 'articles', field: 'parent' } } }],
		],
		[
			'm2m with an existing junction collection',
			'm2m',
			'list-m2m',
			'authors',
			[m2o('authors'), { relations: { o2m: { collection: 'articles_authors' } } }],
		],
	] as const)('%s', async (_name, localType, iface, key, more) => {
		expect(await edit(localType as LocalType, iface, key, ...(more as unknown as StateUpdates[]))).toMatchSnapshot();
	});

	test('a new datetime field defaults to Timestamp (owner 2026-10-29), a compatible type is kept', async () => {
		expect((await edit('standard', 'datetime', 'revoked_at')).fieldUpdates.type).toBe('timestamp');

		const store = useFieldDetailStore();
		store.update({ field: { type: 'date' } });
		store.update({ field: { meta: { interface: 'datetime' } } });
		expect(store.fieldUpdates.type).toBe('date');
	});

	test('an existing field gets another interface', async () => {
		const store = useFieldDetailStore();
		await store.startEditing('articles', 'title');
		store.update({ field: { meta: { interface: 'input-multiline' } } });

		expect(
			pick(store.$state, ['localType', 'fieldUpdates', 'collections', 'fields', 'relations', 'items']),
		).toMatchSnapshot();
	});
});

// Spec 041 (T027; FR-016..FR-018, contracts/web.md "Form"): the type change of an existing field.
describe('type change of an existing field (spec 041)', () => {
	beforeEach(() => {
		env.vendor.value = 'postgres';
		useFieldsStore().fields = [
			...useFieldsStore().fields,
			plain('articles', 'code', 'string', { display: 'formatted-value', options: { trim: true } }),
			{ ...plain('articles', 'born', 'date'), schema: { is_primary_key: false, default_value: '2020-01-01' } },
		] as never;
	});

	async function existing(field: string) {
		const store = useFieldDetailStore();
		await store.startEditing('articles', field);
		return store;
	}

	test('the new special, no unfitting interface or display, no default (FR-016, FR-017)', async () => {
		const store = await existing('code');
		store.update({ field: { type: 'boolean' } });

		expect(store.fieldUpdates).toEqual({
			type: 'boolean',
			schema: { default_value: null },
			meta: { special: ['cast-boolean'], interface: null, options: null, display: null, display_options: null },
		});
	});

	test('a fitting interface stays; string and decimal targets get the create form defaults', async () => {
		const store = await existing('code');
		store.update({ field: { type: 'decimal' } });
		expect(store.fieldUpdates.meta).not.toHaveProperty('interface');
		expect(store.fieldUpdates.schema).toEqual({ default_value: null, numeric_precision: 10, numeric_scale: 5 });

		const date = await existing('born');
		date.update({ field: { type: 'string' } });
		expect(date.fieldUpdates.schema).toEqual({ default_value: null, max_length: 255 });
	});

	test('M7: a timestamp target on SQLite gets cast-timestamp', async () => {
		env.vendor.value = 'sqlite';
		const store = await existing('born');
		store.update({ field: { type: 'timestamp' } });
		expect(store.fieldUpdates.meta?.special).toEqual(['cast-timestamp']);

		env.vendor.value = 'postgres';
		store.update({ field: { type: 'dateTime' } });
		expect(store.fieldUpdates.meta?.special).toBeNull();
	});

	test('FR-018: the original type again restores the field and leaves nothing to send', async () => {
		const store = await existing('code');
		store.update({ field: { type: 'integer' } });
		store.update({ field: { type: 'string' } });

		expect(store.fieldUpdates).toEqual({});
		expect(store.field.meta).toMatchObject({ interface: 'input', display: 'formatted-value', options: { trim: true } });
		expect(store.pendingTypeChange).toBeNull();
	});

	test('FR-006: a new field keeps the DR alteration only (no default, interface or display reset)', async () => {
		const store = useFieldDetailStore();
		await store.startEditing('articles', '+', 'standard');
		store.update({ field: { meta: { interface: 'input' } } });
		store.update({ field: { type: 'integer' } });

		expect(store.fieldUpdates).toEqual({ type: 'integer', meta: { interface: 'input', special: null } });
	});
});
