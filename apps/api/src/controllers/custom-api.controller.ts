// Backoffice (spec 042, D-237, D-237.1, contracts/api.md, research R4): `/api/<path>`, the endpoints admins define with
// SQL. DR has no such route (404). With BACKOFFICE_CUSTOM_API_ENABLED off the handler passes the request on, so an
// extension named `api` and the 404 handler answer as before 042 (SC-015); on, every method below `/api` lands here.
import { useEnv } from '@backoffice/env';
import {
	ForbiddenError,
	InvalidCredentialsError,
	RouteNotFoundError,
	UnsupportedMediaTypeError,
} from '@backoffice/errors';
import { All, Controller, Next, Req, Res } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { getCache } from '../cache.js';
import { canCall } from '../custom-api/access.js';
import { splitStatements } from '../custom-api/checks.js';
import { getActiveEndpoints } from '../custom-api/definitions.js';
import { isCustomApiEnabled, isSupportedVendor } from '../custom-api/enabled.js';
import { callerError } from '../custom-api/errors.js';
import { readValues } from '../custom-api/params.js';
import { matchPath } from '../custom-api/path.js';
import { CustomApiRunError, effectiveLimit, runSelect, runWrite, type StepCount } from '../custom-api/runner.js';
import type { Endpoint } from '../custom-api/types.js';
import getDatabase, { getCustomApiDatabase, getDatabaseClient } from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import { destroyOnDisconnect } from '../utils/destroy-on-disconnect.js';
import { shouldClearCache } from '../utils/should-clear-cache.js';

@Controller('api')
export class CustomApiController {
	@All()
	async root(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		return this.call(req, res, next);
	}

	@All('*splat')
	async deep(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		return this.call(req, res, next);
	}

	/** contracts/api.md "Thứ tự trả lời": no SQL runs before the parameters are checked. */
	private async call(req: Request, res: Response, next: NextFunction): Promise<void> {
		if (!isCustomApiEnabled()) return next();

		const accountability = req.accountability;

		if (!accountability || accountability.share || (!accountability.user && !accountability.admin)) {
			throw new InvalidCredentialsError();
		}

		res.locals['cache'] = false;

		const knex = getDatabase();
		const vendor = getDatabaseClient(knex);
		const notFound = () => new RouteNotFoundError({ path: req.path });

		// HEAD runs the GET endpoint like Express does for every other GET route (M-14); Express drops the body.
		const method = req.method === 'HEAD' ? 'GET' : req.method;

		if (!isSupportedVendor(vendor)) throw notFound();

		const match = matchPath(await getActiveEndpoints(knex, vendor), method, req.path.slice('/api'.length));
		if (!match) throw notFound();

		const { endpoint } = match;
		if (!(await canCall(endpoint, accountability, { knex, schema: req.schema }))) throw new ForbiddenError();

		// OWASP run 2026-12-21 (measured): a browser sends the session cookie by itself, so a form on another site could
		// run a write as text/plain. A JSON content type cannot leave a browser cross-site without a CORS preflight.
		// Callers with a token in the header or the query are not concerned.
		const cookie = req.cookies?.[useEnv()['SESSION_COOKIE_NAME'] as string];
		const mediaType = req.headers['content-type'] ?? '';

		if (method !== 'GET' && cookie && cookie === req.token && !/^application\/json\s*(;|$)/i.test(mediaType)) {
			throw new UnsupportedMediaTypeError({ mediaType: mediaType || 'none', where: 'Content-Type header' });
		}

		const values = readValues(endpoint.params, { path: match.params, query: req.query, body: req.body });
		const bindings = {
			...values,
			current_user: accountability.user ?? null,
			current_role: accountability.role ?? null,
		};
		const limit = effectiveLimit(endpoint.row_limit, useEnv());
		const abort = new AbortController();
		destroyOnDisconnect(res, () => abort.abort());

		const counts: StepCount[] = [];
		const started = performance.now();

		let data: Awaited<ReturnType<typeof runSelect | typeof runWrite>>;

		try {
			data =
				endpoint.method === 'GET'
					? await runSelect(getCustomApiDatabase(knex), vendor, {
							sql: endpoint.sql ?? '',
							bindings,
							limit,
							timeout: endpoint.timeout,
							signal: abort.signal,
						})
					: await runWrite(
							getCustomApiDatabase(knex),
							vendor,
							{
								statements: splitStatements(endpoint.sql ?? ''),
								bindings,
								limit,
								timeout: endpoint.timeout,
								signal: abort.signal,
							},
							counts,
						);
		} catch (error) {
			const run = error instanceof CustomApiRunError ? error : null;
			if (endpoint.method !== 'GET') {
				logWrite(endpoint, accountability, counts, started, `rollback (${run?.databaseCode ?? errorCode(error)})`);
			}

			if (!run) throw error;

			const { answer, translated } = await callerError(run, knex);

			// FR-051: the database message (tables, columns, SQL) only goes to the server log.
			if (!translated) {
				useLogger().error(
					run.cause,
					`Custom API ${endpoint.id} ${endpoint.method} ${endpoint.path} failed (${run.databaseCode})`,
				);
			}

			throw answer;
		}

		// Outside the try: once committed, a failing cache clear must not log a rollback (audit 2026-12-21).
		if (endpoint.method !== 'GET') {
			logWrite(endpoint, accountability, counts, started, 'commit');

			// FR-055, R12: after a commit, the rule of /items (CACHE_AUTO_PURGE; no collection for the ignore list).
			const { cache } = getCache();
			if (shouldClearCache(cache)) await cache.clear();
		}

		res.locals['payload'] = { data };
		return respond(req, res);
	}
}

function errorCode(error: unknown): string {
	return (error as { code?: unknown })?.code === undefined ? 'ERROR' : String((error as { code: unknown }).code);
}

/**
 * FR-052, FR-053, R13: one info line per call of a POST or PATCH endpoint, after the commit or the rollback. The path is
 * the one of the definition, never the request's, and no body or parameter value goes in.
 */
function logWrite(
	endpoint: Endpoint,
	accountability: NonNullable<Request['accountability']>,
	counts: StepCount[],
	started: number,
	outcome: string,
): void {
	const steps = counts.map(({ statement, rows }) => `${statement}=${rows}`).join(',');
	const ms = Math.round(performance.now() - started);

	useLogger().info(
		`Custom API ${endpoint.id} ${endpoint.method} ${endpoint.path} user=${accountability.user ?? '-'} ip=${accountability.ip ?? '-'} steps=${steps || '-'} ${ms}ms ${outcome}`,
	);
}
