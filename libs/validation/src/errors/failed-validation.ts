// Ported from DR: packages/validation/src/errors/failed-validation.ts
import { createError, type BackofficeErrorConstructor } from '@backoffice/errors';
import type { ClientFilterOperator } from '@backoffice/types';
import { toArray } from '@backoffice/utils';

export type ImportRowLines = {
	type: 'lines';
	rows: number[];
};

export type ImportRowRange = {
	type: 'range';
	start: number;
	end: number;
};

export type PasswordRuleType =
	| 'password_min_length'
	| 'password_uppercase'
	| 'password_lowercase'
	| 'password_number'
	| 'password_special'
	| 'password_regex'
	| 'password_history'
	| 'password_min_age';

export interface FailedValidationErrorExtensions {
	field: string;
	path: (string | number)[];
	// Backoffice (spec 035, D-218.1, contracts/api.md): one type per password policy rule a password breaks.
	// Backoffice (spec 042, D-237, data-model "Lỗi khi lưu"): the save-time rules of a Custom API definition.
	type: ClientFilterOperator | 'required' | 'email' | PasswordRuleType | `custom_api_${string}`;
	valid?: number | string | (number | string)[];
	invalid?: number | string | (number | string)[];
	substring?: string;
	rows?: (ImportRowLines | ImportRowRange)[];
}

export const messageConstructor = (extensions: FailedValidationErrorExtensions): string => {
	const atPath = extensions.path.length > 0 ? ` at "${extensions.path.join('.')}"` : '';
	let message = `Validation failed for field "${extensions.field}"${atPath}.`;

	if ('valid' in extensions) {
		switch (extensions.type) {
			case 'eq':
				message += ` Value has to be "${extensions.valid}".`;
				break;
			case 'ieq': // Backoffice (spec 044, D-250.5): from DR 12 PR 28350, also `nieq`, `nicontains` below
				message += ` Value has to be "${extensions.valid}" (case-insensitive).`;
				break;
			case 'lt':
				message += ` Value has to be less than "${extensions.valid}".`;
				break;
			case 'lte':
				message += ` Value has to be less than or equal to "${extensions.valid}".`;
				break;
			case 'gt':
				message += ` Value has to be greater than "${extensions.valid}".`;
				break;
			case 'gte':
				message += ` Value has to be greater than or equal to "${extensions.valid}".`;
				break;
			case 'in':
				message += ` Value has to be one of ${toArray(extensions.valid)
					.map((val) => `"${val}"`)
					.join(', ')}.`;

				break;
		}
	}

	if ('invalid' in extensions) {
		switch (extensions.type) {
			case 'neq':
				message += ` Value can't be "${extensions.invalid}".`;
				break;
			case 'nieq':
				message += ` Value can't be "${extensions.invalid}" (case-insensitive).`;
				break;
			case 'nin':
				message += ` Value can't be one of ${toArray(extensions.invalid)
					.map((val) => `"${val}"`)
					.join(', ')}.`;

				break;
		}
	}

	if ('substring' in extensions) {
		switch (extensions.type) {
			case 'contains':
			case 'icontains':
				message += ` Value has to contain "${extensions.substring}".`;
				break;
			case 'ncontains':
				message += ` Value can't contain "${extensions.substring}".`;
				break;
			case 'nicontains':
				message += ` Value can't contain "${extensions.substring}" (case-insensitive).`;
				break;
		}
	}

	switch (extensions.type) {
		case 'null':
			message += ` Value has to be null.`;
			break;
		case 'nnull':
			message += ` Value can't be null.`;
			break;
		case 'empty':
			message += ` Value has to be empty.`;
			break;
		case 'nempty':
			message += ` Value can't be empty.`;
			break;
		case 'required':
			message += ` Value is required.`;
			break;
		case 'regex':
			message += ` Value doesn't have the correct format.`;
			break;
		case 'email':
			message += ` Value has to be a valid email address.`;
			break;
	}

	return message;
};

export const FailedValidationError: BackofficeErrorConstructor<FailedValidationErrorExtensions> =
	createError<FailedValidationErrorExtensions>('FAILED_VALIDATION', messageConstructor, 400);
