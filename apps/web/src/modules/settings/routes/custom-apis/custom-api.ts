// Backoffice (spec 042, data-model.md, contracts/web.md): the shapes of an endpoint definition as the pages edit them,
// and the rules of the form that only hide or show controls (the server checks every rule when it saves).
export type Method = 'GET' | 'POST' | 'PATCH';
export type ParamIn = 'path' | 'query' | 'body';
export type ParamType = 'string' | 'integer' | 'number' | 'boolean' | 'uuid' | 'date' | 'json';

export interface Param {
	name: string;
	in: ParamIn;
	type: ParamType;
	array: boolean;
	max_items: number | null;
	required: boolean;
	default: unknown;
	min: number | null;
	max: number | null;
	max_length: number | null;
}

export interface Step {
	name: string;
	sql: string;
	min_rows: number | null;
	max_rows: number | null;
	outputs: string[];
}

export interface Endpoint {
	id?: string;
	name: string;
	method: Method;
	path: string;
	status: 'active' | 'inactive';
	params: Param[];
	sql: string | null;
	steps: Step[] | null;
	policies: string[];
	row_limit: number;
	timeout: number;
}

export const METHODS: Method[] = ['GET', 'POST', 'PATCH'];
export const TYPES: ParamType[] = ['string', 'integer', 'number', 'boolean', 'uuid', 'date', 'json'];
export const MAX_STEPS = 10;

/** Badge recipe, Light, size sm (recipe Q-60 question 7). */
const BADGE = 'inline-flex items-center justify-center gap-1 rounded-full px-2.5 py-0.5 text-theme-xs font-medium';
export const STATUS_BADGE = {
	active: `${BADGE} bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400`,
	inactive: `${BADGE} bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80`,
} as const;

export function newEndpoint(): Endpoint {
	return {
		name: '',
		method: 'GET',
		path: '',
		status: 'active',
		params: [],
		sql: '',
		steps: null,
		policies: [],
		row_limit: 100,
		timeout: 5,
	};
}

export function newParam(): Param {
	return {
		name: '',
		in: 'query',
		type: 'string',
		array: false,
		max_items: null,
		required: false,
		default: null,
		min: null,
		max: null,
		max_length: null,
	};
}

export function newStep(): Step {
	return { name: '', sql: '', min_rows: 0, max_rows: 1, outputs: [] };
}

/** Locations a parameter may take for a method (`body` only with POST and PATCH). */
export const locationsFor = (method: Method): ParamIn[] =>
	method === 'GET' ? ['path', 'query'] : ['path', 'query', 'body'];

/** Types a parameter may take at a location (`json` only in the body). */
export const typesFor = (location: ParamIn): ParamType[] =>
	location === 'body' ? TYPES : TYPES.filter((t) => t !== 'json');

/** Which of the second-row controls fit a parameter (data-model.md "Tham số"). */
export function paramControls(param: Param) {
	const path = param.in === 'path';
	const numeric = param.type === 'integer' || param.type === 'number';

	return {
		array: !path && param.type !== 'json',
		maxItems: param.array && !path && param.type !== 'json',
		required: !path,
		default: !path && param.type !== 'json',
		range: numeric,
		maxLength: param.type === 'string',
	};
}

/** Clears the values that no longer fit after the location or the type changed, so the server gets a clean parameter. */
export function cleanParam(param: Param): Param {
	const fit = paramControls(param);

	return {
		...param,
		array: fit.array ? param.array : false,
		max_items: fit.array && param.array ? param.max_items : null,
		required: param.in === 'path' ? true : param.required,
		default: fit.default ? param.default : null,
		min: fit.range ? param.min : null,
		max: fit.range ? param.max : null,
		max_length: fit.maxLength ? param.max_length : null,
	};
}

/**
 * A step writes when its first word is insert or update (the server's `firstKeyword` rule, checks.ts): only then it
 * has a range of affected rows, and the server refuses a range on any other step. A guess for the form only.
 */
export const isWriteStep = (sql: string): boolean =>
	/^[\s(]*(insert|update)\b/i.test(sql.replace(/^(\s|--[^\n]*(\n|$)|\/\*[\s\S]*?\*\/)+/, ''));

/** The range controls show while the statement is empty (a new step) or writes. */
export const showsRange = (sql: string): boolean => sql.trim() === '' || isWriteStep(sql);

/** The part of the definition the chosen method keeps (question 13: the other part stays on the page only). */
export function payloadFor(endpoint: Endpoint): Omit<Endpoint, 'id'> {
	// Only the keys the API takes: a loaded item also carries path_shape and the date/user columns, which it refuses.
	const { name, method, path, status, policies, row_limit, timeout } = endpoint;
	const get = method === 'GET';

	return {
		name,
		method,
		path,
		status,
		policies,
		row_limit,
		timeout,
		params: endpoint.params.map(cleanParam),
		sql: get ? endpoint.sql : null,
		steps: get
			? null
			: (endpoint.steps ?? []).map((step) =>
					isWriteStep(step.sql) ? step : { ...step, min_rows: null, max_rows: null },
				),
	};
}

/** Translation key of a FAILED_VALIDATION `type` (data-model.md "Lỗi khi lưu"); null for a type the page does not know. */
export function errorKey(type: unknown, known: (key: string) => boolean): string | null {
	if (typeof type !== 'string' || !type.startsWith('custom_api_')) return null;
	const key = `custom_api_error_${type.slice('custom_api_'.length)}`;
	return known(key) ? key : null;
}
