import { describe, expect, it } from 'vitest';
import { inlineChange, jsonLines, propertyLabel, sideEntries } from './changes.ts';
import type { SyncRow } from './types.ts';

const row = (over: Partial<SyncRow>): SyncRow => ({
	id: 'x',
	group: 'schema',
	kind: 'field',
	key: 'orders.status',
	label: 'orders.status',
	state: 'changed',
	depends: [],
	cascade: [],
	selectable: true,
	...over,
});

const names: Record<string, string> = {
	'directus_fields.required': 'Required',
	'directus_fields.options': 'Options',
	'directus_settings.project_name': 'Project Name',
	'directus_operations.options': 'Options',
	'directus_flows.name': 'Name',
};

const fieldName = (collection: string, field: string) => names[`${collection}.${field}`];
const t = (key: string) => `t:${key}`;

describe('propertyLabel', () => {
	it('names a property as its form does and falls back to the path', () => {
		expect(propertyLabel(row({}), 'meta.required', fieldName, t)).toBe('Required');
		expect(propertyLabel(row({}), 'meta.options.choices[2]', fieldName, t)).toBe('Options · choices[2]');
		expect(propertyLabel(row({}), 'schema.max_length', fieldName, t)).toBe('t:length');
		expect(propertyLabel(row({}), 'schema.foreign_key_table', fieldName, t)).toBe('schema.foreign_key_table');
		expect(propertyLabel(row({ group: 'settings' }), 'project_name', fieldName, t)).toBe('Project Name');
	});

	it('names a nested row by its name, not its id', () => {
		const flow = row({ group: 'flows', kind: 'flow', source: { operations: [{ id: 'abc', name: 'Log' }] } });
		expect(propertyLabel(flow, 'operations.abc.options', fieldName, t)).toBe('Log · Options');
		expect(propertyLabel(flow, 'operations.abc', fieldName, t)).toBe('Log');
		expect(propertyLabel(flow, 'name', fieldName, t)).toBe('Name');
	});
});

describe('values', () => {
	it('reads one short change on the row, a long or object one in the details', () => {
		expect(inlineChange(row({ changes: [{ path: 'a', source: 'x', target: null }] }))).not.toBeNull();
		expect(inlineChange(row({ changes: [{ path: 'a', source: { b: 1 }, target: 'x' }] }))).toBeNull();
		expect(inlineChange(row({ changes: [{ path: 'a', source: 'x'.repeat(41), target: 'x' }] }))).toBeNull();
	});

	it('marks the lines that go and the lines that come', () => {
		const lines = jsonLines({ path: 'options', source: { scope: ['a'] }, target: { scope: ['a', 'b'] } })!;
		expect(lines.filter((l) => l.sign === '-').map((l) => l.text.trim())).toContain('"b"');
		expect(jsonLines({ path: 'name', source: 'a', target: 'b' })).toBeNull();
	});

	it('lists a one-sided row without its empty values and without the keys that repeat its name', () => {
		const entries = sideEntries(
			row({
				kind: 'collection',
				state: 'source_only',
				source: {
					collection: 'invoices',
					meta: { collection: 'invoices', icon: 'receipt', note: null },
					schema: { name: 'invoices' },
					fields: [{ field: 'id' }, { field: 'number' }],
				},
			}),
		);

		expect(entries).toEqual([
			{ path: 'meta.icon', value: 'receipt' },
			{ path: 'fields', value: 'id, number' },
		]);
	});
});
