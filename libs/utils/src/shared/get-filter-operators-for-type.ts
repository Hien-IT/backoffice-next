// Ported from DR: packages/utils/shared/get-filter-operators-for-type.ts
import type { ClientFilterOperator, Type } from '@backoffice/types';

type GetFilterOperationsForTypeOptions = {
	includeValidation?: boolean;
};

export function getFilterOperatorsForType(
	type: Type,
	opts?: GetFilterOperationsForTypeOptions,
): ClientFilterOperator[] {
	const validationOnlyStringFilterOperators: ClientFilterOperator[] = opts?.includeValidation ? ['regex'] : [];

	switch (type) {
		// Text
		case 'binary':
		case 'string':
		case 'text':
		case 'csv':
			return [
				'contains',
				'ncontains',
				'icontains',
				'nicontains', // Backoffice (spec 044, D-250): from DR 12 PR 28350
				'starts_with',
				'nstarts_with',
				'istarts_with',
				'nistarts_with',
				'ends_with',
				'nends_with',
				'iends_with',
				'niends_with',
				'eq',
				'neq',
				'ieq', // Backoffice (spec 044, D-250): from DR 12 PR 28350
				'nieq',
				'empty',
				'nempty',
				'null',
				'nnull',
				'in',
				'nin',
				...validationOnlyStringFilterOperators,
			];

		case 'hash':
			return ['empty', 'nempty', 'null', 'nnull'];

		case 'uuid':
			return ['eq', 'neq', 'null', 'nnull', 'in', 'nin'];

		case 'json':
			return ['null', 'nnull'];

		case 'boolean':
			return ['eq', 'neq', 'null', 'nnull'];

		// Numbers
		case 'bigInteger':
		case 'integer':
		case 'decimal':
		case 'float':
			return ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'between', 'nbetween', 'null', 'nnull', 'in', 'nin'];

		// Datetime
		case 'dateTime':
		case 'date':
		case 'time':
			return ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'between', 'nbetween', 'null', 'nnull', 'in', 'nin'];

		case 'geometry':
			return ['eq', 'neq', 'null', 'nnull', 'intersects', 'nintersects', 'intersects_bbox', 'nintersects_bbox'];

		default:
			return [
				'contains',
				'ncontains',
				'eq',
				'neq',
				'lt',
				'lte',
				'gt',
				'gte',
				'between',
				'nbetween',
				'empty',
				'nempty',
				'null',
				'nnull',
				'in',
				'nin',
				...validationOnlyStringFilterOperators,
			];
	}
}
