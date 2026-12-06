// Backoffice (spec 040, D-224, D-224.2, contracts/api.md): the system status of the instance that answers and of every
// other instance, under /backoffice/ (D-189.6). DR has no such route (404). Admin only, checked before any probe runs; never kept by the shared response
// cache (FR-022).
import { ForbiddenError, InvalidCredentialsError } from '@backoffice/errors';
import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import getDatabase from '../database/index.js';
import { respond } from '../middleware/respond.js';
import { readClusterStatus } from '../status/peers.js';

@Controller('backoffice/status')
export class BackofficeStatusController {
	@Get()
	async read(@Req() req: Request, @Res() res: Response): Promise<void> {
		// A share session and the public policy have no user: 401 before `admin` is looked at.
		if (!req.accountability?.user) throw new InvalidCredentialsError();
		if (!req.accountability.admin) throw new ForbiddenError();

		res.locals['cache'] = false;
		res.locals['payload'] = {
			data: await readClusterStatus({
				knex: getDatabase(),
				schema: req.schema,
				accountability: req.accountability,
			}),
		};

		return respond(req, res);
	}
}
