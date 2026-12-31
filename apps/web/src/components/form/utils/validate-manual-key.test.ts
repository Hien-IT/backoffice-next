import type { Field } from '@directus/types';
import { expect, test } from 'vitest';
import { validateManualKey } from './validate-manual-key.ts';

const key = (type: string, meta: Record<string, unknown> | null = { interface: 'input' }) =>
	({ collection: 'orders', field: 'id', type, meta, schema: { is_primary_key: true } }) as unknown as Field;

const name = { collection: 'orders', field: 'name', type: 'string', meta: null, schema: {} } as unknown as Field;

test.each(['don-hang_01', 'SP.001:A', '', null, undefined])('accepts the key %o', (id) => {
	expect(validateManualKey({ id, name: 'Đơn hàng' }, [name, key('string')])).toEqual([]);
});

// The last one is "à" written as "a" and a combining accent, as macOS file names have it.
test.each(['đơn', 'Đ1', 'don hang', 'a/b', 'a,b', '注文', 'a\u0300'])('refuses the key %o', (id) => {
	expect(validateManualKey({ id }, [name, key('string')])).toMatchObject([
		{ collection: 'orders', field: 'id', type: 'manual_key' },
	]);
});

test('a key field without a row in directus_fields, or of type text, is checked too', () => {
	expect(validateManualKey({ id: 'đơn' }, [key('string', null)])).toHaveLength(1);
	expect(validateManualKey({ id: 'đơn' }, [key('text')])).toHaveLength(1);
});

test('leaves alone a key that is not typed, is not a string, or is the one the item has', () => {
	expect(validateManualKey({ id: 'đơn' }, [key('string', { interface: 'select-dropdown-m2o' })])).toEqual([]);
	expect(validateManualKey({ id: 1 }, [key('integer')])).toEqual([]);
	expect(validateManualKey({ id: 'đơn' }, [key('string')], { id: 'đơn' })).toEqual([]);
	expect(validateManualKey({ name: 'Đơn' }, [name, key('string')], { id: 'đơn' })).toEqual([]);
	expect(validateManualKey({ id: 'đơn 2' }, [key('string')], { id: 'đơn' })).toHaveLength(1);
	expect(validateManualKey(undefined, [key('string')])).toEqual([]);
});
