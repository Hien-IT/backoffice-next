// Backoffice (spec 042, FR-001..FR-003, FR-026..FR-028, D-237, contracts/api.md, research R3): /backoffice/custom-apis,
// the Custom API definitions and their test run, for admins only. DR has no such route (404). Flag off: the request
// passes on to the 404 handler. Never kept in the shared response cache.
import { ForbiddenError, InvalidCredentialsError } from '@backoffice/errors';
import { Controller, Delete, Get, HttpCode, Inject, Next, Patch, Post, Req, Res } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { isCustomApiEnabled, isSupportedVendor } from '../custom-api/enabled.js';
import getDatabase, { getDatabaseClient } from '../database/index.js';
import { respond } from '../middleware/respond.js';
import type { ServiceFactory } from '../providers.js';
import { BackofficeEndpointsService, TABLE, unsupported } from '../services/backoffice-endpoints.service.js';
import { MetaService } from '../services/meta.service.js';

@Controller('backoffice/custom-apis')
export class BackofficeCustomApisController {
	constructor(
		@Inject(BackofficeEndpointsService)
		private readonly endpointsService: ServiceFactory<BackofficeEndpointsService>,
		@Inject(MetaService) private readonly metaService: ServiceFactory<MetaService>,
	) {}

	/** null when the flag is off (the caller passes the request on); then 401, 403, 503 in that order. */
	private service(req: Request, res: Response): BackofficeEndpointsService | null {
		if (!isCustomApiEnabled()) return null;
		const accountability = req.accountability;
		if (!accountability || accountability.share || (!accountability.user && !accountability.admin)) {
			throw new InvalidCredentialsError();
		}

		if (!accountability.admin) throw new ForbiddenError();

		const client = getDatabaseClient(getDatabase());
		if (!isSupportedVendor(client)) throw unsupported(client);

		res.locals['cache'] = false;
		return this.endpointsService({ accountability: req.accountability, schema: req.schema });
	}

	@Post('test')
	@HttpCode(200)
	async test(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		const data = await service.test(req.body);
		// Rows of the admin's database: no proxy or browser keeps them (respond would send no-cache), as 037 does.
		res.setHeader('Cache-Control', 'no-store');
		res.setHeader('Vary', 'Origin, Cache-Control');
		res.status(200).json({ data });
	}

	@Post()
	@HttpCode(200)
	async create(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		const key = await service.createOne(req.body ?? {});
		res.locals['payload'] = { data: await service.readOne(key, req.sanitizedQuery) };
		return respond(req, res);
	}

	@Get()
	async readMany(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		const query = { ...req.sanitizedQuery, sort: req.sanitizedQuery.sort ?? ['path', 'method'] };
		const data = await service.readByQuery(query);
		const meta = await this.metaService({ accountability: req.accountability, schema: req.schema }).getMetaForQuery(
			TABLE,
			query,
		);

		res.locals['payload'] = { data, meta };
		return respond(req, res);
	}

	@Get(':pk')
	async readOne(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		res.locals['payload'] = { data: await service.readOne(req.params['pk'] as string, req.sanitizedQuery) };
		return respond(req, res);
	}

	@Patch(':pk')
	async updateOne(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		const key = await service.updateOne(req.params['pk'] as string, req.body ?? {});
		res.locals['payload'] = { data: await service.readOne(key, req.sanitizedQuery) };
		return respond(req, res);
	}

	@Delete(':pk')
	async deleteOne(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): Promise<void> {
		const service = this.service(req, res);
		if (!service) return next();

		await service.deleteOne(req.params['pk'] as string);
		return respond(req, res);
	}
}
