// Ported from DR: app/src/interfaces/_system/system-filter/utils.ts; Ported from DR: app/src/utils/extract-field-from-function.ts
import type { FieldFunction, Filter, Type } from '@directus/types';
import { getFilterOperatorsForType } from '@directus/utils';
import { get, isPlainObject } from 'lodash-es';

/** Backoffice (spec 045, D-251): the values a page offers for a field that declares no `choices`, by field path. */
export type FieldChoices = Record<string, { text: string; value: string }[]>;

export function getNodeName(node: Filter): string {
	if (!node) return '';
	return Object.keys(node)[0]!;
}

export function getField(node: Record<string, any>): string {
	const name = getNodeName(node);
	if (name.startsWith('_')) return '';
	if (!isPlainObject(node[name])) return '';

	const subFields = getField(node[name]);
	return subFields !== '' ? `${name}.${subFields}` : name;
}

export function fieldHasFunction(field: string) {
	return field.includes('(') && field.includes(')');
}

/**
 * Backoffice (spec 023): splits a field path at the dots outside parentheses, so a json path key keeps its own dots
 * (`author.json(meta, a.b, number)` → `['author', 'json(meta, a.b, number)']`). Used as a lodash path array: a string
 * path would also split at the `.` and `[` inside the key.
 */
export function splitFieldPath(field: string): string[] {
	return field.split(/\.(?![^(]*\))/);
}

export function getComparator(node: Record<string, any>): string {
	return getNodeName(get(node, splitFieldPath(getField(node))));
}

export function fieldToFilter(field: string, operator: string, value: any): Record<string, any> {
	return fieldToFilterR(splitFieldPath(field));

	function fieldToFilterR(sections: string[]): Record<string, any> {
		const section = sections.shift();

		if (section !== undefined) {
			return {
				[section]: fieldToFilterR(sections),
			};
		} else {
			return {
				[operator]: value,
			};
		}
	}
}

// Backoffice: REGEX_BETWEEN_PARENS of @directus/constants (not a dependency of apps/web), same pattern.
const REGEX_BETWEEN_PARENS = /\(([^()]+)\)/;

/** Function and field of a field wrapped in a function, `year(date_created)` → `{ fn: 'year', field: 'date_created' }`. */
export function extractFieldFromFunction(fieldKey: string): { fn: FieldFunction | null; field: string } {
	let functionName;

	if (fieldKey.includes('(') && fieldKey.includes(')')) {
		functionName = fieldKey.split('(')[0] as FieldFunction | undefined;
		const match = fieldKey.match(REGEX_BETWEEN_PARENS);
		if (match) fieldKey = match[1] as string;
	}

	return { fn: functionName ?? null, field: fieldKey };
}

/**
 * Backoffice (spec 044, D-250.4): the operators of a type, with the case-insensitive ones of the Backoffice API next to
 * their relatives for text types. `excludeInsensitive`: the row filter of a permission, which the API refuses with them.
 */
export function filterOperatorsForType(
	type: Type,
	{ includeValidation = false, excludeInsensitive = false } = {},
): string[] {
	const operators: string[] = getFilterOperatorsForType(type, { includeValidation });
	if (excludeInsensitive || !operators.includes('icontains')) return operators;

	return operators.flatMap((operator) => {
		if (operator === 'icontains') return [operator, 'nicontains'];
		if (operator === 'neq') return [operator, 'ieq', 'nieq'];
		return operator;
	});
}
