// Spec 043 (T058): which fields are edited in place, and when a value counts as changed.
import type { Field } from '@directus/types';
import { describe, expect, test } from 'vitest';
import { getInterface } from '../../interfaces/index.ts';
import { EDITABLE, isEditable, isSameValue } from './editable.ts';

const field = (type: string, meta: Record<string, unknown> | null = {}, schema: Record<string, unknown> = {}) =>
	({ field: 'f', type, schema, meta }) as unknown as Field;

const PAIRS = Object.entries(EDITABLE).flatMap(([id, types]) => types.map((type) => [id, type] as const));

test.each(PAIRS)('%s on %s is edited in place', (id, type) => {
	expect(getInterface(id)?.types).toContain(type);
	expect(isEditable(field(type, { interface: id }))).toBe(true);
});

test.each(['string', 'integer', 'text', 'boolean', 'dateTime'])('%s without an interface: the default one', (type) => {
	expect(isEditable(field(type, { interface: null }))).toBe(true);
	expect(isEditable(field(type, null))).toBe(true);
});

test.each([
	['relation', field('uuid', { interface: 'select-dropdown-m2o', special: ['m2o'] })],
	['file', field('uuid', { interface: 'file-image', special: ['file'] })],
	['JSON', field('json', { interface: 'input-code' })],
	['rich text', field('text', { interface: 'input-rich-text-html' })],
	['group', field('alias', { interface: 'group-raw', special: ['alias', 'group'] })],
	['tags', field('csv', { interface: 'tags' })],
	['hash', field('hash', { interface: 'input-hash' })],
	['read only', field('string', { interface: 'input', readonly: true })],
	['hidden', field('string', { interface: 'input', hidden: true })],
	['conditions', field('string', { interface: 'input', conditions: [{ name: 'c', rule: {} }] })],
	['primary key', field('integer', { interface: 'input' }, { is_primary_key: true })],
	['generated column', field('string', { interface: 'input' }, { is_generated: true })],
	['date created', field('timestamp', { interface: 'datetime', special: ['date-created'] })],
	['date updated', field('timestamp', { interface: 'datetime', special: ['date-updated'] })],
	['an interface with another type', field('uuid', { interface: 'input' })],
])('not edited in place: %s', (_name, definition) => {
	expect(isEditable(definition)).toBe(false);
});

describe('isSameValue (FR-040)', () => {
	test.each([
		['integer', 5, '5', true],
		['decimal', '10.50', 10.5, true],
		['bigInteger', '9007199254740993', '9007199254740992', false],
		['bigInteger', '5', 5, true],
		['boolean', 1, true, true],
		['boolean', null, false, false],
		['timestamp', '2026-12-10T08:00:00.000Z', '2026-12-10T15:00:00+07:00', true],
		['dateTime', '2026-12-10T08:00:00', '2026-12-10T09:00:00', false],
		['string', '', null, false],
		['string', null, undefined, true],
		['integer', 0, null, false],
		['integer', 0, '', false],
		['string', '01', '1', false],
	])('%s: %s and %s', (type, a, b, same) => {
		expect(isSameValue(type, a, b)).toBe(same);
	});
});
