// Backoffice (spec 042, FR-012..FR-016, FR-013a, FR-013b, FR-014a, research R7): the values of a call, checked against
// the declared parameters before any SQL runs, and the SQL with every array parameter split into one bind per element.
// Values only ever reach the SQL as named bindings (FR-015): the only text this module puts into the SQL is the names
// of the binds it generates.
import { InvalidPayloadError, InvalidQueryError } from '@backoffice/errors';
import Joi from 'joi';
import { isPlainObject } from 'lodash-es';
import type { EndpointParam } from './types.js';

export interface CallInput {
	path: Record<string, string>;
	query: Record<string, unknown>;
	body: unknown;
}

/** The array size when `max_items` is empty (data-model `Tham số.max_items`). */
export const DEFAULT_MAX_ITEMS = 100;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE =
	/^(\d{4})-(\d{2})-(\d{2})(?:[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** FR-013, research R7: a date is an ISO 8601 date or date-time, bound as the string itself. */
export function isIsoDate(value: string): boolean {
	const match = ISO_DATE.exec(value);
	if (!match) return false;

	const [year, month, day] = match.slice(1, 4).map(Number) as [number, number, number];
	return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function itemSchema(param: EndpointParam): Joi.Schema {
	switch (param.type) {
		case 'string': {
			const schema = Joi.string().allow('');
			return param.max_length ? schema.max(param.max_length) : schema;
		}

		case 'integer':
		case 'number': {
			let schema = param.type === 'integer' ? Joi.number().integer() : Joi.number();
			if (param.min !== null && param.min !== undefined) schema = schema.min(param.min);
			if (param.max !== null && param.max !== undefined) schema = schema.max(param.max);
			return schema;
		}

		case 'boolean':
			return Joi.boolean();

		case 'uuid':
			return Joi.string().pattern(UUID).messages({ 'string.pattern.base': '{{#label}} must be a valid UUID' });

		case 'date':
			return Joi.string()
				.custom((value: string, helpers) => (isIsoDate(value) ? value : helpers.error('any.invalid')))
				.messages({ 'any.invalid': '{{#label}} must be an ISO 8601 date' });

		case 'json':
			return Joi.alternatives().try(Joi.object().unknown(true), Joi.array()).messages({
				'alternatives.types': '{{#label}} must be an object or an array',
			});
	}
}

function schemaOf(param: EndpointParam): Joi.Schema {
	const item = itemSchema(param);

	if (!param.array) return item.label(param.name);

	return Joi.array()
		.items(item.label(param.name))
		.min(1)
		.max(param.max_items ?? DEFAULT_MAX_ITEMS)
		.label(param.name);
}

/**
 * The values of every declared parameter, typed: missing and not required gives the default, else null. Throws 400
 * naming the parameter: INVALID_QUERY for path and query, INVALID_PAYLOAD for the body. A query key that is not a
 * declared query parameter is refused, except `access_token` (FR-014a); a body key that is not a declared body
 * parameter is refused, `access_token` too.
 */
export function readValues(params: readonly EndpointParam[], input: CallInput): Record<string, unknown> {
	const query = input.query ?? {};
	const queryNames = new Set(params.filter((p) => p.in === 'query').map((p) => p.name));

	for (const key of Object.keys(query)) {
		if (key !== 'access_token' && !queryNames.has(key)) {
			throw new InvalidQueryError({ reason: `"${key}" is not allowed` });
		}
	}

	const body = input.body ?? {};
	const bodyNames = new Set(params.filter((p) => p.in === 'body').map((p) => p.name));

	if (!isPlainObject(body)) {
		if (bodyNames.size > 0) throw new InvalidPayloadError({ reason: 'The body must be a JSON object' });
	} else {
		for (const key of Object.keys(body)) {
			if (!bodyNames.has(key)) throw new InvalidPayloadError({ reason: `"${key}" is not allowed` });
		}
	}

	const values: Record<string, unknown> = {};

	for (const param of params) {
		const source: Record<string, unknown> =
			param.in === 'path' ? input.path : param.in === 'query' ? query : (body as Record<string, unknown>);

		let raw = source[param.name];

		if (raw === undefined) {
			if (param.required || param.in === 'path') fail(param, `"${param.name}" is required`);
			values[param.name] = param.default ?? null;
			continue;
		}

		// FR-013a: in a query a single value is an array of one; a repeated key or `name[]` comes as an array (qs).
		if (param.array && param.in === 'query' && typeof raw === 'string') raw = [raw];

		const { value, error } = schemaOf(param).validate(raw, { convert: true });
		if (error) fail(param, error.details[0]!.message);

		values[param.name] = param.type === 'json' ? JSON.stringify(value) : value;
	}

	return values;
}

function fail(param: EndpointParam, reason: string): never {
	if (param.in === 'body') throw new InvalidPayloadError({ reason });
	throw new InvalidQueryError({ reason });
}

/** The named binding syntax of Knex (`knex/lib/formatter/rawFormatter.js`), so what is split is what Knex binds. */
export const KNEX_NAMED_BINDING = /\\?(:(\w+):(?=::)|:(\w+):(?!:)|:(\w+))/g;

/**
 * R7, measured M-10: an array value bound as one placeholder breaks on Postgres and silently matches nothing on
 * SQLite, so `:ids` becomes `:__ids_0, :__ids_1, …` with one binding per element.
 */
export function splitArrays(
	sql: string,
	bindings: Record<string, unknown>,
): { sql: string; bindings: Record<string, unknown> } {
	const out: Record<string, unknown> = {};

	for (const [name, value] of Object.entries(bindings)) {
		if (Array.isArray(value)) value.forEach((item, i) => (out[`__${name}_${i}`] = item));
		else out[name] = value;
	}

	const split = sql.replace(KNEX_NAMED_BINDING, (match, p1: string, _p2, _p3, p4: string | undefined) => {
		if (match !== p1 || !p4) return match;

		const value = bindings[p4];
		return Array.isArray(value) ? value.map((_, i) => `:__${p4}_${i}`).join(', ') : match;
	});

	return { sql: split, bindings: out };
}
