// Spec 041 (D-234, contracts/web.md "Thay đổi đang chờ và payload", research R3, R4, R5, R7): the pending type or
// length change of an existing field and the body of its PATCH /fields.
import type { Field, Type } from '@directus/types';
import { isEqual } from 'lodash-es';
import type { CollectionIndex } from '../../../../../../composables/use-collection-indexes.ts';
import type { DeepPartial } from '../store/types.ts';
import { indexPlan } from './index-plan.ts';
import { targetsFor, type TypeChangeLoss } from './pairs.ts';

export interface PendingTypeChange {
	/** Equal when only the length changes. */
	from: Type;
	to: Type;
	lengthFrom: number | null;
	lengthTo: number | null;
	/** null when only the length changes. */
	group: 1 | 2 | 3 | null;
	loss: TypeChangeLoss | null;
	/** The original default when it is not null and null is sent; undefined otherwise. */
	defaultDropped: unknown;
	/** What the original field had, does not fit the new type, and the admin has not replaced. */
	metaDropped: ('interface' | 'display')[];
	/** Indexes deleted for good (FR-026), by name. */
	indexesDropped: string[];
}

const DEFAULT_LENGTH = 255;

/** A cleared input of the form gives ''. */
const blank = (value: unknown) => value === null || value === undefined || value === '';

/** The whole number the API makes of the value (`12.5` is varchar(12)); null when it is no length. */
function length(value: unknown): number | null {
	const number = blank(value) ? 0 : Math.trunc(Number(value));
	return Number.isInteger(number) && number > 0 ? number : null;
}

/**
 * The length a string column gets: the one in the form; when the input is empty, the original length of a string field
 * or 255 (the placeholder of the create form). null for other types.
 */
export function targetLength(type: unknown, maxLength: unknown, original: DeepPartial<Field>): number | null {
	if (type !== 'string') return null;
	return length(maxLength) ?? (original.type === 'string' ? length(original.schema?.max_length) : DEFAULT_LENGTH);
}

export function pendingTypeChange(input: {
	original: DeepPartial<Field>;
	field: DeepPartial<Field>;
	vendor: string | null;
	collection: string;
	indexes: CollectionIndex[];
}): PendingTypeChange | null {
	const { original, field, vendor, collection, indexes } = input;
	const from = original.type as Type | undefined;
	const to = (field.type ?? from) as Type | undefined;
	if (!from || !to) return null;

	const lengthFrom = from === 'string' ? length(original.schema?.max_length) : null;
	const lengthTo = targetLength(to, field.schema?.max_length, original);
	if (from === to && lengthFrom === lengthTo) return null;

	const pair = from === to ? undefined : targetsFor(vendor, from).find((target) => target.to === to);
	let loss: TypeChangeLoss | null = null;

	if (from === to) {
		// No current length is an unlimited column.
		if (lengthTo !== null && lengthTo < (lengthFrom ?? Infinity)) loss = 'truncate';
	} else if (pair?.loss) {
		loss = pair.loss;
	} else if (to === 'string' && lengthTo !== null && lengthTo < DEFAULT_LENGTH) {
		// FR-014: a shorter string than the 255 the create form proposes can cut the converted values.
		loss = 'truncate';
	}

	const originalDefault = original.schema?.default_value;
	const sentDefault = field.schema?.default_value;
	const metaDropped: PendingTypeChange['metaDropped'] = [];
	if (from !== to && original.meta?.interface && !field.meta?.interface) metaDropped.push('interface');
	if (from !== to && original.meta?.display && !field.meta?.display) metaDropped.push('display');

	return {
		from,
		to,
		lengthFrom,
		lengthTo,
		group: pair?.group ?? null,
		loss,
		defaultDropped:
			from !== to &&
			originalDefault !== null &&
			originalDefault !== undefined &&
			sentDefault !== undefined &&
			blank(sentDefault)
				? originalDefault
				: undefined,
		metaDropped,
		indexesDropped: indexPlan(vendor, collection, original, to, indexes).names,
	};
}

/**
 * The PATCH body: the edits of the form, with `type` and `schema` always there (R3: /fields only ALTERs the column
 * when the body has `schema`), the length of a string target, the precision and scale of a decimal or float target.
 */
export function typeChangePayload(fieldUpdates: DeepPartial<Field>, original: DeepPartial<Field>): DeepPartial<Field> {
	const to = (fieldUpdates.type ?? original.type) as Type;
	const schema: Record<string, unknown> = { ...fieldUpdates.schema };

	if (to === 'string') schema['max_length'] = targetLength(to, schema['max_length'], original) ?? DEFAULT_LENGTH;

	if (to === 'decimal' || to === 'float') {
		if (blank(schema['numeric_precision'])) schema['numeric_precision'] = original.schema?.numeric_precision ?? 10;
		if (blank(schema['numeric_scale'])) schema['numeric_scale'] = original.schema?.numeric_scale ?? 5;
	}

	// A default typed, then cleared, is no default (FR-017).
	if (to !== original.type && schema['default_value'] === '') schema['default_value'] = null;

	const body: DeepPartial<Field> = { ...fieldUpdates, type: to, schema: schema as DeepPartial<Field>['schema'] };
	if (body.meta && isEqual(body.meta, {})) delete body.meta;
	return body;
}
