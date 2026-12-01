// Backoffice (spec 034, D-217; spec 035, D-218, contracts/api.md): whether the caller must change the password (the
// 034 flag, or a password older than the Expiry Days of its password policies) and the change of its own password while
// it must, under /backoffice/ (D-189.6); DR has no such route (404). Only the app blocks such a user (owner 2026-12-01,
// 2026-12-02, like DR's enforce_tfa): no other route checks it.
import { ForbiddenError, InvalidCredentialsError, InvalidPayloadError } from '@backoffice/errors';
import { Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import argon2 from 'argon2';
import type { Request, Response } from 'express';
import Joi from 'joi';
import { recordPasswords } from '../auth/password-policy/history.js';
import { passwordStatus } from '../auth/password-policy/status.js';
import getDatabase from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import type { ServiceFactory } from '../providers.js';
import { UsersService } from '../services/users.service.js';

const changeSchema = Joi.object({ password: Joi.string().required() }).unknown();

@Controller('backoffice')
export class BackofficeUsersPasswordController {
	constructor(@Inject(UsersService) private readonly usersService: ServiceFactory<UsersService>) {}

	/**
	 * The caller's state. First the current hash is recorded when it is not the newest history row yet (set in the DR
	 * app or by the CLI, or never recorded: FR-037); a failed write is logged and the answer still given.
	 */
	private async caller(req: Request): Promise<{ user: string; required: boolean; expired: boolean }> {
		const user = req.accountability?.user;
		if (!user) throw new InvalidCredentialsError();

		const context = { knex: getDatabase(), schema: req.schema };

		try {
			await recordPasswords([user], context);
		} catch (error: any) {
			useLogger().warn(`Could not record the password of user ${user} in the password history: ${error?.message}`);
		}

		const { required, expired } = await passwordStatus(user, context);
		return { user, required, expired };
	}

	@Get('users/me/password')
	async status(@Req() req: Request, @Res() res: Response): Promise<void> {
		const { required, expired } = await this.caller(req);
		// The shared response cache is keyed by user, not by the value: never keep this answer.
		res.locals['cache'] = false;
		res.locals['payload'] = { data: { change_required: required, expired } };
		return respond(req, res);
	}

	@Post('users/me/password')
	async change(@Req() req: Request, @Res() res: Response): Promise<void> {
		const { user, required } = await this.caller(req);

		const { error } = changeSchema.validate(req.body ?? {});
		if (error) throw new InvalidPayloadError({ reason: error.message });

		// Only while the user must change it (034 flag or expired password): otherwise this would be a password change
		// without the update permission.
		if (!required) throw new ForbiddenError();

		const password: string = req.body.password;

		const current = (await getDatabase().select('password').from('directus_users').where({ id: user }).first())
			?.password;

		if (current && (await argon2.verify(current, password))) {
			throw new InvalidPayloadError({ reason: 'The new password must be different from the current one' });
		}

		// The caller's accountability, as admin to skip the update permission: the password policy, the hash, the activity
		// and revision by this user, users.update, and "end the other sessions, keep this one" all stay those of
		// PATCH /users/me. Not accountability null: that ends the session in use too (users.service clearUserSessions).
		await this.usersService({ accountability: { ...req.accountability!, admin: true }, schema: req.schema }).updateOne(
			user,
			{ password, bo_password_change_required: false },
		);

		return respond(req, res);
	}
}
