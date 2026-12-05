// Backoffice (spec 037, D-221, contracts/api.md): named API tokens under /backoffice/ (D-189.6); DR has no such route
// (404). A user manages their own; only admin_access manages another user's (no rename there, FR-019). A caller
// authenticated by a named token can list but not create, rename or delete (clarify 2026-12-05, research R4). No
// activity, no revision, no event; one log line per write, without the value (FR-029).
import { ForbiddenError, InvalidCredentialsError, InvalidPayloadError } from '@backoffice/errors';
import { Controller, Delete, Get, HttpCode, Patch, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import Joi from 'joi';
import {
	createToken,
	isNamedToken,
	listTokens,
	removeToken,
	renameToken,
	type TokenInput,
} from '../auth/tokens/tokens.js';
import getDatabase from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import { isValidUuid } from '../utils/is-valid-uuid.js';

const name = Joi.string().trim().min(1).max(255).required();
const createSchema = Joi.object({ name, expires: Joi.date().iso().greater('now').allow(null).required() });
// No other key: expires and the value cannot change after creation (FR-012).
const renameSchema = Joi.object({ name });

function validate<T>(schema: Joi.ObjectSchema, body: unknown): T {
	const { error, value } = schema.validate(body ?? {});
	if (error) throw new InvalidPayloadError({ reason: error.message });
	return value as T;
}

@Controller('backoffice')
export class BackofficeTokensController {
	/** Like /users/me/tfa/*: any token of a user (session, JSON, static or named). */
	private me(req: Request): string {
		const user = req.accountability?.user;
		if (!user) throw new InvalidCredentialsError();
		return user;
	}

	/** Admin only; `:pk` being the caller runs the `me` rules (FR-021); an unknown user is 403 like a foreign id. */
	private async target(req: Request): Promise<string> {
		const caller = this.me(req);
		if (!req.accountability?.admin) throw new ForbiddenError();

		const pk = req.params['pk'] as string;
		if (pk === caller) return caller;

		// A malformed id would be a 500 on a uuid column (Postgres).
		if (!isValidUuid(pk) || !(await getDatabase().select('id').from('directus_users').where({ id: pk }).first())) {
			throw new ForbiddenError();
		}

		return pk;
	}

	/** A named token cannot create, rename or delete tokens (a leaked token cannot breed more, FR-024). */
	private async noNamedToken(req: Request): Promise<void> {
		this.me(req);
		if (await isNamedToken(getDatabase(), req.token)) throw new ForbiddenError();
	}

	private log(req: Request, action: string, user: string, id: string): void {
		useLogger().info(`User ${req.accountability!.user} ${action} API token ${id} of user ${user}`);
	}

	private async list(req: Request, res: Response, user: string): Promise<void> {
		// The shared response cache is keyed by user: never keep an answer of these routes (FR-027).
		res.locals['cache'] = false;
		res.locals['payload'] = { data: await listTokens(getDatabase(), user) };
		return respond(req, res);
	}

	private async create(req: Request, res: Response, user: string): Promise<void> {
		res.locals['cache'] = false;
		const created = await createToken(getDatabase(), user, validate<TokenInput>(createSchema, req.body));
		this.log(req, 'created', user, created.id);
		// The value is in this answer only: no proxy or browser may keep it (respond would send no-cache, and an
		// `?export=` query would turn the value into a file).
		res.setHeader('Cache-Control', 'no-store');
		res.setHeader('Vary', 'Origin, Cache-Control');
		res.status(200).json({ data: created });
	}

	private async remove(req: Request, res: Response, user: string): Promise<void> {
		res.locals['cache'] = false;
		const id = req.params['id'] as string;
		await removeToken(getDatabase(), user, id);
		this.log(req, 'deleted', user, id);
		return respond(req, res);
	}

	// The `me` routes come before `:pk` so "me" is never read as a user id.
	@Get('users/me/tokens')
	async listMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.list(req, res, this.me(req));
	}

	@Post('users/me/tokens')
	@HttpCode(200)
	async createMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.noNamedToken(req);
		return this.create(req, res, this.me(req));
	}

	@Patch('users/me/tokens/:id')
	async renameMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.noNamedToken(req);
		const user = this.me(req);
		const id = req.params['id'] as string;
		res.locals['cache'] = false;
		const renamed = await renameToken(getDatabase(), user, id, validate<{ name: string }>(renameSchema, req.body).name);
		this.log(req, 'renamed', user, id);
		res.locals['payload'] = { data: renamed };
		return respond(req, res);
	}

	@Delete('users/me/tokens/:id')
	async removeMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.noNamedToken(req);
		return this.remove(req, res, this.me(req));
	}

	@Get('users/:pk/tokens')
	async listForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.list(req, res, await this.target(req));
	}

	@Post('users/:pk/tokens')
	@HttpCode(200)
	async createForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.noNamedToken(req);
		return this.create(req, res, await this.target(req));
	}

	@Delete('users/:pk/tokens/:id')
	async removeForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		await this.noNamedToken(req);
		return this.remove(req, res, await this.target(req));
	}
}
