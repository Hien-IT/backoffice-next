// Backoffice (spec 035, FR-016, D-218, contracts/api.md): GET /backoffice/users/:pk/password-rules, the effective
// password rules of a user for the checklist of the app. The user themself, an admin, or whoever may update that user
// row may read them; anybody else, and an unknown user, gets 403. No policy name or id in the answer. DR: 404.
// Spec 038 (D-222.2, FR-020, FR-021): POST /backoffice/users/:pk/unlock, admin only, ends the temporary lock of a user.
import { ForbiddenError, InvalidCredentialsError, isBackofficeError } from '@backoffice/errors';
import { Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { clearLockout, LOCK_FIELD } from '../auth/password-policy/lockout.js';
import { fetchPasswordRules } from '../auth/password-policy/rules.js';
import { getCache } from '../cache.js';
import getDatabase from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { respond } from '../middleware/respond.js';
import { validateAccess } from '../permissions/modules/validate-access/validate-access.js';
import { isValidUuid } from '../utils/is-valid-uuid.js';
import { shouldClearCache } from '../utils/should-clear-cache.js';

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

	/**
	 * Spec 038 (D-222.2): the lock end and the failure counter of the user are cleared; status, sessions, tokens and
	 * the DR auth_login_attempts counter stay (FR-021). 204 also when the user is not locked; no activity, no revision.
	 */
	@Post('users/:pk/unlock')
	async unlock(@Req() req: Request, @Res() res: Response): Promise<void> {
		const accountability = req.accountability;
		if (!accountability?.user) throw new InvalidCredentialsError();
		if (!accountability.admin) throw new ForbiddenError();

		const pk = req.params['pk'] as string;
		const knex = getDatabase();

		// A malformed id would be a 500 on a uuid column (Postgres); an unknown user is 403 like a foreign id.
		if (!isValidUuid(pk) || !(await knex.select('id').from('directus_users').where({ id: pk }).first())) {
			throw new ForbiddenError();
		}

		if (req.schema.collections['directus_users']?.fields[LOCK_FIELD]) await clearLockout([pk], knex);

		// Like a write to directus_users: GET /users/:id must not answer the old lock end from the data cache.
		const { cache } = getCache();
		if (shouldClearCache(cache, undefined, 'directus_users')) await cache.clear();

		useLogger().info(`User ${accountability.user} unlocked user ${pk}`);

		res.locals['cache'] = false;
		return respond(req, res);
	}
}
