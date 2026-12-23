// Backoffice (spec 043, FR-036, FR-037, research R6.3): which fields the Spreadsheet layout edits in place.
import type { Field } from '@directus/types';
import { getDefaultInterfaceForType } from '../../utils/get-default-interface-for-type.ts';

const NUMBERS = ['integer', 'bigInteger', 'float', 'decimal'];

/** Field types by interface. */
export const EDITABLE: Record<string, string[]> = {
	input: ['string', ...NUMBERS],
	'input-multiline': ['text'],
	boolean: ['boolean'],
	datetime: ['date', 'dateTime', 'time', 'timestamp'],
	'select-dropdown': ['string', ...NUMBERS],
};

const GENERATED = ['date-created', 'date-updated', 'user-created', 'user-updated'];

export function isEditable(field: Field): boolean {
	const { meta, schema, type } = field;

	if (schema?.is_primary_key || schema?.is_generated) return false;
	if (meta?.readonly || meta?.hidden || meta?.conditions?.length) return false;
	if (meta?.special?.some((special) => GENERATED.includes(special))) return false;

	return !!EDITABLE[meta?.interface ?? getDefaultInterfaceForType(type)]?.includes(type);
}

/** Whether the editor of an editable field is a text or number box, so that typing in its cell enters the text. */
export function isTyped({ meta, type }: Field): boolean {
	return ['input', 'input-multiline'].includes(meta?.interface ?? getDefaultInterfaceForType(type));
}

/** Whether two values of a field are the same once read as its type; an empty string is not null (FR-040). */
export function isSameValue(type: string, a: unknown, b: unknown): boolean {
	const left = a ?? null;
	const right = b ?? null;
	if (left === right) return true;
	if (left === null || right === null || left === '' || right === '') return false;
	if (type === 'boolean') return !!left === !!right;
	if (type === 'timestamp') return Date.parse(String(left)) === Date.parse(String(right));
	// bigInteger by its digits: two different ones can be the same Number.
	if (['integer', 'float', 'decimal'].includes(type)) return Number(left) === Number(right);
	return String(left) === String(right);
}
