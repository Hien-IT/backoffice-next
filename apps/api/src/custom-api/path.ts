// Backoffice (spec 042, FR-007..FR-012, research R6): the path of an endpoint and the match of a request path.
// A path is stored as `/orders/:id`: it starts with `/`, has no trailing `/` and no empty segment; a segment is either
// lower-case letters, digits and `-`, or `:name`.

const LITERAL = /^[a-z0-9-]+$/;
const PARAM = /^:([a-z][a-z0-9_]*)$/;

export function isValidPath(path: unknown): path is string {
	if (typeof path !== 'string' || path.length > 255 || !path.startsWith('/')) return false;

	const segments = path.slice(1).split('/');
	return segments.every((segment) => LITERAL.test(segment) || PARAM.test(segment));
}

const segmentsOf = (path: string) => path.slice(1).split('/');

/** The names of the `:name` segments, in order. */
export function pathParamNames(path: string): string[] {
	return segmentsOf(path).flatMap((segment) => PARAM.exec(segment)?.[1] ?? []);
}

/** FR-011: the path with every `:name` replaced by `:` (`/a/:x` and `/a/:y` have the same shape). */
export function pathShape(path: string): string {
	return (
		'/' +
		segmentsOf(path)
			.map((segment) => (PARAM.test(segment) ? ':' : segment))
			.join('/')
	);
}

export interface MatchableEndpoint {
	method: string;
	path: string;
	status: string;
}

export interface PathMatch<E> {
	endpoint: E;
	params: Record<string, string>;
}

/**
 * The active endpoint of this method that matches the request path (below `/api`), with its path values decoded.
 * Trailing `/` ignored, case kept; at the first segment where candidates differ a literal beats a `:name` (FR-011a),
 * whatever the creation order. An inactive endpoint takes no part (FR-008).
 */
export function matchPath<E extends MatchableEndpoint>(
	endpoints: readonly E[],
	method: string,
	requestPath: string,
): PathMatch<E> | null {
	const trimmed = requestPath.replace(/\/+$/, '');
	if (trimmed === '' || !trimmed.startsWith('/')) return null;

	let values: string[];

	try {
		values = segmentsOf(trimmed).map((segment) => decodeURIComponent(segment));
	} catch {
		return null;
	}

	let best: { endpoint: E; segments: string[] } | null = null;

	for (const endpoint of endpoints) {
		if (endpoint.method !== method || endpoint.status !== 'active') continue;

		const segments = segmentsOf(endpoint.path);
		if (segments.length !== values.length) continue;
		if (!segments.every((segment, i) => PARAM.test(segment) || segment === values[i])) continue;

		if (!best || moreSpecific(segments, best.segments)) best = { endpoint, segments };
	}

	if (!best) return null;

	const params: Record<string, string> = {};

	best.segments.forEach((segment, i) => {
		const name = PARAM.exec(segment)?.[1];
		if (name) params[name] = values[i]!;
	});

	return { endpoint: best.endpoint, params };
}

function moreSpecific(a: string[], b: string[]): boolean {
	for (let i = 0; i < a.length; i++) {
		const aParam = PARAM.test(a[i]!);
		const bParam = PARAM.test(b[i]!);
		if (aParam !== bParam) return !aParam;
	}

	return false;
}
