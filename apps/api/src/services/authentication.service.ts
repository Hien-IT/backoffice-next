// Ported from DR: api/src/services/authentication.ts
import { performance } from 'perf_hooks';
import { Action } from '@backoffice/constants';
import { useEnv } from '@backoffice/env';
import {
	InvalidCredentialsError,
	InvalidOtpError,
	ServiceUnavailableError,
	UserSuspendedError,
} from '@backoffice/errors';
import type { AbstractServiceOptions, Accountability, LoginResult, SchemaOverview } from '@backoffice/types';
import jwt from 'jsonwebtoken';
import type { Knex } from 'knex';
import { clone, cloneDeep, omit } from 'lodash-es';
import type { StringValue } from 'ms';
import { getAuthProvider } from '../auth.js';
import { isLocked, LOCK_FIELD, registerFailedLogin, resetFailedLogins } from '../auth/password-policy/lockout.js';
import { DEFAULT_AUTH_PROVIDER } from '../constants.js';
import getDatabase from '../database/index.js';
import emitter from '../emitter.js';
import { fetchRolesTree } from '../permissions/lib/fetch-roles-tree.js';
import { fetchAccountabilityPolicyGlobals } from '../permissions/modules/fetch-accountability-policy-globals/fetch-accountability-policy-globals.js';
import { fetchGlobalAccess } from '../permissions/modules/fetch-global-access/fetch-global-access.js';
import { createRateLimiter, RateLimiterRes } from '../rate-limiter.js';
import type { RateLimiterAbstract } from 'rate-limiter-flexible';
import type { DirectusTokenPayload, Session, User } from '../types/index.js';
import { getMilliseconds } from '../utils/get-milliseconds.js';
import { getSecret } from '../utils/get-secret.js';
import { stall } from '../utils/stall.js';
import { ActivityService } from './activity.service.js';
import { PayloadService } from './payload.service.js';
import { RevisionsService } from './revisions.service.js';
import { SettingsService } from './settings.service.js';
import { TFAService } from './tfa.service.js';

// Backoffice: created on the first login, not at import, so the configuration is read after the startup checks
// (research R7 of spec 003).
let loginAttemptsLimiter: RateLimiterAbstract | undefined;

const useLoginAttemptsLimiter = () => (loginAttemptsLimiter ??= createRateLimiter('RATE_LIMITER', { duration: 0 }));

/** Backoffice (spec 038, D-222): the user row of a login, with the lock end when the column exists. */
export type LoginUser = User & { tfa_secret: string | null; bo_locked_until?: unknown };

/** Backoffice (spec 029): the auth.login action emitter of a login, shared by finishLogin. */
export type LoginStatusEmitter = (
	status: 'fail' | 'success',
	loginPayload: any,
	loginUser: User | undefined,
	error?: unknown,
) => void;

export class AuthenticationService {
	knex: Knex;
	accountability: Accountability | null;
	activityService: ActivityService;
	schema: SchemaOverview;

	constructor(options: AbstractServiceOptions) {
		this.knex = options.knex || getDatabase();
		this.accountability = options.accountability || null;
		this.activityService = new ActivityService({ knex: this.knex, schema: options.schema });
		this.schema = options.schema;
	}

	/**
	 * Retrieve the tokens for a given user email.
	 *
	 * Password is optional to allow usage of this function within the SSO flow and extensions. Make sure
	 * to handle password existence checks elsewhere
	 */
	async login(
		providerName: string = DEFAULT_AUTH_PROVIDER,
		payload: Record<string, any>,
		options?: Partial<{
			otp: string;
			session: boolean;
		}>,
	): Promise<LoginResult> {
		const env = useEnv();
		const STALL_TIME = env['LOGIN_STALL_TIME'] as number;
		const timeStart = performance.now();

		const provider = getAuthProvider(providerName);

		const emitStatus = (
			status: 'fail' | 'success',
			loginPayload: any,
			loginUser: User | undefined,
			error?: unknown,
		) => {
			emitter.emitAction(
				'auth.login',
				{
					payload: loginPayload,
					status,
					user: loginUser?.id,
					provider: providerName,
					error,
				},
				{
					database: this.knex,
					schema: this.schema,
					accountability: this.accountability,
				},
			);
		};

		let userId;

		try {
			userId = await provider.getUserID(cloneDeep(payload));
		} catch (err) {
			emitStatus('fail', payload, undefined, err);
			await stall(STALL_TIME, timeStart);
			throw err;
		}

		// Backoffice (spec 038, D-222): the lock end comes with the same select; a database without migration 20261205C
		// has no such column.
		const lockColumn = this.schema.collections['directus_users']?.fields[LOCK_FIELD] ? [LOCK_FIELD] : [];

		const user = await this.knex
			.select<
				LoginUser
			>('id', 'first_name', 'last_name', 'email', 'password', 'status', 'role', 'tfa_secret', 'provider', 'external_identifier', 'auth_data', ...lockColumn)
			.from('directus_users')
			.where('id', userId)
			.first();

		const updatedPayload = await emitter.emitFilter(
			'auth.login',
			payload,
			{
				status: 'pending',
				user: user?.id,
				provider: providerName,
			},
			{
				database: this.knex,
				schema: this.schema,
				accountability: this.accountability,
			},
		);

		if (user?.status !== 'active' || user?.provider !== providerName) {
			const loginError = new InvalidCredentialsError();
			emitStatus('fail', updatedPayload, user, loginError);
			await stall(STALL_TIME, timeStart);
			throw loginError;
		}

		// Backoffice (spec 038, D-222): a locked local user is refused like a wrong password, before the DR attempts
		// counter and the password check, so an attempt during a lock neither extends it nor counts towards
		// auth_login_attempts.
		if (providerName === DEFAULT_AUTH_PROVIDER && isLocked(user.bo_locked_until)) {
			const loginError = new InvalidCredentialsError();
			emitStatus('fail', updatedPayload, user, loginError);
			await stall(STALL_TIME, timeStart);
			throw loginError;
		}

		const allowedAttempts = await this.consumeLoginAttempt(user);

		try {
			await provider.login(clone(user), cloneDeep(updatedPayload));
		} catch (err) {
			// Backoffice (spec 038, D-222): a wrong password counts towards the lockout rule of the user, if any.
			if (err instanceof InvalidCredentialsError) {
				await registerFailedLogin(user, { knex: this.knex, schema: this.schema });
			}

			emitStatus('fail', updatedPayload, user, err);
			await stall(STALL_TIME, timeStart);
			throw err;
		}

		return this.finishLogin(user, updatedPayload, {
			providerName,
			otp: options?.otp,
			session: options?.session,
			allowedAttempts,
			timeStart,
			emitStatus,
		});
	}

	/**
	 * Backoffice (spec 029, D-207, research R2): the auth_login_attempts step of login, verbatim, shared with the passkey
	 * login. Suspends the user when the attempts run out; a 503 when the limiter is unreachable. Returns the allowed
	 * attempts (null = no limit) for finishLogin.
	 */
	async consumeLoginAttempt(user: User): Promise<number | null> {
		const settingsService = new SettingsService({
			knex: this.knex,
			schema: this.schema,
		});

		const { auth_login_attempts: allowedAttempts } = await settingsService.readSingleton({
			fields: ['auth_login_attempts'],
		});

		const loginAttemptsLimiter = useLoginAttemptsLimiter();

		if (allowedAttempts !== null) {
			loginAttemptsLimiter.points = allowedAttempts;

			try {
				await loginAttemptsLimiter.consume(user.id);
			} catch (error) {
				if (error instanceof RateLimiterRes && error.remainingPoints === 0) {
					await this.knex('directus_users').update({ status: 'suspended' }).where({ id: user.id });

					if (this.accountability) {
						const activity = await this.activityService.createOne({
							action: Action.UPDATE,
							user: user.id,
							ip: this.accountability.ip,
							user_agent: this.accountability.userAgent,
							origin: this.accountability.origin,
							collection: 'directus_users',
							item: user.id,
						});

						const revisionsService = new RevisionsService({ knex: this.knex, schema: this.schema });

						const payloadService = new PayloadService('directus_users', {
							accountability: this.accountability,
							knex: this.knex,
							schema: this.schema,
						});

						await revisionsService.createOne({
							activity: activity,
							collection: 'directus_users',
							item: user.id,
							// Backoffice (spec 038, D-222): the row as DR selects it, without the lock end read with it.
							data: await payloadService.prepareDelta(omit(user, LOCK_FIELD)),
							delta: { status: 'suspended' },
						});
					}

					user.status = 'suspended';

					// This means that new attempts after the user has been re-activated will be accepted
					await loginAttemptsLimiter.set(user.id, 0, 0);
				} else {
					throw new ServiceUnavailableError({
						service: 'authentication',
						reason: 'Rate limiter unreachable',
					});
				}
			}
		}

		return allowedAttempts;
	}

	/**
	 * Backoffice (spec 029, D-207, research R2): the end of login after the provider verified the user, verbatim:
	 * OTP, token, session row, activity, last_access, auth.login success, limiter reset, stall. The passkey login calls
	 * it with `passkey: true`: no OTP, no enforce_tfa claim (D-207.3), the session row marked bo_passkey (D-207.5).
	 */
	async finishLogin(
		user: LoginUser,
		updatedPayload: Record<string, any>,
		options: {
			providerName: string;
			otp?: string | undefined;
			session?: boolean | undefined;
			passkey?: boolean;
			allowedAttempts: number | null;
			timeStart: number;
			emitStatus: LoginStatusEmitter;
		},
	): Promise<LoginResult> {
		const { nanoid } = await import('nanoid');

		const env = useEnv();
		const STALL_TIME = env['LOGIN_STALL_TIME'] as number;

		if (!options.passkey && user.tfa_secret && !options.otp) {
			const loginError = new InvalidOtpError();
			options.emitStatus('fail', updatedPayload, user, loginError);
			await stall(STALL_TIME, options.timeStart);
			throw loginError;
		}

		if (!options.passkey && user.tfa_secret && options.otp) {
			const tfaService = new TFAService({ knex: this.knex, schema: this.schema });
			const otpValid = await tfaService.verifyOTP(user.id, options.otp);

			if (otpValid === false) {
				// Backoffice (spec 038, D-222): a wrong OTP counts like a wrong password; a missing one does not.
				await registerFailedLogin(user, { knex: this.knex, schema: this.schema });

				const loginError = new InvalidOtpError();
				options.emitStatus('fail', updatedPayload, user, loginError);
				await stall(STALL_TIME, options.timeStart);
				throw loginError;
			}
		}

		const roles = await fetchRolesTree(user.role, { knex: this.knex });

		const access = { roles, user: user.id, ip: this.accountability?.ip ?? null };
		const globalAccess = await fetchGlobalAccess(access, { knex: this.knex });

		const tokenPayload: DirectusTokenPayload = {
			id: user.id,
			role: user.role,
			app_access: globalAccess.app,
			admin_access: globalAccess.admin,
		};

		// Backoffice (spec 003, D-246): the policies of GET /policies/me/globals (attached to the user, parent roles, IP
		// filter), so the claim and the app agree; DR 11 reads only those of the user's own role.
		// Backoffice (spec 029, D-207.3): not for a passkey login (two factors already).
		if (!options.passkey && !user.tfa_secret) {
			const { enforce_tfa } = await fetchAccountabilityPolicyGlobals(
				{ ...access, ...globalAccess },
				{ knex: this.knex, schema: this.schema },
			);

			if (enforce_tfa) tokenPayload.enforce_tfa = true;
		}

		const refreshToken = nanoid(64);
		const refreshTokenExpiration = new Date(Date.now() + getMilliseconds(env['REFRESH_TOKEN_TTL'], 0));

		if (options.session) {
			tokenPayload.session = refreshToken;
		}

		const customClaims = await emitter.emitFilter(
			'auth.jwt',
			tokenPayload,
			{
				status: 'pending',
				user: user?.id,
				provider: options.providerName,
				type: 'login',
			},
			{
				database: this.knex,
				schema: this.schema,
				accountability: this.accountability,
			},
		);

		const TTL = env[options.session ? 'SESSION_COOKIE_TTL' : 'ACCESS_TOKEN_TTL'] as StringValue | number;

		const accessToken = jwt.sign(customClaims, getSecret(), {
			expiresIn: TTL,
			issuer: 'directus',
		});

		// Backoffice (spec 036, D-220): sign-in time and last use, shown on the Sessions card.
		const signedIn = new Date();

		await this.knex('directus_sessions').insert({
			token: refreshToken,
			user: user.id,
			expires: refreshTokenExpiration,
			ip: this.accountability?.ip,
			user_agent: this.accountability?.userAgent,
			origin: this.accountability?.origin,
			// Backoffice (spec 029, D-207.5): the passkey mark; a password session row stays the DR one.
			...(options.passkey ? { bo_passkey: true } : {}),
			bo_date_created: signedIn,
			bo_last_used: signedIn,
		});

		await this.knex('directus_sessions').delete().where('expires', '<', new Date());

		if (this.accountability) {
			await this.activityService.createOne({
				action: Action.LOGIN,
				user: user.id,
				ip: this.accountability.ip,
				user_agent: this.accountability.userAgent,
				origin: this.accountability.origin,
				collection: 'directus_users',
				item: user.id,
			});
		}

		// Backoffice (spec 038, D-222): an old lock end is cleared with the same update.
		const unlock = user.bo_locked_until === null || user.bo_locked_until === undefined ? {} : { [LOCK_FIELD]: null };

		await this.knex('directus_users')
			.update({ last_access: new Date(), ...unlock })
			.where({ id: user.id });

		options.emitStatus('success', updatedPayload, user);

		if (options.allowedAttempts !== null) {
			await useLoginAttemptsLimiter().set(user.id, 0, 0);
		}

		// Backoffice (spec 038, D-222): the run of failed logins of a local user ends here.
		if (user.provider === DEFAULT_AUTH_PROVIDER) await resetFailedLogins(user.id);

		await stall(STALL_TIME, options.timeStart);

		return {
			accessToken,
			refreshToken,
			expires: getMilliseconds(TTL),
			id: user.id,
		};
	}

	async refresh(refreshToken: string, options?: Partial<{ session: boolean }>): Promise<LoginResult> {
		const { nanoid } = await import('nanoid');
		const env = useEnv();
		const STALL_TIME = env['LOGIN_STALL_TIME'] as number;
		const timeStart = performance.now();

		// Backoffice (D-257, spec 003): MySQL compares a number or an object with the token column by a cast, so
		// `refresh_token: 1` matches the session of someone else whose token starts with 1.
		if (typeof refreshToken !== 'string' || !refreshToken) {
			throw new InvalidCredentialsError();
		}

		const record = await this.knex
			.select({
				session_expires: 's.expires',
				session_next_token: 's.next_token',
				// Backoffice (spec 029, D-207.5): the passkey mark, kept on the rotated session row.
				session_bo_passkey: 's.bo_passkey',
				// Backoffice (spec 036, D-220): the sign-in time, copied to the rotated session row.
				session_bo_date_created: 's.bo_date_created',
				user_id: 'u.id',
				user_first_name: 'u.first_name',
				user_last_name: 'u.last_name',
				user_email: 'u.email',
				user_password: 'u.password',
				user_status: 'u.status',
				user_provider: 'u.provider',
				user_external_identifier: 'u.external_identifier',
				user_auth_data: 'u.auth_data',
				user_role: 'u.role',
				share_id: 'd.id',
				share_start: 'd.date_start',
				share_end: 'd.date_end',
			})
			.from('directus_sessions AS s')
			.leftJoin('directus_users AS u', 's.user', 'u.id')
			.leftJoin('directus_shares AS d', 's.share', 'd.id')
			.where('s.token', refreshToken)
			.andWhere('s.expires', '>=', new Date())
			.andWhere((subQuery) => {
				subQuery.whereNull('d.date_end').orWhere('d.date_end', '>=', new Date());
			})
			.andWhere((subQuery) => {
				subQuery.whereNull('d.date_start').orWhere('d.date_start', '<=', new Date());
			})
			.first();

		if (!record || (!record.share_id && !record.user_id)) {
			throw new InvalidCredentialsError();
		}

		if (record.user_id && record.user_status !== 'active') {
			await this.knex('directus_sessions').where({ token: refreshToken }).del();

			if (record.user_status === 'suspended') {
				await stall(STALL_TIME, timeStart);
				throw new UserSuspendedError();
			} else {
				await stall(STALL_TIME, timeStart);
				throw new InvalidCredentialsError();
			}
		}

		const roles = await fetchRolesTree(record.user_role, { knex: this.knex });

		const globalAccess = await fetchGlobalAccess(
			{ user: record.user_id, roles, ip: this.accountability?.ip ?? null },
			{ knex: this.knex },
		);

		if (record.user_id) {
			const provider = getAuthProvider(record.user_provider);

			await provider.refresh({
				id: record.user_id,
				first_name: record.user_first_name,
				last_name: record.user_last_name,
				email: record.user_email,
				password: record.user_password,
				status: record.user_status,
				provider: record.user_provider,
				external_identifier: record.user_external_identifier,
				auth_data: record.user_auth_data,
				role: record.user_role,
				app_access: globalAccess.app,
				admin_access: globalAccess.admin,
			});
		}

		let newRefreshToken = record.session_next_token ?? nanoid(64);
		const sessionDuration = env[options?.session ? 'SESSION_COOKIE_TTL' : 'REFRESH_TOKEN_TTL'];
		const refreshTokenExpiration = new Date(Date.now() + getMilliseconds(sessionDuration, 0));

		const tokenPayload: DirectusTokenPayload = {
			id: record.user_id,
			role: record.user_role,
			app_access: globalAccess.app,
			admin_access: globalAccess.admin,
		};

		if (options?.session) {
			newRefreshToken = await this.updateStatefulSession(record, refreshToken, newRefreshToken, refreshTokenExpiration);
			tokenPayload.session = newRefreshToken;
		} else {
			// Original stateless token behavior
			await this.knex('directus_sessions')
				.update({
					token: newRefreshToken,
					expires: refreshTokenExpiration,
					// Backoffice (spec 036, D-220): last use of the session.
					bo_last_used: new Date(),
				})
				.where({ token: refreshToken });
		}

		if (record.share_id) {
			tokenPayload.share = record.share_id;
			tokenPayload.role = null;

			tokenPayload.app_access = false;
			tokenPayload.admin_access = false;

			delete tokenPayload.id;
		}

		const customClaims = await emitter.emitFilter(
			'auth.jwt',
			tokenPayload,
			{
				status: 'pending',
				user: record.user_id,
				provider: record.user_provider,
				type: 'refresh',
			},
			{
				database: this.knex,
				schema: this.schema,
				accountability: this.accountability,
			},
		);

		const TTL = env[options?.session ? 'SESSION_COOKIE_TTL' : 'ACCESS_TOKEN_TTL'] as StringValue | number;

		const accessToken = jwt.sign(customClaims, getSecret(), {
			expiresIn: TTL,
			issuer: 'directus',
		});

		if (record.user_id) {
			await this.knex('directus_users').update({ last_access: new Date() }).where({ id: record.user_id });
		}

		// Clear expired sessions for the current user
		await this.knex('directus_sessions')
			.delete()
			.where({
				user: record.user_id,
				share: record.share_id,
			})
			.andWhere('expires', '<', new Date());

		return {
			accessToken,
			refreshToken: newRefreshToken,
			expires: getMilliseconds(TTL),
			id: record.user_id,
		};
	}

	private async updateStatefulSession(
		sessionRecord: Record<string, any>,
		oldSessionToken: string,
		newSessionToken: string,
		sessionExpiration: Date,
	): Promise<string> {
		if (sessionRecord['session_next_token']) {
			// The current session token was already refreshed and has a reference
			// to the new session, update the new session timeout for the new refresh
			await this.knex('directus_sessions')
				.update({
					expires: sessionExpiration,
				})
				.where({ token: newSessionToken });

			return newSessionToken;
		}

		// Keep the old session active for a short period of time
		const GRACE_PERIOD = getMilliseconds(useEnv()['SESSION_REFRESH_GRACE_PERIOD'], 10_000);

		// Update the existing session record to have a short safety timeout
		// before expiring, and add the reference to the new session token
		// Backoffice: the count of updated rows, on every vendor; DR reads `.length` of the returned rows, which MySQL
		// does not give, so two refreshes at once made two sessions there.
		const updated = await this.knex('directus_sessions')
			.update({
				next_token: newSessionToken,
				expires: new Date(Date.now() + GRACE_PERIOD),
			})
			.where({ token: oldSessionToken, next_token: null });

		if (updated === 0) {
			// Don't create a new session record, we already have a "next_token" reference
			const session = await this.knex('directus_sessions')
				.select('next_token')
				.where({ token: oldSessionToken })
				.first();

			// Signed out between the read of the session and this update
			if (!session?.next_token) throw new InvalidCredentialsError();

			return session.next_token;
		}

		// Instead of updating the current session record with a new token,
		// create a new copy with the new token
		await this.knex('directus_sessions').insert({
			token: newSessionToken,
			user: sessionRecord['user_id'],
			share: sessionRecord['share_id'],
			expires: sessionExpiration,
			ip: this.accountability?.ip,
			user_agent: this.accountability?.userAgent,
			origin: this.accountability?.origin,
			// Backoffice (spec 029, D-207.5): keep the passkey mark of the session (DR rows have none).
			...(sessionRecord['session_bo_passkey'] ? { bo_passkey: true } : {}),
			// Backoffice (spec 036, D-220): keep the sign-in time (null on a DR row) and set the last use.
			bo_date_created: sessionRecord['session_bo_date_created'] ?? null,
			bo_last_used: new Date(),
		});

		return newSessionToken;
	}

	async logout(refreshToken: string): Promise<void> {
		// Backoffice (D-257, spec 003): see refresh.
		if (typeof refreshToken !== 'string') throw new InvalidCredentialsError();

		const record = await this.knex
			.select<
				User & Session
			>('u.id', 'u.first_name', 'u.last_name', 'u.email', 'u.password', 'u.status', 'u.role', 'u.provider', 'u.external_identifier', 'u.auth_data')
			.from('directus_sessions as s')
			.innerJoin('directus_users as u', 's.user', 'u.id')
			.where('s.token', refreshToken)
			.first();

		if (record) {
			const user = record;

			const provider = getAuthProvider(user.provider);
			await provider.logout(clone(user));

			if (this.accountability) {
				await this.activityService.createOne({
					action: Action.LOGOUT,
					user: user.id,
					ip: this.accountability.ip,
					user_agent: this.accountability.userAgent,
					origin: this.accountability.origin,
					collection: 'directus_users',
					item: user.id,
				});
			}

			await this.knex.delete().from('directus_sessions').where('token', refreshToken);
		}
	}

	async verifyPassword(userID: string, password: string): Promise<void> {
		const user = await this.knex
			.select<User>(
				'id',
				'first_name',
				'last_name',
				'email',
				'password',
				'status',
				'role',
				'provider',
				'external_identifier',
				'auth_data',
			)
			.from('directus_users')
			.where('id', userID)
			.first();

		if (!user) {
			throw new InvalidCredentialsError();
		}

		const provider = getAuthProvider(user.provider);
		await provider.verify(clone(user), password);
	}
}
