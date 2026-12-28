// Ported from DR: api/src/utils/get-accountability-for-token.ts
import { InvalidCredentialsError } from '@backoffice/errors';
import type { Accountability } from '@backoffice/types';
import { findTokenUser } from '../auth/tokens/tokens.js';
import getDatabase from '../database/index.js';
import { fetchRolesTree } from '../permissions/lib/fetch-roles-tree.js';
import { fetchGlobalAccess } from '../permissions/modules/fetch-global-access/fetch-global-access.js';
import { createDefaultAccountability } from '../permissions/utils/create-default-accountability.js';
import { getSecret } from './get-secret.js';
import isDirectusJWT from './is-directus-jwt.js';
import { verifyAccessJWT } from './jwt.js';
import { verifySessionJWT } from './verify-session-jwt.js';

export async function getAccountabilityForToken(
	token?: string | null,
	accountability?: Accountability,
): Promise<Accountability> {
	if (!accountability) {
		accountability = createDefaultAccountability();
	}

	// Try finding the user with the provided token
	const database = getDatabase();

	if (token) {
		// Backoffice (D-257, spec 003): `?access_token[]=` and a JSON cookie are no strings, DR sends them to the database.
		if (typeof token !== 'string') throw new InvalidCredentialsError();

		if (isDirectusJWT(token)) {
			const payload = verifyAccessJWT(token, getSecret());

			if ('session' in payload) {
				await verifySessionJWT(payload);
				accountability.session = payload.session;
			}

			if (payload.share) accountability.share = payload.share;

			if (payload.id) accountability.user = payload.id;

			accountability.role = payload.role;
			accountability.roles = await fetchRolesTree(payload.role, { knex: database });

			const { admin, app } = await fetchGlobalAccess(accountability, { knex: database });

			accountability.admin = admin;
			accountability.app = app;
		} else {
			let user = await database
				.select('directus_users.id', 'directus_users.role')
				.from('directus_users')
				.where({
					'directus_users.token': token,
					status: 'active',
				})
				.first();

			// Backoffice (spec 037, D-221.1): a named token, looked up only after DR's static token missed.
			if (!user) user = await findTokenUser(database, token);

			if (!user) {
				throw new InvalidCredentialsError();
			}

			accountability.user = user.id;
			accountability.role = user.role;
			accountability.roles = await fetchRolesTree(user.role, { knex: database });

			const { admin, app } = await fetchGlobalAccess(accountability, { knex: database });

			accountability.admin = admin;
			accountability.app = app;
		}
	}

	return accountability;
}
