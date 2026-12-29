// Ported from DR: app/src/modules/settings/routes/data-model/field-detail/store/index.test.ts
// Backoffice: createPinia + vi.spyOn on the store functions instead of @pinia/testing (not a dependency); the SDK is
// mocked instead of the DR api module; no crypto stub (node has crypto.getRandomValues).
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useExtension } from '../../../../../../composables/use-extension.ts';
import { resetNotices, useNotices } from '../../../../../../composables/use-notices.ts';
import { useFieldsStore } from '../../../../../../stores/fields.ts';
import { useRelationsStore } from '../../../../../../stores/relations.ts';
import { setLocalTypeForInterface } from './alterations/global.ts';
import { useFieldDetailStore } from './index.ts';
import type { StateUpdates } from './types.ts';
import type { Field } from '@directus/types';

beforeEach(() => {
	setActivePinia(createPinia());
});

vi.mock('../../../../../../api/sdk.ts', () => {
	return {
		requestEndpoint: (path: string) => path,
		sdk: {
			request: (path: string) => {
				// stub for `/fields/:collection/:field` route
				if (/^\/fields\/.+\/.+$/.test(path)) return Promise.resolve({});

				return Promise.reject(new Error(`Path "${path}" is not mocked in this test`));
			},
		},
	};
});

// Mock the useExtension composable
vi.mock('../../../../../../composables/use-extension.ts');

// Backoffice (spec 041): the vendor of the probe and the indexes of spec 030, for the type change of an existing field.
const env = vi.hoisted(() => ({ vendor: { value: 'postgres' as string | null } }));
const idx = vi.hoisted(() => ({
	rows: [] as unknown[],
	calls: [] as string[],
	fail: new Set<string>(),
	lost: new Set<string>(),
}));

vi.mock('../../../../../../composables/use-environment-sync.ts', () => ({
	useEnvironmentSync: () => ({ vendor: env.vendor }),
}));

vi.mock('../../../../../../composables/use-collection-indexes.ts', () => ({
	collectionIndexesOf: () => idx.rows,
	useCollectionIndexes: () => ({
		remove: async (name: string) => {
			idx.calls.push(`DELETE ${name}`);
			if (idx.lost.has(`DELETE ${name}`)) throw new TypeError('Failed to fetch');
			if (idx.fail.has(`DELETE ${name}`)) throw { errors: [{ message: `cannot delete ${name}` }], response: {} };
		},
		create: async (body: { fields: string[]; type: string }) => {
			idx.calls.push(`POST ${body.type} ${body.fields.join(',')}`);
			if (idx.fail.has(`POST ${body.fields.join(',')}`)) throw { errors: [{ message: 'no room' }], response: {} };
		},
		load: async () => {
			idx.calls.push('GET indexes');
		},
	}),
}));

describe('Actions', () => {
	describe('startEditing', () => {
		it('New Field', () => {
			const fieldDetailStore = useFieldDetailStore();

			const testValue: { collection: string; field: string; localType: 'presentation' } = {
				collection: 'collection_a',
				field: '+',
				localType: 'presentation',
			};

			fieldDetailStore.startEditing(testValue.collection, testValue.field, testValue.localType);
			expect(fieldDetailStore.collection).toEqual(testValue.collection);
			expect(fieldDetailStore.field.collection).toEqual(testValue.collection);
			expect(fieldDetailStore.editing).toEqual(testValue.field);
			expect(fieldDetailStore.localType).toEqual(testValue.localType);
		});

		it('Existing Field — M2O', () => {
			const mockedField = {
				collection: 'collection_a',
				field: 'collection_a_field',
				type: 'alias',
				meta: {
					collection: 'collection_a',
					field: 'collection_a_field',
				},
				name: 'Collection A Field',
			};

			const fieldsStore = useFieldsStore();
			vi.spyOn(fieldsStore, 'getField').mockReturnValue(mockedField as never);

			const mockedRelations = [
				{
					collection: 'collection_a',
					field: 'collection_a_field',
					related_collection: 'collection_b',
					meta: {
						many_collection: 'collection_a',
						many_field: 'collection_a_field',
						one_collection: 'collection_b',
						one_field: null,
						one_collection_field: null,
						one_allowed_collections: null,
						junction_field: null,
						sort_field: null,
						one_deselect_action: 'nullify',
					},
				},
			];

			const relationsStore = useRelationsStore();
			vi.spyOn(relationsStore, 'getRelationsForField').mockReturnValue(mockedRelations as never);

			const fieldDetailStore = useFieldDetailStore();
			fieldDetailStore.startEditing(mockedField.collection, mockedField.field);
			expect(fieldDetailStore.collection).toEqual(mockedField.collection);
			expect(fieldDetailStore.field.collection).toEqual(mockedField.collection);
			expect(fieldDetailStore.editing).toEqual(mockedField.field);
			expect(fieldDetailStore.field.name).toEqual(mockedField.name);
			expect(fieldDetailStore.localType).toEqual('m2o');
			expect(fieldDetailStore.relations.o2m).toEqual(undefined);

			expect(fieldDetailStore.relations.m2o).toEqual(
				mockedRelations.find(
					(relation) => relation.collection === mockedField.collection && relation.field === mockedField.field,
				),
			);
		});
	});

	it.todo('Existing Field — M2M');
});

describe('Alterations', () => {
	describe('files', () => {
		it('autoGenerateJunctionRelation has changed', () => {
			const fieldDetailStore = useFieldDetailStore();

			const testValue: { collection: string; field: string; localType: 'files' } = {
				collection: 'collection_a',
				field: '+',
				localType: 'files',
			};

			fieldDetailStore.startEditing(testValue.collection, testValue.field, testValue.localType);

			const fieldsStore = useFieldsStore();

			vi.spyOn(fieldsStore, 'getPrimaryKeyFieldForCollection').mockReturnValue({
				collection: 'collection_a',
				field: 'id',
			} as never);

			expect(fieldDetailStore.collection).toEqual(testValue.collection);
			expect(fieldDetailStore.field.collection).toEqual(testValue.collection);
			expect(fieldDetailStore.editing).toEqual(testValue.field);
			expect(fieldDetailStore.relations.o2m?.collection).toEqual('collection_a_files');
			expect(fieldDetailStore.relations.o2m?.field).toEqual('collection_a_id');
			expect(fieldDetailStore.relations.m2o?.related_collection).toEqual('directus_files');
			expect(fieldDetailStore.relations.m2o?.field).toEqual('directus_files_id');

			fieldDetailStore.update({ autoGenerateJunctionRelation: false });

			fieldDetailStore.update({
				relations: {
					o2m: {
						collection: 'custom_files',
					},
				},
			});

			fieldDetailStore.update({ autoGenerateJunctionRelation: true });

			expect(fieldDetailStore.relations.o2m?.collection).toEqual('collection_a_files');
			expect(fieldDetailStore.relations.o2m?.field).toEqual('collection_a_id');
			expect(fieldDetailStore.relations.m2o?.related_collection).toEqual('directus_files');
			expect(fieldDetailStore.relations.m2o?.field).toEqual('directus_files_id');
		});
	});

	describe('setLocalTypeForInterface', () => {
		beforeEach(() => {
			vi.mocked(useExtension).mockClear();
		});

		it('should preserve current localType when compatible with interface', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			// Mock interface that supports both m2o and o2m
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: ['m2o', 'o2m'],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should preserve o2m since it's compatible with the interface
			expect(updates.localType).toBe('o2m');
		});

		it('should fall back to first supported localType when current type is incompatible', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with standard localType
			fieldDetailStore.startEditing('test_collection', '+', 'standard');
			expect(fieldDetailStore.localType).toBe('standard');

			// Mock interface that only supports m2o and o2m
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: ['m2o', 'o2m'],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should fall back to first supported type (m2o) since standard is not compatible
			expect(updates.localType).toBe('m2o');
		});

		it('should handle interface with no localTypes defined', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			// Mock interface with no localTypes
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: undefined,
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should fall back to 'standard' since o2m is not in default ['standard']
			expect(updates.localType).toBe('standard');
		});

		it('should handle interface with empty localTypes array', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			// Mock interface with empty localTypes array
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: [],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should fall back to 'standard' since empty array falls back to default
			expect(updates.localType).toBe('standard');
		});

		it('should handle interface that returns null/undefined', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			// Mock interface that returns null
			vi.mocked(useExtension).mockReturnValue({
				value: null,
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should not modify updates when interface is null
			expect(updates.localType).toBeUndefined();
		});

		it('should handle updates without interface field', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			const updates: StateUpdates = {
				field: {
					meta: {
						// No interface specified
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should not modify updates when no interface is specified
			expect(updates.localType).toBeUndefined();
		});

		it('should handle updates without field.meta', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			const updates: StateUpdates = {
				field: {
					// No meta specified
				},
			};

			setLocalTypeForInterface(updates);

			// Should not modify updates when no meta is specified
			expect(updates.localType).toBeUndefined();
		});

		it('should handle updates without field', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			const updates: StateUpdates = {
				// No field specified
			};

			setLocalTypeForInterface(updates);

			// Should not modify updates when no field is specified
			expect(updates.localType).toBeUndefined();
		});

		it('should preserve m2o when interface supports m2o and o2m', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with m2o localType
			fieldDetailStore.startEditing('test_collection', '+', 'm2o');
			expect(fieldDetailStore.localType).toBe('m2o');

			// Mock interface that supports both m2o and o2m
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: ['m2o', 'o2m'],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should preserve m2o since it's compatible with the interface
			expect(updates.localType).toBe('m2o');
		});

		it('should handle interface with single localType', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with o2m localType
			fieldDetailStore.startEditing('test_collection', '+', 'o2m');
			expect(fieldDetailStore.localType).toBe('o2m');

			// Mock interface that only supports m2o
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: ['m2o'],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should fall back to m2o since o2m is not compatible
			expect(updates.localType).toBe('m2o');
		});

		it('should handle interface with standard localType', () => {
			const fieldDetailStore = useFieldDetailStore();

			// Set up the store with standard localType
			fieldDetailStore.startEditing('test_collection', '+', 'standard');
			expect(fieldDetailStore.localType).toBe('standard');

			// Mock interface that supports standard
			vi.mocked(useExtension).mockReturnValue({
				value: {
					localTypes: ['standard'],
				},
			} as never);

			const updates: StateUpdates = {
				field: {
					meta: {
						interface: 'demo-interface',
					},
				},
			};

			setLocalTypeForInterface(updates);

			// Should preserve standard since it's compatible
			expect(updates.localType).toBe('standard');
		});
	});
});

// Backoffice (spec 041, T028, T040, T047): the pending type change and its save.
describe('type change of an existing field (spec 041)', () => {
	const API_ERROR = (message: string, status = 400) => ({
		message,
		errors: [{ message, extensions: { code: 'INVALID_PAYLOAD' } }],
		response: { status },
	});

	let patches: Record<string, unknown>[];
	let answer: (body: Record<string, unknown>) => unknown;

	beforeEach(() => {
		env.vendor.value = 'postgres';
		idx.rows = [];
		idx.calls = [];
		idx.fail.clear();
		idx.lost.clear();
		resetNotices();
		vi.mocked(useExtension).mockReturnValue({ value: null } as never);

		const fieldsStore = useFieldsStore();
		fieldsStore.fields = [
			{
				collection: 'articles',
				field: 'code',
				type: 'string',
				name: 'Code',
				schema: { max_length: 255, default_value: 'x', is_unique: true },
				meta: { interface: 'input', special: null },
			},
		] as never;

		patches = [];
		answer = (body) => body;
		// The API: the answer replaces the field (fieldsStore.updateField), or the error is thrown.
		vi.spyOn(fieldsStore, 'updateField').mockImplementation(async (collection, field, body) => {
			patches.push(body as Record<string, unknown>);
			const result = answer(body as Record<string, unknown>);
			if (result instanceof Error || (result as { errors?: unknown })?.errors) throw result;
			const current = fieldsStore.getField(collection, field)!;
			fieldsStore.fields = fieldsStore.fields.map((f) =>
				f === current ? ({ ...f, ...body, schema: { ...f.schema, ...(body as Field).schema } } as never) : f,
			);
		});
		vi.spyOn(fieldsStore, 'hydrate').mockResolvedValue();
	});

	afterEach(() => resetNotices());

	async function edit(updates: StateUpdates) {
		const store = useFieldDetailStore();
		await store.startEditing('articles', 'code');
		store.update(updates);
		return store;
	}

	it('pendingTypeChange: null without a change, the change with its drops', async () => {
		const store = await edit({ field: { meta: { note: 'hello' } } });
		expect(store.pendingTypeChange).toBeNull();

		store.update({ field: { type: 'integer' } });
		expect(store.pendingTypeChange).toEqual({
			from: 'string',
			to: 'integer',
			lengthFrom: 255,
			lengthTo: null,
			group: 2,
			loss: null,
			defaultDropped: 'x',
			metaDropped: ['interface'],
			indexesDropped: [],
		});
	});

	it('pendingTypeChange: a group 3 pair and a length change carry their loss (T040)', async () => {
		const store = await edit({ field: { type: 'decimal' } });
		expect(store.pendingTypeChange).toMatchObject({ group: 3, loss: 'round_scale' });

		store.update({ field: { type: 'string' } });
		// The number input gives a string.
		store.update({ field: { schema: { max_length: '100' as never } } });
		expect(store.pendingTypeChange).toMatchObject({ from: 'string', to: 'string', lengthTo: 100, loss: 'truncate' });
		store.update({ field: { schema: { max_length: '500' as never } } });
		expect(store.pendingTypeChange).toMatchObject({ lengthTo: 500, loss: null, group: null });
	});

	it('a length typed before GET /fields/:collection/:field answers is still a change', async () => {
		const store = useFieldDetailStore();
		const opened = store.startEditing('articles', 'code');
		store.update({ field: { schema: { max_length: '100' as never } } });
		await opened;
		expect(store.pendingTypeChange).toMatchObject({ lengthFrom: 255, lengthTo: 100, loss: 'truncate' });
	});

	it('save sends the payload of typeChangePayload, then reads the fields and the indexes again', async () => {
		const store = await edit({ field: { type: 'integer', meta: { note: 'n' } } });
		await store.save();

		expect(patches).toEqual([
			{
				type: 'integer',
				schema: { default_value: null },
				meta: { note: 'n', special: null, interface: null, options: null },
			},
		]);
		expect(useFieldsStore().hydrate).toHaveBeenCalled();
		expect(idx.calls).toEqual(['GET indexes']);
		expect(store.typeChangeError).toBeNull();
	});

	it('a refused change throws, keeps the message of the database and the old type (FR-029)', async () => {
		answer = () => API_ERROR('invalid input syntax for type integer: "abc"');
		const store = await edit({ field: { type: 'integer' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(store.typeChangeError).toEqual({
			kind: 'refused',
			message: 'invalid input syntax for type integer: "abc"',
		});
		expect(store.saving).toBe(false);
		// The form keeps the choice of the admin.
		expect(store.field.type).toBe('integer');
	});

	it('a normal save keeps the DR behaviour on an error: no throw, no type change error', async () => {
		vi.spyOn(useFieldsStore(), 'upsertField').mockRejectedValue(API_ERROR('nope'));
		const store = await edit({ field: { meta: { note: 'n' } } });
		await expect(store.save()).resolves.toBeUndefined();
		expect(store.typeChangeError).toBeNull();
		expect(useNotices().dialogs.value).toHaveLength(1);
	});

	it('FR-028: a type that reads back different is not applied', async () => {
		answer = () => ({ ok: true });
		const fieldsStore = useFieldsStore();
		vi.mocked(fieldsStore.updateField).mockImplementation(async () => {
			patches.push({});
		});
		const store = await edit({ field: { type: 'integer' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(store.typeChangeError).toEqual({ kind: 'not_applied', message: null });
	});

	it('FR-031: no answer is unknown, never refused or a success, and the field is read again', async () => {
		answer = () => new TypeError('Failed to fetch');
		const store = await edit({ field: { type: 'integer' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(store.typeChangeError).toEqual({ kind: 'unknown', message: null });
		expect(useFieldsStore().hydrate).toHaveBeenCalled();
	});

	it('T064: an error after the type was changed is an ordinary one, never "the field keeps its type"', async () => {
		vi.mocked(useFieldsStore().hydrate).mockRejectedValue(new TypeError('Failed to fetch'));
		const store = await edit({ field: { type: 'integer' } });

		await expect(store.save()).resolves.toBeUndefined();
		expect(patches).toHaveLength(1);
		expect(store.typeChangeError).toBeNull();
		expect(useNotices().dialogs.value).toHaveLength(1);
	});

	it.each(['', '0', '-5', '255.9'])(
		'T065: Length "%s" keeps the current length and is not sent',
		async (max_length) => {
			const upsert = vi.spyOn(useFieldsStore(), 'upsertField').mockResolvedValue(undefined as never);
			const store = await edit({ field: { schema: { max_length: max_length as never } } });
			expect(store.pendingTypeChange).toBeNull();
			await store.save();
			expect(upsert).not.toHaveBeenCalled();

			store.update({ field: { schema: { max_length: max_length as never, is_nullable: false }, meta: { note: 'n' } } });
			await store.save();
			expect(upsert.mock.calls).toEqual([
				['articles', 'code', { schema: { is_nullable: false }, meta: { note: 'n' } }],
			]);
		},
	);

	it('FR-026: indexes go first, in order; the type PATCH after them (T047)', async () => {
		idx.rows = [
			{ name: 'articles_code_title_index', fields: ['code', 'title'], type: 'btree', unique: false },
			{ name: 'articles_code_trgm', fields: ['code'], type: 'trigram', unique: false },
		];
		const store = await edit({ field: { type: 'json' } });
		expect(store.pendingTypeChange?.indexesDropped).toEqual([
			'articles_code_title_index',
			'articles_code_trgm',
			'articles_code_unique',
		]);

		await store.save();
		expect(idx.calls).toEqual(['DELETE articles_code_title_index', 'DELETE articles_code_trgm', 'GET indexes']);
		expect(patches.map((p) => p['type'] ?? p['schema'])).toEqual([{ is_unique: false }, 'json']);
	});

	it('FR-025: a refused PATCH creates the deleted indexes again; one that fails is told and the others go on', async () => {
		idx.rows = [
			{ name: 'articles_code_title_index', fields: ['code', 'title'], type: 'btree', unique: false },
			{ name: 'articles_code_trgm', fields: ['code'], type: 'trigram', unique: false },
		];
		idx.fail.add('POST code,title');
		answer = (body) => (body['type'] === 'json' ? API_ERROR('could not convert', 500) : body);
		const store = await edit({ field: { type: 'json' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(patches.map((p) => p['type'] ?? p['schema'])).toEqual([{ is_unique: false }, 'json', { is_unique: true }]);
		expect(idx.calls).toEqual([
			'DELETE articles_code_title_index',
			'DELETE articles_code_trgm',
			'POST btree code,title',
			'POST trigram code',
			'GET indexes',
		]);

		const [notice] = useNotices().queue.value;
		expect(notice).toMatchObject({ type: 'error', persist: true });
		expect(notice!.title).toContain('articles_code_title_index');
		expect(notice!.title).toContain('no room');
		expect(store.typeChangeError).toEqual({ kind: 'refused', message: 'could not convert' });
	});

	it('a failed index delete stops before the type PATCH and creates the deleted ones again', async () => {
		idx.rows = [
			{ name: 'a_index', fields: ['code', 'a'], type: 'btree', unique: false },
			{ name: 'b_index', fields: ['code', 'b'], type: 'btree', unique: false },
		];
		idx.fail.add('DELETE b_index');
		const store = await edit({ field: { type: 'json' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(idx.calls).toEqual(['DELETE a_index', 'DELETE b_index', 'POST btree code,a', 'GET indexes']);
		expect(patches).toEqual([]);
		expect(store.typeChangeError).toEqual({ kind: 'refused', message: 'cannot delete b_index' });
	});

	it('FR-027: an index whose delete got no answer is created again too, and named when that fails', async () => {
		idx.rows = [
			{ name: 'a_index', fields: ['code', 'a'], type: 'btree', unique: false },
			{ name: 'b_index', fields: ['code', 'b'], type: 'btree', unique: false },
		];
		idx.lost.add('DELETE b_index');
		idx.fail.add('POST code,b');
		const store = await edit({ field: { type: 'json' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(idx.calls).toEqual([
			'DELETE a_index',
			'DELETE b_index',
			'POST btree code,a',
			'POST btree code,b',
			'GET indexes',
		]);
		expect(patches).toEqual([]);
		expect(useNotices().queue.value.map((notice) => notice.title)).toEqual([expect.stringContaining('b_index')]);
		expect(store.typeChangeError).toEqual({ kind: 'refused', message: 'Failed to fetch' });
	});

	it('FR-027: the unique of the field is set again when the PATCH that drops it got no answer', async () => {
		answer = (body) => ((body as Partial<Field>).schema?.is_unique === false ? new TypeError('Failed to fetch') : body);
		const store = await edit({ field: { type: 'json' } });

		await expect(store.save()).rejects.toBeTruthy();
		expect(patches).toEqual([{ schema: { is_unique: false } }, { schema: { is_unique: true } }]);
		expect(store.typeChangeError).toEqual({ kind: 'refused', message: 'Failed to fetch' });
	});
});
