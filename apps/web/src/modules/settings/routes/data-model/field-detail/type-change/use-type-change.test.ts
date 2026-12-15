// Spec 041 (T025, FR-001..FR-008, FR-013, contracts/web.md "Lý do khóa"): the lock reason, the targets and Length.
import type { Field, LocalType } from '@directus/types';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useFieldDetailStore } from '../store/index.ts';
import type { DeepPartial } from '../store/types.ts';
import { typeChangeLock, useTypeChange } from './use-type-change.ts';

const env = vi.hoisted(() => ({ vendor: { value: 'postgres' as string | null } }));

vi.mock('../../../../../../composables/use-environment-sync.ts', () => ({
	useEnvironmentSync: () => ({ vendor: env.vendor }),
}));

const field = (type: string, schema: Record<string, unknown> | null = {}): DeepPartial<Field> =>
	({ collection: 'articles', field: 'f', type, schema, meta: {} }) as DeepPartial<Field>;

const lock = (
	original: DeepPartial<Field>,
	{ vendor = 'postgres', collection = 'articles', localType = 'standard' } = {} as {
		vendor?: string | null;
		collection?: string;
		localType?: LocalType;
	},
) => typeChangeLock({ vendor, collection, original, localType });

describe('typeChangeLock: the first reason, in the order of the contract', () => {
	test('api: no vendor (a DR API, no answer yet or a network error)', () => {
		expect(lock(field('string'), { vendor: null })).toBe('api');
		// Before every other reason.
		expect(lock(field('alias', null), { vendor: null, collection: 'directus_users' })).toBe('api');
	});

	test('vendor: a database outside postgres, mysql, sqlite', () => {
		for (const vendor of ['mssql', 'oracle', 'cockroachdb', 'redshift'])
			expect(lock(field('string'), { vendor })).toBe('vendor');
	});

	test('system: every field of a system collection, a field a user added there too (FR-005)', () => {
		expect(lock(field('string'), { collection: 'directus_users' })).toBe('system');
		expect(lock(field('string'), { collection: 'backoffice_indexes' })).toBe('system');
		expect(lock(field('alias', null), { collection: 'directus_users' })).toBe('system');
	});

	test('alias, relation, primary key, auto increment, generated, no target', () => {
		expect(lock(field('alias', null))).toBe('alias');
		expect(lock(field('integer'), { localType: 'm2o' })).toBe('relation');
		expect(lock(field('uuid'), { localType: 'file' })).toBe('relation');
		expect(lock(field('integer', { is_primary_key: true, has_auto_increment: true }))).toBe('primary_key');
		expect(lock(field('integer', { has_auto_increment: true }))).toBe('auto_increment');
		expect(lock(field('integer', { is_generated: true }))).toBe('generated');
		expect(lock(field('csv'))).toBe('no_target');
		expect(lock(field('time'), { vendor: 'sqlite' })).toBe('no_target');
		expect(lock(field('string'))).toBeNull();
	});
});

describe('useTypeChange', () => {
	beforeEach(() => {
		setActivePinia(createPinia());
		env.vendor.value = 'postgres';
	});

	function edit(original: DeepPartial<Field>, editing = 'f', localType: LocalType = 'standard') {
		const store = useFieldDetailStore();
		store.$patch({ collection: 'articles', editing, localType, originalField: original, field: original });
		return useTypeChange();
	}

	test('an open field: its targets on the vendor, Length opens', () => {
		const { lock, targets, lengthEditable } = edit(field('integer'));
		expect(lock.value).toBeNull();
		expect(targets.value.map((t) => t.to)).toEqual(['bigInteger', 'string', 'text', 'decimal', 'float']);
		expect(lengthEditable.value).toBe(true);
	});

	test('targets follow the vendor', () => {
		env.vendor.value = 'sqlite';
		expect(edit(field('integer')).targets.value.map((t) => t.to)).toEqual(['bigInteger', 'string', 'text']);
	});

	test('no target: Type locked, Length of a string field still opens (FR-013)', () => {
		env.vendor.value = 'sqlite';
		const { lock, targets, lengthEditable } = edit(field('time'));
		expect(lock.value).toBe('no_target');
		expect(targets.value).toEqual([]);
		expect(lengthEditable.value).toBe(true);
	});

	test('another reason locks Length too', () => {
		env.vendor.value = null;
		const { lock, lengthEditable } = edit(field('string'));
		expect(lock.value).toBe('api');
		expect(lengthEditable.value).toBe(false);
	});

	test('a new field is never locked (FR-006)', () => {
		env.vendor.value = null;
		const { lock, targets } = edit(field('string'), '+');
		expect(lock.value).toBeNull();
		expect(targets.value).toEqual([]);
	});
});
