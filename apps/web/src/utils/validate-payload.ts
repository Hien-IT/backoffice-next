// Backoffice (spec 044, research R8): validatePayload of @directus/utils plus the case-insensitive operators of the
// Backoffice API, which the npm package ignores (every value passed). The operators are checked by a copy of
// libs/utils/src/shared/insensitive.ts (apps/web does not depend on @backoffice/*); both run the case table
// tests/fixtures/insensitive-rules/cases.json. Every other rule goes to the package as it is.
import type { Filter } from '@directus/types';
import { injectFunctionResults, type JoiOptions, validatePayload as directusValidatePayload } from '@directus/utils';
import { get, isPlainObject } from 'lodash-es';
import type { ValidationErrorItem } from '../components/form/utils/joi-to-error-extensions.ts';

/** The error codes and context keys of libs/utils/src/shared/generate-joi.ts. */
const OPERATORS = {
	_ieq: { type: 'string.ieq', context: 'valid', nullRule: '_eq' },
	_nieq: { type: 'string.nieq', context: 'invalid', nullRule: '_neq' },
	_nicontains: { type: 'string.nicontains', context: 'substring', nullRule: null },
} as const;

type InsensitiveOperator = keyof typeof OPERATORS;

export function validatePayload(
	filter: Filter,
	payload: Record<string, any>,
	options?: JoiOptions,
): { details: ValidationErrorItem[] }[] {
	const [key] = Object.keys(filter);

	if (key === '_and' || key === '_or') {
		const results = (Object.values(filter)[0] as Filter[]).map((sub) => validatePayload(sub, payload, options));
		return key === '_or' && results.some((errors) => errors.length === 0) ? [] : results.flat();
	}

	const leaf = insensitiveRule(filter);
	if (!leaf) return directusValidatePayload(filter, payload, options);

	const { path, operator, rule } = leaf;
	const { type, context, nullRule } = OPERATORS[operator];

	if (rule === null && nullRule) {
		const same = path.reduceRight<object>((inner, field) => ({ [field]: inner }), { [nullRule]: null });
		return directusValidatePayload(same as Filter, payload, options);
	}

	// The package ignores the operator, so this only checks that the value is there (`requireAll`) and its parents.
	const missing = directusValidatePayload(filter, payload, options);
	if (missing.length > 0) return missing;

	const value = get(injectFunctionResults(payload, filter), path);
	return matchesInsensitive(operator, rule, value) ? [] : [{ details: [{ path, type, context: { [context]: rule } }] }];
}

/** The path, operator and value of a rule `{ a: { b: { _ieq: 'x' } } }`; null for another operator. */
function insensitiveRule(filter: Filter): { path: string[]; operator: InsensitiveOperator; rule: unknown } | null {
	const path: string[] = [];
	let node: unknown = filter;

	while (isPlainObject(node)) {
		const [entry] = Object.entries(node as Record<string, unknown>);
		if (!entry) return null;

		const [key, value] = entry;
		if (Object.hasOwn(OPERATORS, key)) return { path, operator: key as InsensitiveOperator, rule: value };
		if (key.startsWith('_')) return null;

		path.push(key);
		node = value;
	}

	return null;
}

function filterText(value: unknown): string {
	return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : String(value);
}

function matchesInsensitive(operator: InsensitiveOperator, rule: unknown, value: unknown): boolean {
	if (value === undefined) return true;

	const isText = value !== null && (typeof value !== 'object' || value instanceof Date);

	if (operator === '_nicontains') {
		if (Array.isArray(value)) return value.every((item) => matchesInsensitive(operator, rule, item));
		return !isText || !filterText(value).toLowerCase().includes(filterText(rule).toLowerCase());
	}

	// A null rule went to the package, so only the value can be null here.
	const equal = isText && filterText(value).toLowerCase() === filterText(rule).toLowerCase();
	return operator === '_ieq' ? equal : !equal;
}
