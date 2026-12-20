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

export interface Endpoint {
	id?: string;
	name: string;
	method: Method;
	path: string;
	status: 'active' | 'inactive';
	params: Param[];
	/** One select for GET, a script of 1 to 10 statements for POST and PATCH (owner change 2026-12-21). */
	sql: string | null;
	policies: string[];
	row_limit: number;
	timeout: number;
}

export const METHODS: Method[] = ['GET', 'POST', 'PATCH'];
export const TYPES: ParamType[] = ['string', 'integer', 'number', 'boolean', 'uuid', 'date', 'json'];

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

/** The definition as the API takes it. */
export function payloadFor(endpoint: Endpoint): Omit<Endpoint, 'id'> {
	// Only the keys the API takes: a loaded item also carries steps (always null), path_shape and the date/user columns.
	const { name, method, path, status, sql, policies, row_limit, timeout } = endpoint;

	return {
		name,
		method,
		path,
		status,
		policies,
		row_limit,
		timeout,
		params: endpoint.params.map(cleanParam),
		sql,
	};
}

/** Translation key of a FAILED_VALIDATION `type` (data-model.md "Lỗi khi lưu"); null for a type the page does not know. */
export function errorKey(type: unknown, known: (key: string) => boolean): string | null {
	if (typeof type !== 'string' || !type.startsWith('custom_api_')) return null;
	const key = `custom_api_error_${type.slice('custom_api_'.length)}`;
	return known(key) ? key : null;
}
