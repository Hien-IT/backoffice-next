// Backoffice (spec 034, D-217, contracts/api.md): the "must change the password" flag of the caller and the change of its
// own password while the flag is on, under /backoffice/ (D-189.6); DR has no such route (404). Only the app blocks a
// user with the flag (owner 2026-12-01, like DR's enforce_tfa): no other route checks it.
import { ForbiddenError, InvalidCredentialsError, InvalidPayloadError } from '@backoffice/errors';
import { Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import argon2 from 'argon2';
import type { Request, Response } from 'express';
import Joi from 'joi';
import { DEFAULT_AUTH_PROVIDER } from '../constants.js';
import getDatabase from '../database/index.js';
import { respond } from '../middleware/respond.js';
import type { ServiceFactory } from '../providers.js';
import { UsersService } from '../services/users.service.js';

const changeSchema = Joi.object({ password: Joi.string().required() }).unknown();

interface CallerRow {
	provider: string | null;
	password: string | null;
	bo_password_change_required: boolean | number | string | null;
}

@Controller('backoffice')
export class BackofficeUsersPasswordController {
	constructor(@Inject(UsersService) private readonly usersService: ServiceFactory<UsersService>) {}

	/** The caller's row, read directly: the password column is concealed by the services. */
	private async caller(req: Request): Promise<{ user: string; row: CallerRow | undefined; required: boolean }> {
		const user = req.accountability?.user;
		if (!user) throw new InvalidCredentialsError();

		const row: CallerRow | undefined = await getDatabase()
			.select('provider', 'password', 'bo_password_change_required')
			.from('directus_users')
			.where({ id: user })
			.first();

		// MySQL, SQLite, MSSQL and Oracle give booleans as numbers through Knex; null means off (data-model).
		const flag = row?.bo_password_change_required;
		const on = flag === true || Number(flag) === 1;
		const required = on && row?.provider === DEFAULT_AUTH_PROVIDER;

		return { user, row, required };
	}

	@Get('users/me/password')
	async status(@Req() req: Request, @Res() res: Response): Promise<void> {
		const { required } = await this.caller(req);
		// The shared response cache is keyed by user, not by the value: never keep this answer.
		res.locals['cache'] = false;
		res.locals['payload'] = { data: { change_required: required } };
		return respond(req, res);
	}

	@Post('users/me/password')
	async change(@Req() req: Request, @Res() res: Response): Promise<void> {
		const { user, row, required } = await this.caller(req);

		const { error } = changeSchema.validate(req.body ?? {});
		if (error) throw new InvalidPayloadError({ reason: error.message });

		// Only while the user must change it: otherwise this would be a password change without the update permission.
		if (!required) throw new ForbiddenError();

		const password: string = req.body.password;

		if (row?.password && (await argon2.verify(row.password, password))) {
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
