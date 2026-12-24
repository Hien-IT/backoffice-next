// Backoffice (spec 032, compare redesign trial): how the changes of one row read in the page. A property is named as the
// form of its collection names it (the fields store), with the path of the answer as the fallback.
import { diffJson } from 'diff';
import type { SyncRow } from './types.ts';

export type SyncChange = NonNullable<SyncRow['changes']>[number];

/** Name of a field as the app shows it; undefined when the fields store has none. */
export type FieldName = (collection: string, field: string) => string | undefined;

const SCHEMA_COLLECTION: Record<string, string> = {
	collection: 'directus_collections',
	field: 'directus_fields',
	relation: 'directus_relations',
};

const KIND_COLLECTION: Record<string, string> = {
	flow: 'directus_flows',
	role: 'directus_roles',
	policy: 'directus_policies',
	permission: 'directus_permissions',
	translation: 'directus_translations',
	preset: 'directus_presets',
	dashboard: 'directus_dashboards',
	folder: 'directus_folders',
	extension: 'directus_extensions',
};

/** Rows that travel inside their parent row (data-model.md `nested`). */
const NESTED: Record<string, string> = { operations: 'directus_operations', panels: 'directus_panels' };

/** Column properties of a field, by the string the Data Model drawer uses for them. */
const SCHEMA_KEYS: Record<string, string> = {
	max_length: 'length',
	default_value: 'default_value',
	is_nullable: 'nullable',
	is_unique: 'unique',
	numeric_precision: 'precision',
};

const unindexed = (key: string) => key.replace(/\[\d+\]$/, '');
const tail = (parts: string[]) => (parts.length > 0 ? ` · ${parts.join('.')}` : '');

export function propertyLabel(row: SyncRow, path: string, fieldName: FieldName, t: (key: string) => string): string {
	const [head = '', ...rest] = path.split('.');

	if (row.group === 'schema') {
		const [prop = '', ...more] = rest;
		const index = prop.slice(unindexed(prop).length);

		if (head === 'meta') {
			const name = fieldName(SCHEMA_COLLECTION[row.kind] ?? '', unindexed(prop));
			if (name) return name + index + tail(more);
		}

		if (head === 'schema' && SCHEMA_KEYS[prop]) return t(SCHEMA_KEYS[prop]) + tail(more);
		if (head === 'fields' && rest.length === 0) return t('sync_fields');
		return path;
	}

	if (row.group === 'settings') {
		const name = fieldName('directus_settings', unindexed(head));
		return name ? name + tail(rest) : path;
	}

	const nested = NESTED[head];

	if (nested && rest.length > 0) {
		const [id, prop, ...more] = rest;
		const items = [...((row.source?.[head] as unknown[]) ?? []), ...((row.target?.[head] as unknown[]) ?? [])];
		const item = items.find((i) => String((i as { id?: unknown })?.id) === id) as Record<string, unknown> | undefined;
		const itemName = String(item?.['name'] ?? item?.['key'] ?? id);
		return prop ? `${itemName} · ${fieldName(nested, unindexed(prop)) ?? prop}${tail(more)}` : itemName;
	}

	const name = fieldName(KIND_COLLECTION[row.kind] ?? '', unindexed(head));
	return name ? name + head.slice(unindexed(head).length) + tail(rest) : path;
}

const blank = (value: unknown) =>
	value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

export const show = (value: unknown) =>
	blank(value) ? '—' : typeof value === 'string' ? value : JSON.stringify(value, null, 2);

const isObject = (value: unknown) => typeof value === 'object' && value !== null;

/** The one change of a row when both values are short enough to read on the row itself. */
export function inlineChange(row: SyncRow): SyncChange | null {
	const change = row.changes?.length === 1 ? row.changes[0]! : null;
	const short = (value: unknown) => !isObject(value) && show(value).length <= 40 && !show(value).includes('\n');
	return change && short(change.source) && short(change.target) ? change : null;
}

export interface DiffLine {
	sign: '+' | '-' | ' ';
	text: string;
}

/** Line diff of two JSON values, from what is here to what the source has; null when one side is not an object. */
export function jsonLines(change: SyncChange): DiffLine[] | null {
	if (!isObject(change.source) || !isObject(change.target)) return null;

	return diffJson(change.target as object, change.source as object).flatMap((part) =>
		part.value
			.replace(/\n$/, '')
			.split('\n')
			.map((text): DiffLine => ({ sign: part.added ? '+' : part.removed ? '-' : ' ', text })),
	);
}

/** What a row on one side only holds: empty values left out, `meta` and `schema` of the data model one level open. */
export function sideEntries(row: SyncRow): { path: string; value: unknown }[] {
	const out: { path: string; value: unknown }[] = [];

	// In the data model these repeat the key of the row, at the top and inside `meta` and `schema`.
	const repeats = row.group === 'schema' ? ['collection', 'field', 'name', 'table'] : [];

	for (const [key, value] of Object.entries(row.source ?? row.target ?? {})) {
		if (repeats.includes(key)) continue;

		if (row.group === 'schema' && (key === 'meta' || key === 'schema') && isObject(value)) {
			for (const [k, v] of Object.entries(value as object)) {
				if (!blank(v) && !repeats.includes(k)) out.push({ path: `${key}.${k}`, value: v });
			}
		} else if (Array.isArray(value) && value.length > 0 && value.every(isObject)) {
			// Nested rows (fields of a new collection, operations of a flow) by their name.
			const names = (value as Record<string, unknown>[]).map((v) => v['field'] ?? v['name'] ?? v['key'] ?? v['id']);
			out.push({ path: key, value: names.join(', ') });
		} else if (!blank(value)) {
			out.push({ path: key, value });
		}
	}

	return out;
}
