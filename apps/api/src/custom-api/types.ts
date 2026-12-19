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

export interface EndpointStep {
	name: string;
	sql: string;
	min_rows: number | null;
	max_rows: number | null;
	outputs: string[];
}

export interface Endpoint {
	id: string;
	name: string;
	method: EndpointMethod;
	path: string;
	status: 'active' | 'inactive';
	params: EndpointParam[];
	sql: string | null;
	steps: EndpointStep[] | null;
	policies: string[];
	row_limit: number;
	timeout: number;
}

export const METHODS: readonly EndpointMethod[] = ['GET', 'POST', 'PATCH'];
export const PARAM_TYPES: readonly ParamType[] = ['string', 'integer', 'number', 'boolean', 'uuid', 'date', 'json'];

/** FR-018: the two values the server binds on every call; never a parameter, step or output name. */
export const RESERVED_NAMES = ['current_user', 'current_role'] as const;
