// Spec 042 (contracts/tests.md, research R16): helpers of the Custom API parity files. The routes live at Backoffice only
// (D-237, Directus 404), so most cases call one app; definitions are made through the Backoffice API as the admin and
// deleted after each file. Test tables are user collections made through Directus with their own name per run.
import { randomUUID } from 'node:crypto';
import { adminToken, appRequest, appUrl, type AppName } from '../directus-api.js';
import { getDbsToTest } from '../get-dbs-to-test.js';

export const MANAGE = '/backoffice/custom-apis';
export const NO_ID = '00000000-0000-4000-8000-000000000000';

export const [VENDOR] = getDbsToTest();
/** Postgres, MySQL (and its MariaDB, 5.7 images), SQLite: the vendors of FR-004; the others answer 503 (T049a). */
export const SUPPORTED = !['mssql', 'oracle', 'cockroachdb'].includes(VENDOR!);
export const POSTGRES = VENDOR === 'postgres' || VENDOR === 'postgres10';

export interface Answer {
	status: number;
	json: any;
	headers: Headers;
}

export interface CallOptions {
	token?: string | null;
	body?: unknown;
	base?: string;
}

/** One request; `token: null` sends none, no token means the admin of that app. */
export async function call(app: AppName, method: string, path: string, options: CallOptions = {}): Promise<Answer> {
	const token = options.token === undefined ? await adminToken(app) : options.token;
	// A body only where the route reads one: fetch refuses it on GET, and a JSON body on DELETE is a list of keys.
	const body = method === 'POST' || method === 'PATCH' ? options.body : undefined;
	const res = await fetch(new URL(path, options.base ?? appUrl(app)), {
		method,
		headers: {
			...(token ? { authorization: `Bearer ${token}` } : {}),
			...(body !== undefined ? { 'content-type': 'application/json' } : {}),
		},
		...(body !== undefined ? { body: JSON.stringify(body) } : {}),
	});
	const text = await res.text();
	let json: unknown = null;
	try {
		json = text ? JSON.parse(text) : null;
	} catch {
		json = text;
	}
	return { status: res.status, json, headers: res.headers };
}

export const bo = (method: string, path: string, options?: CallOptions) => call('backoffice', method, path, options);

export const errorOf = (answer: Answer) =>
	answer.json?.errors?.[0] as { message: string; extensions: Record<string, unknown> } | undefined;

/** The `field` and `type` of each FAILED_VALIDATION error of an answer. */
export const failures = (answer: Answer) =>
	((answer.json?.errors ?? []) as { extensions: { code: string; field?: string; type?: string } }[]).map(
		(error) => `${error.extensions.code}:${error.extensions.field}:${error.extensions.type}`,
	);

/** A short unique path prefix, so files and reruns never meet on the same `(method, path)`. */
export const prefix = (name: string) => `/parity-${name}-${randomUUID().slice(0, 8)}`;

const endpoints: string[] = [];

/** Creates an endpoint as the Backoffice admin and returns it; deleted by cleanupEndpoints(). */
export async function createEndpoint(definition: Record<string, unknown>): Promise<{ id: string; path: string }> {
	const answer = await bo('POST', MANAGE, { body: { name: 'parity', method: 'GET', ...definition } });
	if (answer.status !== 200) throw new Error(`create endpoint: ${answer.status} ${JSON.stringify(answer.json)}`);
	endpoints.push(answer.json.data.id);
	return answer.json.data;
}

export async function cleanupEndpoints(): Promise<void> {
	for (const id of endpoints.splice(0)) await bo('DELETE', `${MANAGE}/${id}`);
}

/** A user collection with an integer key and the given string/integer fields, made through Directus. */
export async function createTable(name: string, fields: Record<string, 'string' | 'integer'>): Promise<string> {
	await appRequest('directus', 'POST', '/collections', {
		collection: name,
		schema: {},
		meta: { hidden: true },
		fields: [
			{
				field: 'id',
				type: 'integer',
				meta: { hidden: true },
				schema: { is_primary_key: true, has_auto_increment: true },
			},
			...Object.entries(fields).map(([field, type]) => ({ field, type })),
		],
	});
	return name;
}

export const dropTable = (name: string) =>
	appRequest('directus', 'DELETE', `/collections/${name}`).catch(() => undefined);
