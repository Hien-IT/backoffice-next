// Backoffice (spec 044, D-250.5): the filter operators that ignore case, as a pure function for the rules checked outside
// the database (validation, conditions, the import permission, the flow Condition step, the registration e-mail filter).
export const INSENSITIVE_OPERATORS = ['_ieq', '_nieq', '_nicontains'] as const;

export type InsensitiveOperator = (typeof INSENSITIVE_OPERATORS)[number];

export function isInsensitiveOperator(operator: string | undefined): operator is InsensitiveOperator {
	return (INSENSITIVE_OPERATORS as readonly (string | undefined)[]).includes(operator);
}

/** The text a filter value or an item value is compared by; an invalid Date (`$NOW(+999999999 years)`) must not throw. */
export function filterText(value: unknown): string {
	return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : String(value);
}

/** Whether `value` passes the rule (contracts/validation.md §1); a value that is not in the payload is not checked. */
export function matchesInsensitive(operator: InsensitiveOperator, rule: unknown, value: unknown): boolean {
	if (value === undefined) return true;

	const isText = value !== null && (typeof value !== 'object' || value instanceof Date);

	if (operator === '_nicontains') {
		if (Array.isArray(value)) return value.every((item) => matchesInsensitive(operator, rule, item));
		return !isText || !filterText(value).toLowerCase().includes(filterText(rule).toLowerCase());
	}

	const equal =
		value === null || rule === null
			? value === rule
			: isText && filterText(value).toLowerCase() === filterText(rule).toLowerCase();

	return operator === '_ieq' ? equal : !equal;
}
