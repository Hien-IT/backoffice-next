// Ported from DR: api/src/services/users.ts
// Backoffice: no MailService (Principle X): where DR sends an invitation or a verification email, a `warn` log
// line names the recipient, without token or link (research R9 of spec 004, D-27, D-28).
import { performance } from 'perf_hooks';
import { useEnv } from '@backoffice/env';
import { ForbiddenError, InvalidInviteError, InvalidPayloadError, RecordNotUniqueError } from '@backoffice/errors';
import type {
	AbstractServiceOptions,
	Item,
	MutationOptions,
	PrimaryKey,
	RegisterUserInput,
	User,
} from '@backoffice/types';
import { UserIntegrityCheckFlag } from '@backoffice/types';
import { getSimpleHash, toArray, validatePayload } from '@backoffice/utils';
import { FailedValidationError } from '@backoffice/validation';
import Joi from 'joi';
import { isEmpty } from 'lodash-es';
import { assertPasswordRules, type CheckTarget } from '../auth/password-policy/check.js';
import { deleteHistory, readPasswords, recordPasswords } from '../auth/password-policy/history.js';
import { clearLockout, LOCK_FIELD } from '../auth/password-policy/lockout.js';
import { deleteTokensOfUsers } from '../auth/tokens/tokens.js';
import { clearSystemCache } from '../cache.js';
import { DEFAULT_AUTH_PROVIDER } from '../constants.js';
import getDatabase from '../database/index.js';
import { useLogger } from '../logger/index.js';
import { validateAccess } from '../permissions/modules/validate-access/validate-access.js';
import { validateRemainingAdminUsers } from '../permissions/modules/validate-remaining-admin/validate-remaining-admin-users.js';
import { createDefaultAccountability } from '../permissions/utils/create-default-accountability.js';
import { getSecret } from '../utils/get-secret.js';
import isUrlAllowed from '../utils/is-url-allowed.js';
import { verifyJWT } from '../utils/jwt.js';
import { stall } from '../utils/stall.js';
import { ItemsService } from './items.service.js';
import { SettingsService } from './settings.service.js';

export class UsersService extends ItemsService {
	constructor(options: AbstractServiceOptions) {
		super('directus_users', options);

		this.knex = options.knex || getDatabase();
		this.accountability = options.accountability || null;
		this.schema = options.schema;
	}

	/**
	 * User email has to be unique case-insensitive. This is an additional check to make sure that
	 * the email is unique regardless of casing
	 */
	private async checkUniqueEmails(emails: string[], excludeKey?: PrimaryKey): Promise<void> {
		emails = emails.map((email) => email.toLowerCase());

		const duplicates = emails.filter((value, index, array) => array.indexOf(value) !== index);

		if (duplicates.length) {
			throw new RecordNotUniqueError({
				collection: 'directus_users',
				field: 'email',
				value: '[' + String(duplicates) + ']',
			});
		}

		const query = this.knex
			.select('email')
			.from('directus_users')
			.whereRaw(`LOWER(??) IN (${emails.map(() => '?')})`, ['email', ...emails]);

		if (excludeKey) {
			query.whereNot('id', excludeKey);
		}

		const results = await query;

		if (results.length) {
			throw new RecordNotUniqueError({
				collection: 'directus_users',
				field: 'email',
				value: '[' + String(emails) + ']',
			});
		}
	}

	private async getUserByEmail(
		email: string,
	): Promise<
		{ id: string; role: string; status: string; password: string; email: string; provider: string } | undefined
	> {
		return this.knex
			.select('id', 'role', 'status', 'password', 'email', 'provider')
			.from('directus_users')
			.whereRaw(`LOWER(??) = ?`, ['email', email.toLowerCase()])
			.first();
	}

	// Backoffice (owner 2026-12-02, D-219.1): no DR `checkPasswordPolicy`: the settings regex `auth_password_policy` is
	// not checked; the password policies below replace it.

	/** Backoffice (spec 035, D-218.1, research R3): the password policies of the users a password is set for. */
	private async checkPasswordRules(targets: CheckTarget[], opts: MutationOptions): Promise<void> {
		await assertPasswordRules(targets, {
			knex: this.knex,
			schema: this.schema,
			caller: this.accountability?.user ?? null,
			bypassMinAge: opts.bypassPasswordMinAge,
		});
	}

	/**
	 * Clear users' sessions to log them out
	 */
	private async clearUserSessions(userKeys: PrimaryKey[], excludeSession?: string): Promise<void> {
		if (excludeSession) {
			await this.knex
				.from('directus_sessions')
				.whereIn('user', userKeys)
				.andWhereNot('token', '=', excludeSession)
				.delete();
		} else {
			await this.knex.from('directus_sessions').whereIn('user', userKeys).delete();
		}
	}

	/**
	 * Validate array of emails. Intended to be used with create/update users
	 */
	private validateEmail(input: string | string[]) {
		const emails = Array.isArray(input) ? input : [input];

		const schema = Joi.string().email().required();

		for (const email of emails) {
			const { error } = schema.validate(email);

			if (error) {
				throw new FailedValidationError({
					field: 'email',
					type: 'email',
					path: [],
				});
			}
		}
	}

	/**
	 * Create a new user
	 */
	override async createOne(data: Partial<Item>, opts: MutationOptions = {}): Promise<PrimaryKey> {
		try {
			if ('email' in data && data['email'] !== undefined) {
				this.validateEmail(data['email']);
				await this.checkUniqueEmails([data['email']]);
			}

			if ('password' in data) {
				// Backoffice (spec 035, D-218.1, D-219.1): the password policies of the user being created.
				await this.checkPasswordRules([createTarget(data)], opts);
			}
		} catch (err: any) {
			opts.preMutationError = err;
		}

		if (!('status' in data) || data['status'] === 'active') {
			// Creating a user only requires checking user limits if the user is active, no need to care about the role
			opts.userIntegrityCheckFlags =
				(opts.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None) | UserIntegrityCheckFlag.UserLimits;

			opts.onRequireUserIntegrityCheck?.(opts.userIntegrityCheckFlags);
		}

		const key = await super.createOne(data, opts);

		// Backoffice (spec 035, FR-025): the history of local users, written once the user is saved.
		if (data['password']) await recordPasswords([key], { knex: this.knex, schema: this.schema });

		return key;
	}

	/**
	 * Create multiple new users
	 */
	override async createMany(data: Partial<Item>[], opts: MutationOptions = {}): Promise<PrimaryKey[]> {
		const emails = data.map((payload) => payload['email']).filter((email) => email);
		const passwords = data.map((payload) => payload['password']).filter((password) => password);
		const someActive = data.some((payload) => !('status' in payload) || payload['status'] === 'active');

		try {
			if (emails.length) {
				this.validateEmail(emails);
				await this.checkUniqueEmails(emails);
			}

			if (passwords.length) {
				// Backoffice (spec 035, D-218.1, D-219.1): each payload with the role and policies it gives.
				await this.checkPasswordRules(data.filter((payload) => payload['password']).map(createTarget), opts);
			}
		} catch (err: any) {
			opts.preMutationError = err;
		}

		if (someActive) {
			// Creating users only requires checking user limits if the users are active, no need to care about the role
			opts.userIntegrityCheckFlags =
				(opts.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None) | UserIntegrityCheckFlag.UserLimits;

			opts.onRequireUserIntegrityCheck?.(opts.userIntegrityCheckFlags);
		}

		// Use generic ItemsService to avoid calling `UserService.createOne` to avoid additional work of validating emails,
		// as this requires one query per email if done in `createOne`
		const itemsService = new ItemsService(this.collection, {
			schema: this.schema,
			accountability: this.accountability,
			knex: this.knex,
		});

		const keys = await itemsService.createMany(data, opts);

		// Backoffice (spec 035, FR-025): keys come in payload order.
		const withPassword = keys.filter((_key, index) => data[index]?.['password']);
		if (withPassword.length) await recordPasswords(withPassword, { knex: this.knex, schema: this.schema });

		return keys;
	}

	/**
	 * Update many users by primary key
	 */
	override async updateMany(
		keys: PrimaryKey[],
		data: Partial<Item>,
		opts: MutationOptions = {},
	): Promise<PrimaryKey[]> {
		let newEmail = data['email'] !== undefined;

		try {
			if (data['email']) {
				if (keys.length > 1) {
					throw new RecordNotUniqueError({
						collection: 'directus_users',
						field: 'email',
						value: data['email'],
					});
				}

				this.validateEmail(data['email']);
				await this.checkUniqueEmails([data['email']], keys[0]);
			}

			if (newEmail && opts.sameEmailKeepsSessions) {
				const rows = await this.knex.select('email').from('directus_users').whereIn('id', keys);
				newEmail = rows.some(({ email }) => email !== data['email']);
			}

			if (data['password']) {
				// Backoffice (spec 035, D-218.1, D-219.1): the rules of each user being changed, with the role of this save.
				await this.checkPasswordRules(
					keys.map((key) => ({
						password: data['password'],
						user: String(key),
						role: payloadRole(data['role']),
						provider: typeof data['provider'] === 'string' ? data['provider'] : undefined,
					})),
					opts,
				);
			}

			if (data['tfa_secret'] !== undefined) {
				throw new InvalidPayloadError({ reason: `You can't change the "tfa_secret" value manually` });
			}

			// Backoffice (spec 038, D-222.4): the lock end only changes through a lock, the unlock route, a new password
			// or a successful login; DR writes it like any field.
			if (data[LOCK_FIELD] !== undefined) {
				throw new InvalidPayloadError({ reason: `You can't change the "${LOCK_FIELD}" value manually` });
			}

			if (data['provider'] !== undefined) {
				if (this.accountability && this.accountability.admin !== true) {
					throw new InvalidPayloadError({ reason: `You can't change the "provider" value manually` });
				}

				data['auth_data'] = null;
			}

			if (data['external_identifier'] !== undefined) {
				if (this.accountability && this.accountability.admin !== true) {
					throw new InvalidPayloadError({ reason: `You can't change the "external_identifier" value manually` });
				}

				data['auth_data'] = null;
			}
		} catch (err: any) {
			opts.preMutationError = err;
		}

		if ('role' in data) {
			opts.userIntegrityCheckFlags = UserIntegrityCheckFlag.All;
		}

		if ('status' in data) {
			if (data['status'] === 'active') {
				// User are being activated, no need to check if there are enough admins
				opts.userIntegrityCheckFlags =
					(opts.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None) | UserIntegrityCheckFlag.UserLimits;
			} else {
				opts.userIntegrityCheckFlags = UserIntegrityCheckFlag.All;
			}
		}

		if (opts.userIntegrityCheckFlags) {
			opts.onRequireUserIntegrityCheck?.(opts.userIntegrityCheckFlags);
		}

		// Backoffice (spec 035, FR-028, research R14): the hashes being replaced, recorded after the save.
		const previous = data['password'] ? await readPasswords(keys, this.knex) : undefined;

		const result = await super.updateMany(keys, data, opts);

		if (previous) await recordPasswords(keys, { knex: this.knex, schema: this.schema, previous });

		// Backoffice (spec 038, D-222, FR-022): a new password ends a lock and the run of failed logins. Written with
		// knex: whoever sets the password need not have the permission on the lock field.
		if (data['password'] && this.schema.collections['directus_users']?.fields[LOCK_FIELD]) {
			await clearLockout(keys, this.knex);
		}

		if (data['status'] !== undefined && data['status'] !== 'active') {
			await this.clearUserSessions(keys);
		} else if (data['password'] !== undefined || newEmail) {
			await this.clearUserSessions(keys, this.accountability?.session);
		}

		// Only clear the caches if the role has been updated
		if ('role' in data) {
			await this.clearCaches(opts);
		}

		return result;
	}

	/**
	 * Delete multiple users by primary key
	 */
	override async deleteMany(keys: PrimaryKey[], opts: MutationOptions = {}): Promise<PrimaryKey[]> {
		if (opts?.onRequireUserIntegrityCheck) {
			opts.onRequireUserIntegrityCheck(opts?.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None);
		} else {
			try {
				await validateRemainingAdminUsers({ excludeUsers: keys }, { knex: this.knex, schema: this.schema });
			} catch (err: any) {
				opts.preMutationError = err;
			}
		}

		// Backoffice: DR writes before the access check of super.deleteMany, so a refused delete left its mark (DR 12 PR 27800)
		if (this.accountability) {
			await validateAccess(
				{ accountability: this.accountability, action: 'delete', collection: 'directus_users', primaryKeys: keys },
				{ knex: this.knex, schema: this.schema },
			);
		}

		// Manual constraint, see https://github.com/directus/directus/pull/19912
		if (!opts.preMutationError) {
			await this.knex('directus_comments').update({ user_updated: null }).whereIn('user_updated', keys);
			await this.knex('directus_notifications').update({ sender: null }).whereIn('sender', keys);
			await this.knex('directus_versions').update({ user_updated: null }).whereIn('user_updated', keys);
		}

		await super.deleteMany(keys, opts);
		await this.clearUserSessions(keys);

		// Backoffice (spec 029, D-207.2): backoffice_passkeys has no foreign key to directus_users, so the passkeys of
		// the deleted users go here (REST, GraphQL, flows and extensions all delete users through this service).
		if (await this.knex.schema.hasTable('backoffice_passkeys')) {
			await this.knex('backoffice_passkeys').whereIn('user', keys).delete();
		}

		// Backoffice (spec 035, FR-027): same for the password history.
		await deleteHistory(keys, { knex: this.knex, schema: this.schema });

		// Backoffice (spec 037, FR-028): same for the named API tokens.
		await deleteTokensOfUsers(this.knex, keys);

		return keys;
	}

	// Backoffice: `_subject` was the subject of the mail (D-27).
	async inviteUser(
		email: string | string[],
		role: string,
		url: string | null,
		_subject?: string | null,
	): Promise<void> {
		// Backoffice (D-247.2): DR checks access per address, so a caller without it learns which addresses have a user
		if (this.accountability) {
			await validateAccess(
				{ accountability: this.accountability, action: 'create', collection: 'directus_users' },
				{ knex: this.knex, schema: this.schema },
			);
		}

		const opts: MutationOptions = {};

		try {
			if (url && isUrlAllowed(url, useEnv()['USER_INVITE_URL_ALLOW_LIST'] as string) === false) {
				throw new InvalidPayloadError({ reason: `URL "${url}" can't be used to invite users` });
			}
		} catch (err: any) {
			opts.preMutationError = err;
		}

		const emails = toArray(email);

		for (const email of emails) {
			// Check if user is known
			const user = await this.getUserByEmail(email);

			// Create user first to verify uniqueness if unknown
			if (isEmpty(user)) {
				await this.createOne({ email, role, status: 'invited' }, opts);

				// For known users update role if changed
			} else if (user!.status === 'invited' && user!.role !== role) {
				await this.updateOne(user!.id, { role }, opts);
			}

			// Send invite for new and already invited users
			if (isEmpty(user) || user!.status === 'invited') {
				// Backoffice: a log line in place of mailService.send (D-27).
				useLogger().warn(
					`[email] Invitation email to "${user?.email ?? email}" was not sent: Backoffice does not send email.`,
				);
			}
		}
	}

	async acceptInvite(token: string, password: string): Promise<void> {
		const { email, scope } = verifyJWT(token, getSecret()) as {
			email: string;
			scope: string;
		};

		if (scope !== 'invite') throw new ForbiddenError();

		const user = await this.getUserByEmail(email);

		if (user?.status !== 'invited') {
			throw new InvalidInviteError();
		}

		// Allow unauthenticated update
		const service = new UsersService({
			knex: this.knex,
			schema: this.schema,
		});

		await service.updateOne(user.id, { password, status: 'active' });
	}

	async registerUser(input: RegisterUserInput) {
		const env = useEnv();

		if (
			input.verification_url &&
			isUrlAllowed(input.verification_url, env['USER_REGISTER_URL_ALLOW_LIST'] as string) === false
		) {
			throw new InvalidPayloadError({
				reason: `URL "${input.verification_url}" can't be used to verify registered users`,
			});
		}

		const STALL_TIME = env['REGISTER_STALL_TIME'] as number;
		const timeStart = performance.now();
		const serviceOptions: AbstractServiceOptions = { accountability: this.accountability, schema: this.schema };
		const settingsService = new SettingsService(serviceOptions);

		const settings = await settingsService.readSingleton({
			fields: [
				'public_registration',
				'public_registration_verify_email',
				'public_registration_role',
				'public_registration_email_filter',
			],
		});

		if (settings?.['public_registration'] == false) {
			throw new ForbiddenError();
		}

		const publicRegistrationRole = settings?.['public_registration_role'] ?? null;
		const hasEmailVerification = settings?.['public_registration_verify_email'];
		const emailFilter = settings?.['public_registration_email_filter'];
		const first_name = input.first_name ?? null;
		const last_name = input.last_name ?? null;

		const partialUser: Partial<User> = {
			// Required fields
			email: input.email,
			password: input.password,
			role: publicRegistrationRole,
			status: hasEmailVerification ? 'unverified' : 'active',
			// Optional fields
			first_name,
			last_name,
		};

		if (emailFilter && validatePayload(emailFilter, { email: input.email }).length !== 0) {
			await stall(STALL_TIME, timeStart);
			throw new ForbiddenError();
		}

		const user = await this.getUserByEmail(input.email);

		if (isEmpty(user)) {
			await this.createOne(partialUser);
		}
		// We want to be able to re-send the verification email
		else if (user!.status !== ('unverified' satisfies User['status'])) {
			// To avoid giving attackers infos about registered emails we dont fail for violated unique constraints
			await stall(STALL_TIME, timeStart);
			return;
		}

		if (hasEmailVerification) {
			// Backoffice: a log line in place of the verification token, URL and mailService.send (D-28).
			useLogger().warn(`[email] Verification email to "${input.email}" was not sent: Backoffice does not send email.`);
		}

		await stall(STALL_TIME, timeStart);
	}

	async verifyRegistration(token: string): Promise<string> {
		const { email, scope } = verifyJWT(token, useEnv()['SECRET'] as string) as {
			email: string;
			scope: string;
		};

		if (scope !== 'pending-registration') throw new ForbiddenError();

		const user = await this.getUserByEmail(email);

		if (user?.status !== ('unverified' satisfies User['status'])) {
			throw new InvalidPayloadError({ reason: 'Invalid verification code' });
		}

		await this.updateOne(user.id, { status: 'active' });

		return user.id;
	}

	private async clearCaches(opts?: MutationOptions) {
		await clearSystemCache({ autoPurgeCache: opts?.autoPurgeCache });

		if (this.cache && opts?.autoPurgeCache !== false) {
			await this.cache.clear();
		}
	}

	async requestPasswordReset(email: string, url: string | null): Promise<void> {
		const STALL_TIME = 500;
		const timeStart = performance.now();

		if (url && isUrlAllowed(url, useEnv()['PASSWORD_RESET_URL_ALLOW_LIST'] as string) === false) {
			throw new InvalidPayloadError({ reason: `URL "${url}" can't be used to reset passwords` });
		}

		const user = await this.getUserByEmail(email);

		if (user?.status !== 'active') {
			await stall(STALL_TIME, timeStart);
			throw new ForbiddenError();
		}

		if (user.provider !== DEFAULT_AUTH_PROVIDER) {
			await stall(STALL_TIME, timeStart);
			throw new ForbiddenError();
		}

		// Backoffice: no email (FR-062 of spec 003, Principle X), so no token or link either: a log line in place of
		// MailService.send, without the token. Reset tokens are still accepted by resetPassword below.
		useLogger().warn(`[email] Password reset email to "${user.email}" was not sent: Backoffice does not send email.`);

		await stall(STALL_TIME, timeStart);
	}

	async resetPassword(token: string, password: string): Promise<void> {
		const { email, scope, hash } = verifyJWT(token, getSecret()) as {
			email: string;
			scope: string;
			hash: string;
		};

		if (scope !== 'password-reset' || !hash) throw new ForbiddenError();

		// Backoffice (spec 035, FR-058): the reset is never held by Min Age Days, even with the user's own session.
		// Backoffice (D-219.1): no DR settings regex check here; the update below checks the password policies.
		const opts: MutationOptions = { bypassPasswordMinAge: true };

		const user = await this.getUserByEmail(email);

		if (user?.status !== 'active' || hash !== getSimpleHash('' + user.password)) {
			throw new ForbiddenError();
		}

		// Allow unauthenticated update
		const service = new UsersService({
			knex: this.knex,
			schema: this.schema,
			accountability: {
				...(this.accountability ?? createDefaultAccountability()),
				admin: true, // We need to skip permissions checks for the update call below
			},
		});

		await service.updateOne(user.id, { password, status: 'active' }, opts);
	}
}

// Backoffice (spec 035, research R2): what a payload says about the user its password is for. A role or access policy
// created nested in the same payload has no id yet and does not count.
function payloadRole(value: unknown): string | null | undefined {
	if (typeof value === 'string' || value === null) return value;
	return undefined;
}

function payloadPolicies(value: unknown): string[] {
	const items: unknown[] = Array.isArray(value) ? value : ((value as { create?: unknown[] } | null)?.create ?? []);

	return items
		.map((item) => {
			const policy = (item as { policy?: unknown } | null)?.policy;
			if (typeof policy === 'string') return policy;
			const id = (policy as { id?: unknown } | null)?.id;
			return typeof id === 'string' ? id : null;
		})
		.filter((id): id is string => id !== null);
}

function createTarget(data: Partial<Item>): CheckTarget {
	return {
		password: data['password'],
		role: payloadRole(data['role']) ?? null,
		policies: payloadPolicies(data['policies']),
		provider: typeof data['provider'] === 'string' ? data['provider'] : undefined,
	};
}
