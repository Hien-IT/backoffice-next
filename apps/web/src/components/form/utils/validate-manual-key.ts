// Backoffice (D-275 of spec 014, owner 2026-12-31): a string key typed by hand takes unaccented Latin letters, digits,
// "-", "_", "." and ":" only. A key chosen from a list or a relation, and a key the item already has, are left alone.
import type { Field } from '@directus/types';
import type { validateItem } from './validate-item.ts';

const MANUAL_KEY = /^[A-Za-z0-9_.:-]*$/;

export function validateManualKey(
	edits: Record<string, any> | null | undefined,
	fields: Field[],
	existing: Record<string, any> | null = null,
): (ReturnType<typeof validateItem>[number] & { collection: string })[] {
	const key = fields.find(
		({ schema, type, meta }) =>
			schema?.is_primary_key && ['string', 'text'].includes(type) && (meta?.interface ?? 'input') === 'input',
	);

	const value = key && edits?.[key.field];
	if (!key || typeof value !== 'string' || value === existing?.[key.field] || MANUAL_KEY.test(value)) return [];

	return [
		{
			// With its collection the error also marks the field, not only the notice at the top of the form.
			collection: key.collection,
			field: key.field,
			path: [],
			type: 'manual_key',
			hidden: key.meta?.hidden,
			group: key.meta?.group,
		},
	];
}
