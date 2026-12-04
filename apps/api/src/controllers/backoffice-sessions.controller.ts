// Backoffice (spec 036, D-220, contracts/api.md): list and revoke sign-in sessions under /backoffice/ (D-189.6); DR has
// no such route (404). A user manages their own; only admin_access manages another user's (FR-018). Revoking only
// deletes rows: no activity, no event, no provider logout (clarify 2026-12-05).
import { ForbiddenError, InvalidCredentialsError } from '@backoffice/errors';
import { Controller, Delete, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { listSessions, revokeOtherSessions, revokeSession } from '../auth/sessions/sessions.js';
import getDatabase from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import { isValidUuid } from '../utils/is-valid-uuid.js';

interface Target {
	user: string;
	/** The session in use when the sessions are the caller's own, else null (no row is `current`). */
	session: string | null;
}

@Controller('backoffice')
export class BackofficeSessionsController {
	/** Like /users/me/tfa/*: any token of a user (session, JSON or static). */
	private me(req: Request): Target {
		const user = req.accountability?.user;
		if (!user) throw new InvalidCredentialsError();
		return { user, session: req.accountability?.session ?? null };
	}

	/** Admin only; `:pk` being the caller runs the `me` rules (FR-020); an unknown user is 403 like a foreign id. */
	private async target(req: Request): Promise<Target> {
		const caller = this.me(req);
		if (!req.accountability?.admin) throw new ForbiddenError();

		const pk = req.params['pk'] as string;
		if (pk === caller.user) return caller;

		// A malformed id would be a 500 on a uuid column (Postgres).
		if (!isValidUuid(pk) || !(await getDatabase().select('id').from('directus_users').where({ id: pk }).first())) {
			throw new ForbiddenError();
		}

		return { user: pk, session: null };
	}

	private async list(req: Request, res: Response, target: Target): Promise<void> {
		// The shared response cache is keyed by user, not by session: never keep this answer (FR-022).
		res.locals['cache'] = false;
		res.locals['payload'] = { data: await listSessions(getDatabase(), target.user, target.session) };
		return respond(req, res);
	}

	private log(req: Request, target: Target, removed: number): void {
		useLogger().info(`User ${req.accountability!.user} revoked ${removed} session row(s) of user ${target.user}`);
	}

	private async revokeOne(req: Request, res: Response, target: Target): Promise<void> {
		this.log(req, target, await revokeSession(getDatabase(), target.user, req.params['id'] as string, target.session));
		return respond(req, res);
	}

	private async revokeOthers(req: Request, res: Response, target: Target): Promise<void> {
		this.log(req, target, await revokeOtherSessions(getDatabase(), target.user, target.session));
		return respond(req, res);
	}

	// The `me` routes come before `:pk` so "me" is never read as a user id.
	@Get('users/me/sessions')
	async listMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.list(req, res, this.me(req));
	}

	@Delete('users/me/sessions/:id')
	async revokeMine(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.revokeOne(req, res, this.me(req));
	}

	@Delete('users/me/sessions')
	async revokeMyOthers(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.revokeOthers(req, res, this.me(req));
	}

	@Get('users/:pk/sessions')
	async listForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.list(req, res, await this.target(req));
	}

	@Delete('users/:pk/sessions/:id')
	async revokeForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.revokeOne(req, res, await this.target(req));
	}

	@Delete('users/:pk/sessions')
	async revokeAllForAdmin(@Req() req: Request, @Res() res: Response): Promise<void> {
		return this.revokeOthers(req, res, await this.target(req));
	}
}
