// Backoffice (spec 035, FR-016, D-218, contracts/api.md): GET /backoffice/users/:pk/password-rules, the effective
// password rules of a user for the checklist of the app. The user themself, an admin, or whoever may update that user
// row may read them; anybody else, and an unknown user, gets 403. No policy name or id in the answer. DR: 404.
import { ForbiddenError, InvalidCredentialsError, isBackofficeError } from '@backoffice/errors';
import { Controller, Get, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { fetchPasswordRules } from '../auth/password-policy/rules.js';
import getDatabase from '../database/index.js';
import { respond } from '../middleware/respond.js';
import { validateAccess } from '../permissions/modules/validate-access/validate-access.js';

@Controller('backoffice')
export class BackofficePasswordRulesController {
	@Get('users/:pk/password-rules')
	async rules(@Req() req: Request, @Res() res: Response): Promise<void> {
		const accountability = req.accountability;
		if (!accountability?.user && !accountability?.admin) throw new InvalidCredentialsError();

		const user = req.params['pk'] as string;
		const knex = getDatabase();

		const exists = await knex.select('id').from('directus_users').where({ id: user }).first();
		if (!exists) throw new ForbiddenError();

		if (!accountability.admin && accountability.user !== user) {
			try {
				await validateAccess(
					{ accountability, action: 'update', collection: 'directus_users', primaryKeys: [user] },
					{ knex, schema: req.schema },
				);
			} catch (error) {
				if (isBackofficeError(error)) throw new ForbiddenError();
				throw error;
			}
		}

		res.locals['cache'] = false;
		res.locals['payload'] = { data: { rules: await fetchPasswordRules({ user }, { knex, schema: req.schema }) } };
		return respond(req, res);
	}
}
