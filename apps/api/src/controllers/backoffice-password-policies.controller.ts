// Backoffice (spec 035, FR-001..FR-006, D-218, contracts/api.md): /backoffice/password-policies, the named password
// policies, for admins only (FR-005). DR has no such route (404). Never kept in the shared response cache.
import { ForbiddenError, InvalidCredentialsError } from '@backoffice/errors';
import { Controller, Delete, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { respond } from '../middleware/respond.js';
import type { ServiceFactory } from '../providers.js';
import { BackofficePasswordPoliciesService, TABLE } from '../services/backoffice-password-policies.service.js';
import { MetaService } from '../services/meta.service.js';

@Controller('backoffice/password-policies')
export class BackofficePasswordPoliciesController {
	constructor(
		@Inject(BackofficePasswordPoliciesService)
		private readonly passwordPoliciesService: ServiceFactory<BackofficePasswordPoliciesService>,
		@Inject(MetaService) private readonly metaService: ServiceFactory<MetaService>,
	) {}

	private service(req: Request, res: Response) {
		if (!req.accountability?.user && !req.accountability?.admin) throw new InvalidCredentialsError();
		if (!req.accountability.admin) throw new ForbiddenError();

		res.locals['cache'] = false;
		return this.passwordPoliciesService({ accountability: req.accountability, schema: req.schema });
	}

	@Post()
	@HttpCode(200)
	async create(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		const key = await service.createOne(req.body ?? {});
		res.locals['payload'] = { data: await service.readOne(key, req.sanitizedQuery) };
		return respond(req, res);
	}

	@Get()
	async readMany(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		const query = { ...req.sanitizedQuery, sort: req.sanitizedQuery.sort ?? ['name'] };
		const data = await service.readByQuery(query);
		const meta = await this.metaService({ accountability: req.accountability, schema: req.schema }).getMetaForQuery(
			TABLE,
			query,
		);

		res.locals['payload'] = { data, meta };
		return respond(req, res);
	}

	@Get(':pk')
	async readOne(@Req() req: Request, @Res() res: Response): Promise<void> {
		res.locals['payload'] = {
			data: await this.service(req, res).readOne(req.params['pk'] as string, req.sanitizedQuery),
		};
		return respond(req, res);
	}

	@Patch(':pk')
	async updateOne(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		const key = await service.updateOne(req.params['pk'] as string, req.body ?? {});
		res.locals['payload'] = { data: await service.readOne(key, req.sanitizedQuery) };
		return respond(req, res);
	}

	@Delete(':pk')
	async deleteOne(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.service(req, res).deleteOne(req.params['pk'] as string);
		return respond(req, res);
	}
}
