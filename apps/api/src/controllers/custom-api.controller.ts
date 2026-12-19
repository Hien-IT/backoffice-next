// Backoffice (spec 042, D-237, D-237.1, contracts/api.md, research R4): `/api/<path>`, the endpoints admins define with
// SQL. DR has no such route (404). With BACKOFFICE_CUSTOM_API_ENABLED off the handler passes the request on, so an
// extension named `api` and the 404 handler answer as before 042 (SC-015); on, every method below `/api` lands here.
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InvalidCredentialsError, RouteNotFoundError } from '@backoffice/errors';
import { All, Controller, Next, Req, Res } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { canCall } from '../custom-api/access.js';
import { getActiveEndpoints } from '../custom-api/definitions.js';
import { isCustomApiEnabled, isSupportedVendor } from '../custom-api/enabled.js';
import { CustomApiDatabaseError } from '../custom-api/errors.js';
import { readValues } from '../custom-api/params.js';
import { matchPath } from '../custom-api/path.js';
import { CustomApiRunError, effectiveLimit, runSelect } from '../custom-api/runner.js';
import getDatabase, { getDatabaseClient } from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import { destroyOnDisconnect } from '../utils/destroy-on-disconnect.js';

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

		// shortcut: POST and PATCH endpoints run in wave 2 (steps in one transaction); until then they answer 404.
		if (!isSupportedVendor(vendor) || method !== 'GET') throw notFound();

		const match = matchPath(await getActiveEndpoints(knex), method, req.path.slice('/api'.length));
		if (!match) throw notFound();

		const { endpoint } = match;
		if (!(await canCall(endpoint, accountability, { knex, schema: req.schema }))) throw new ForbiddenError();

		const values = readValues(endpoint.params, { path: match.params, query: req.query, body: req.body });
		const abort = new AbortController();
		destroyOnDisconnect(res, () => abort.abort());

		try {
			const rows = await runSelect(knex, vendor, {
				sql: endpoint.sql ?? '',
				bindings: { ...values, current_user: accountability.user ?? null, current_role: accountability.role ?? null },
				limit: effectiveLimit(endpoint.row_limit, useEnv()),
				timeout: endpoint.timeout,
				signal: abort.signal,
			});

			res.locals['payload'] = { data: rows };
			return respond(req, res);
		} catch (error) {
			if (!(error instanceof CustomApiRunError)) throw error;

			// FR-051: the database message (tables, columns, SQL) only goes to the server log.
			useLogger().error(
				error.cause,
				`Custom API ${endpoint.id} ${req.method} ${req.path} failed (${error.databaseCode})`,
			);
			throw new CustomApiDatabaseError({ database_code: error.databaseCode });
		}
	}
}
