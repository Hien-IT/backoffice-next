// Backoffice (spec 032, D-214, contracts/api.md): environment sync under /backoffice/ (D-189.6). DR has no such route
// (404). Admin only; the URL and the token of the source (or its export file, D-214.2) only travel in POST bodies, never
// in a query string (FR-003).
import { ForbiddenError, InvalidCredentialsError, InvalidPayloadError } from '@backoffice/errors';
import { Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import bodyParser from 'body-parser';
import type { Request, Response } from 'express';
import Joi from 'joi';
import { respond } from '../middleware/respond.js';
import type { ServiceFactory } from '../providers.js';
import { BackofficeSyncService, parseCollections, parseGroups } from '../services/backoffice-sync.service.js';
import { SOURCE_MAX_BYTES } from '../sync/source.js';
import { GROUP_KEYS } from '../sync/types.js';

/**
 * D-214.2: media type of a diff/apply body that carries an export file. The global JSON parser (MAX_PAYLOAD_SIZE, run
 * before authentication) skips it; the body is parsed here after the admin check, up to the size a remote source may
 * answer.
 */
export const SYNC_FILE_TYPE = 'application/vnd.backoffice.sync+json';
const fileBody = bodyParser.json({ limit: SOURCE_MAX_BYTES, type: SYNC_FILE_TYPE });

const connection = {
	url: Joi.string().min(1).max(2048),
	token: Joi.string().min(1).max(4096),
	// The shape of the file is checked by parseFile (a 400 that names the file, not a Joi path).
	file: Joi.object().unknown(true),
	groups: Joi.array()
		.items(Joi.string().valid(...GROUP_KEYS))
		.unique(),
};

/** Either a source to call (`url` + `token`) or an export file, never both. */
const oneSource = (schema: Joi.ObjectSchema) => schema.xor('url', 'file').and('url', 'token').unknown(false);

export const diffBody = oneSource(Joi.object(connection));

export const applyBody = oneSource(
	Joi.object({
		...connection,
		hash: Joi.string().min(1).max(128).required(),
		selected: Joi.array().items(Joi.string().min(1).max(1024)).min(1).max(100_000).unique().required(),
	}),
);

@Controller('backoffice/sync')
export class BackofficeSyncController {
	constructor(
		@Inject(BackofficeSyncService)
		private readonly backofficeSyncService: ServiceFactory<BackofficeSyncService>,
	) {}

	private service(req: Request, res: Response): BackofficeSyncService {
		if (!req.accountability?.user) throw new InvalidCredentialsError();
		if (!req.accountability.admin) throw new ForbiddenError();
		// Never kept by the shared response cache: the answers carry config of another instance.
		res.locals['cache'] = false;
		return this.backofficeSyncService({ accountability: req.accountability, schema: req.schema });
	}

	private async body<T>(req: Request, res: Response, schema: Joi.ObjectSchema): Promise<T> {
		if (req.is(SYNC_FILE_TYPE)) {
			await new Promise<void>((resolve, reject) =>
				fileBody(req, res, (err?: Error) =>
					err ? reject(new InvalidPayloadError({ reason: err.message })) : resolve(),
				),
			);
		}

		const { error, value } = schema.validate(req.body ?? {});
		if (error) throw new InvalidPayloadError({ reason: error.message });
		return value as T;
	}

	/** Instance info; also the probe of the web page (DR answers 404). */
	@Get()
	async info(@Req() req: Request, @Res() res: Response): Promise<void> {
		res.locals['payload'] = { data: await this.service(req, res).info() };
		return respond(req, res);
	}

	@Get('state')
	async state(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		const groups = parseGroups(req.query['groups']);
		// D-214.3: the data model of some collections only (`schema_partial` in the answer).
		const collections = parseCollections(req.query['collections'], groups);
		res.locals['payload'] = { data: await service.state(groups, collections) };
		return respond(req, res);
	}

	@Post('diff')
	@HttpCode(200)
	async diff(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		res.locals['payload'] = { data: await service.diff(await this.body(req, res, diffBody)) };
		return respond(req, res);
	}

	@Post('apply')
	@HttpCode(200)
	async apply(@Req() req: Request, @Res() res: Response): Promise<void> {
		const service = this.service(req, res);
		res.locals['payload'] = { data: await service.apply(await this.body(req, res, applyBody)) };
		return respond(req, res);
	}
}
