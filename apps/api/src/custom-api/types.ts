// Backoffice (spec 042, data-model.md): one row of backoffice_endpoints and its JSON parts, as the service writes them.

export type EndpointMethod = 'GET' | 'POST' | 'PATCH';
export type ParamType = 'string' | 'integer' | 'number' | 'boolean' | 'uuid' | 'date' | 'json';

export interface EndpointParam {
	name: string;
	in: 'path' | 'query' | 'body';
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
	id: string;
	name: string;
	method: EndpointMethod;
	path: string;
	status: 'active' | 'inactive';
	params: EndpointParam[];
	/** The select of a GET endpoint, the script (1 to 10 statements) of a POST or PATCH endpoint. */
	sql: string | null;
	/** Owner change 2026-12-21: always null; the column stays (migrations are up only), the script is in `sql`. */
	steps: null;
	policies: string[];
	row_limit: number;
	timeout: number;
}

export const METHODS: readonly EndpointMethod[] = ['GET', 'POST', 'PATCH'];
export const PARAM_TYPES: readonly ParamType[] = ['string', 'integer', 'number', 'boolean', 'uuid', 'date', 'json'];

/** FR-018: the two values the server binds on every call; never a parameter name, never overwritten by a returned column. */
export const RESERVED_NAMES = ['current_user', 'current_role'] as const;
