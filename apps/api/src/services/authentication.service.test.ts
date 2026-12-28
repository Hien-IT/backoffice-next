// Ported from DR: api/src/services/authentication.test.ts
import { InvalidCredentialsError, InvalidOtpError, ServiceUnavailableError } from '@backoffice/errors';
import { SchemaBuilder } from '@backoffice/schema-builder';
import knex, { type Knex } from 'knex';
import { createTracker, MockClient, type Tracker } from 'knex-mock-client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, type MockedFunction, vi } from 'vitest';
import { getAuthProvider } from '../auth.js';
import emitter from '../emitter.js';
import { fetchRolesTree } from '../permissions/lib/fetch-roles-tree.js';
import { stall } from '../utils/stall.js';
import { ActivityService } from './activity.service.js';
import { AuthenticationService } from './authentication.service.js';
import { SettingsService } from './settings.service.js';
import { TFAService } from './tfa.service.js';

const mockRateLimiter = vi.hoisted(() => ({
	consume: vi.fn().mockResolvedValue(undefined),
	set: vi.fn().mockResolvedValue(undefined),
	points: 0,
}));

// Backoffice (spec 038): the lockout counter is tested in auth/password-policy/lockout.test.ts; isLocked stays real.
const lockout = vi.hoisted(() => ({ registerFailedLogin: vi.fn(), resetFailedLogins: vi.fn() }));

vi.mock('../auth/password-policy/lockout.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('../auth/password-policy/lockout.js')>()),
	...lockout,
}));

vi.mock('../database/index.js', () => ({
	default: vi.fn(),
	getDatabaseClient: vi.fn().mockReturnValue('postgres'),
}));

vi.mock('../auth.js', () => ({
	getAuthProvider: vi.fn(),
}));

vi.mock('../emitter.js', () => ({
	default: {
		emitFilter: vi.fn().mockImplementation((_event, payload) => Promise.resolve(payload)),
		emitAction: vi.fn(),
	},
}));

vi.mock('../utils/stall.js', () => ({
	stall: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../rate-limiter.js', () => ({
	createRateLimiter: vi.fn(() => mockRateLimiter),
	RateLimiterRes: class MockRateLimiterRes extends Error {
		remainingPoints: number;
		msBeforeNext: number;
		consumedPoints: number;
		isFirstInDuration: boolean;

		constructor() {
			super();
			this.remainingPoints = 0;
			this.msBeforeNext = 0;
			this.consumedPoints = 0;
			this.isFirstInDuration = false;
		}
	},
}));

vi.mock('../permissions/lib/fetch-roles-tree.js', () => ({
	fetchRolesTree: vi.fn().mockResolvedValue([]),
}));

vi.mock('../permissions/modules/fetch-global-access/fetch-global-access.js', () => ({
	fetchGlobalAccess: vi.fn().mockResolvedValue({ app: false, admin: false }),
}));

const globals = vi.hoisted(() => vi.fn().mockResolvedValue({ enforce_tfa: false }));
vi.mock('../permissions/modules/fetch-accountability-policy-globals/fetch-accountability-policy-globals.js', () => ({
	fetchAccountabilityPolicyGlobals: globals,
}));

vi.mock('../utils/get-secret.js', () => ({
	getSecret: vi.fn().mockReturnValue('test-secret'),
}));

vi.mock('../utils/get-milliseconds.js', () => ({
	getMilliseconds: vi.fn().mockReturnValue(900000),
}));

vi.mock('@backoffice/env', () => ({
	useEnv: vi.fn().mockReturnValue({
		EMAIL_TEMPLATES_PATH: './templates',
		LOGIN_STALL_TIME: 0,
		ACCESS_TOKEN_TTL: '15m',
		REFRESH_TOKEN_TTL: '7d',
		SESSION_COOKIE_TTL: '1d',
	}),
}));

vi.mock('jsonwebtoken', () => ({
	default: {
		sign: vi.fn().mockReturnValue('test-access-token'),
	},
}));

vi.mock('nanoid', () => ({
	nanoid: vi.fn().mockReturnValue('test-refresh-token'),
}));

const schema = new SchemaBuilder()
	.collection('directus_users', (c) => {
		c.field('id').uuid().primary();
	})
	.build();

const mockUser = {
	id: 'user-id-1',
	first_name: 'John',
	last_name: 'Doe',
	email: 'john@example.com',
	password: 'hashed-password',
	status: 'active',
	role: 'role-id-1',
	tfa_secret: null,
	provider: 'default',
	external_identifier: null,
	auth_data: null,
};

describe('Integration Tests', () => {
	let db: MockedFunction<Knex>;
	let tracker: Tracker;

	beforeAll(() => {
		db = vi.mocked(knex({ client: MockClient }));
		tracker = createTracker(db);
	});

	afterEach(() => {
		tracker.reset();
		vi.clearAllMocks();
	});

	describe('Services / Authentication', () => {
		let service: AuthenticationService;
		let mockProvider: { getUserID: ReturnType<typeof vi.fn>; login: ReturnType<typeof vi.fn> };

		beforeEach(() => {
			service = new AuthenticationService({ knex: db, schema });

			mockProvider = {
				getUserID: vi.fn().mockResolvedValue(mockUser.id),
				login: vi.fn().mockResolvedValue(undefined),
			};

			vi.mocked(getAuthProvider).mockReturnValue(mockProvider as any);

			vi.spyOn(SettingsService.prototype, 'readSingleton').mockResolvedValue({
				auth_login_attempts: null,
			} as any);

			vi.spyOn(ActivityService.prototype, 'createOne').mockResolvedValue(1 as any);
		});

		const setupHappyPathTracker = () => {
			tracker.on.select('directus_users').responseOnce([mockUser]);
			tracker.on.select('directus_users').responseOnce([]);
			tracker.on.insert('directus_sessions').response([1]);
			tracker.on.delete('directus_sessions').response(1);
			tracker.on.update('directus_users').response([1]);
		};

		describe('login', () => {
			it('should return access token, refresh token, expires, and user id on successful login', async () => {
				setupHappyPathTracker();

				const result = await service.login('default', { email: 'john@example.com', password: 'password' });

				expect(result).toEqual({
					accessToken: 'test-access-token',
					refreshToken: 'test-refresh-token',
					expires: 900000,
					id: mockUser.id,
				});
			});

			it('should call provider.getUserID with the payload', async () => {
				setupHappyPathTracker();

				const payload = { email: 'john@example.com', password: 'password' };
				await service.login('default', payload);

				expect(mockProvider.getUserID).toHaveBeenCalledWith(payload);
			});

			it('should call provider.login with the user', async () => {
				setupHappyPathTracker();

				await service.login('default', { email: 'john@example.com', password: 'password' });

				expect(mockProvider.login).toHaveBeenCalledWith(
					expect.objectContaining({ id: mockUser.id }),
					expect.any(Object),
				);
			});

			it('should rethrow when getUserID throws', async () => {
				const loginError = new Error('Invalid credentials');
				mockProvider.getUserID.mockRejectedValueOnce(loginError);

				await expect(service.login('default', { email: 'wrong@example.com' })).rejects.toThrow(loginError);
			});

			it('should emit auth.login success action on successful login', async () => {
				setupHappyPathTracker();

				await service.login('default', { email: 'john@example.com', password: 'password' });

				expect(vi.mocked(emitter.emitAction)).toHaveBeenCalledWith(
					'auth.login',
					expect.objectContaining({ status: 'success', provider: 'default', user: mockUser.id }),
					expect.any(Object),
				);
			});

			it('should emit auth.login fail action and rethrow when getUserID throws', async () => {
				const loginError = new Error('Invalid credentials');
				mockProvider.getUserID.mockRejectedValueOnce(loginError);

				await expect(service.login('default', { email: 'wrong@example.com' })).rejects.toThrow(loginError);

				expect(vi.mocked(emitter.emitAction)).toHaveBeenCalledWith(
					'auth.login',
					expect.objectContaining({ status: 'fail', provider: 'default' }),
					expect.any(Object),
				);
			});

			it('should emit auth.login fail action when user status is not active', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, status: 'inactive' }]);

				await expect(service.login('default', { email: 'john@example.com', password: 'password' })).rejects.toThrow();

				expect(vi.mocked(emitter.emitAction)).toHaveBeenCalledWith(
					'auth.login',
					expect.objectContaining({ status: 'fail' }),
					expect.any(Object),
				);
			});

			it('should emit auth.login fail action and rethrow when provider.login throws', async () => {
				tracker.on.select('directus_users').responseOnce([mockUser]);

				const providerError = new Error('Provider login failed');
				mockProvider.login.mockRejectedValueOnce(providerError);

				await expect(service.login('default', { email: 'john@example.com', password: 'password' })).rejects.toThrow(
					providerError,
				);

				expect(vi.mocked(emitter.emitAction)).toHaveBeenCalledWith(
					'auth.login',
					expect.objectContaining({ status: 'fail', provider: 'default' }),
					expect.any(Object),
				);
			});

			it('should throw InvalidCredentialsError when user status is not active', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, status: 'inactive' }]);

				await expect(
					service.login('default', { email: 'john@example.com', password: 'password' }),
				).rejects.toBeInstanceOf(InvalidCredentialsError);
			});

			it('should throw InvalidCredentialsError when user provider does not match', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, provider: 'ldap' }]);

				await expect(
					service.login('default', { email: 'john@example.com', password: 'password' }),
				).rejects.toBeInstanceOf(InvalidCredentialsError);
			});

			it('should throw ServiceUnavailableError when rate limiter is unreachable', async () => {
				tracker.on.select('directus_users').responseOnce([mockUser]);

				vi.spyOn(SettingsService.prototype, 'readSingleton').mockResolvedValue({
					auth_login_attempts: 5,
				} as any);

				mockRateLimiter.consume.mockRejectedValueOnce(new Error('Rate limiter unreachable'));

				await expect(
					service.login('default', { email: 'john@example.com', password: 'password' }),
				).rejects.toBeInstanceOf(ServiceUnavailableError);

				// Backoffice: no LOGIN_STALL_TIME wait before the 503, like DR (T029 of spec 003)
				expect(stall).not.toHaveBeenCalled();
			});

			it('should suspend user and reset rate limiter when login attempts are exhausted', async () => {
				tracker.on.select('directus_users').responseOnce([mockUser]);
				tracker.on.update('directus_users').responseOnce([1]);

				vi.spyOn(SettingsService.prototype, 'readSingleton').mockResolvedValue({
					auth_login_attempts: 5,
				} as any);

				const { RateLimiterRes: MockRateLimiterRes } = await import('../rate-limiter.js');
				const rateLimitError = new MockRateLimiterRes();
				mockRateLimiter.consume.mockRejectedValueOnce(rateLimitError);

				// Make provider.login throw to stop the flow after suspension
				mockProvider.login.mockRejectedValueOnce(new InvalidCredentialsError());

				await expect(service.login('default', { email: 'john@example.com', password: 'password' })).rejects.toThrow();

				expect(mockRateLimiter.set).toHaveBeenCalledWith(mockUser.id, 0, 0);

				const updateHistory = tracker.history.update;
				expect(updateHistory[0]?.sql).toMatch(/directus_users/);
			});

			it('should rethrow when provider.login throws', async () => {
				tracker.on.select('directus_users').responseOnce([mockUser]);

				const providerError = new Error('Provider login failed');
				mockProvider.login.mockRejectedValueOnce(providerError);

				await expect(service.login('default', { email: 'john@example.com', password: 'password' })).rejects.toThrow(
					providerError,
				);
			});

			it('should throw InvalidOtpError when TFA is configured but no OTP is provided', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, tfa_secret: 'some-secret' }]);

				await expect(
					service.login('default', { email: 'john@example.com', password: 'password' }),
				).rejects.toBeInstanceOf(InvalidOtpError);
			});

			it('should throw InvalidOtpError when TFA OTP is invalid', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, tfa_secret: 'some-secret' }]);

				vi.spyOn(TFAService.prototype, 'verifyOTP').mockResolvedValueOnce(false);

				await expect(
					service.login('default', { email: 'john@example.com', password: 'password' }, { otp: '000000' }),
				).rejects.toBeInstanceOf(InvalidOtpError);
			});

			it('should login successfully when TFA OTP is valid', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, tfa_secret: 'some-secret' }]);
				tracker.on.select('directus_users').responseOnce([]);
				tracker.on.insert('directus_sessions').response([1]);
				tracker.on.delete('directus_sessions').response(1);
				tracker.on.update('directus_users').response([1]);

				vi.spyOn(TFAService.prototype, 'verifyOTP').mockResolvedValueOnce(true);

				const result = await service.login(
					'default',
					{ email: 'john@example.com', password: 'password' },
					{ otp: '123456' },
				);

				expect(result).toMatchObject({
					accessToken: 'test-access-token',
					refreshToken: 'test-refresh-token',
					id: mockUser.id,
				});
			});

			it('should reset rate limiter to zero on successful login when attempts are configured', async () => {
				setupHappyPathTracker();

				vi.spyOn(SettingsService.prototype, 'readSingleton').mockResolvedValue({
					auth_login_attempts: 5,
				} as any);

				await service.login('default', { email: 'john@example.com', password: 'password' });

				expect(mockRateLimiter.set).toHaveBeenCalledWith(mockUser.id, 0, 0);
			});

			it('should use session TTL and include session token in payload when session option is true', async () => {
				setupHappyPathTracker();

				const result = await service.login(
					'default',
					{ email: 'john@example.com', password: 'password' },
					{ session: true },
				);

				expect(result).toMatchObject({
					accessToken: 'test-access-token',
					refreshToken: 'test-refresh-token',
					id: mockUser.id,
				});
			});

			// Backoffice (spec 029, D-207.5): a password session row stays the DR one (no bo_passkey column written).
			it('does not write bo_passkey for a password login', async () => {
				setupHappyPathTracker();

				await service.login('default', { email: 'john@example.com', password: 'password' }, { session: true });

				expect(tracker.history.insert[0]?.sql).not.toMatch(/bo_passkey/);
			});
		});

		// Backoffice (spec 029, research R2, R13): login split into consumeLoginAttempt and finishLogin, reused by the
		// passkey login with a verified user; a passkey skips the OTP and the enforce_tfa claim and marks its session.
		// Backoffice (spec 038, D-222, T011 + T026): the lock check, the failures counted and the reset.
		describe('lockout (spec 038)', () => {
			const lockSchema = new SchemaBuilder()
				.collection('directus_users', (c) => {
					c.field('id').uuid().primary();
					c.field('bo_locked_until').timestamp();
				})
				.build();

			const future = () => new Date(Date.now() + 60_000);
			const credentials = { email: 'john@example.com', password: 'password' };
			const context = { knex: expect.anything(), schema: expect.anything() };

			it('reads the lock end with the user when the column exists, and not on a database without it', async () => {
				setupHappyPathTracker();
				await service.login('default', credentials);
				expect(tracker.history.select[0]!.sql).not.toContain('bo_locked_until');

				tracker.reset();
				setupHappyPathTracker();
				await new AuthenticationService({ knex: db, schema: lockSchema }).login('default', credentials);
				expect(tracker.history.select[0]!.sql).toContain('bo_locked_until');
			});

			it('a locked local user: the wrong-password error after the same stall, nothing checked or counted', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, bo_locked_until: future() }]);

				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);

				expect(mockProvider.login).not.toHaveBeenCalled();
				expect(SettingsService.prototype.readSingleton).not.toHaveBeenCalled();
				expect(mockRateLimiter.consume).not.toHaveBeenCalled();
				expect(lockout.registerFailedLogin).not.toHaveBeenCalled();
				expect(tracker.history.select).toHaveLength(1);
				expect(tracker.history.update).toHaveLength(0);
				expect(vi.mocked(emitter.emitAction)).toHaveBeenCalledWith(
					'auth.login',
					expect.objectContaining({ status: 'fail', user: mockUser.id, error: expect.any(InvalidCredentialsError) }),
					expect.any(Object),
				);

				const lockedStall = vi.mocked(stall).mock.calls;
				expect(lockedStall).toEqual([[0, expect.any(Number)]]);

				// The wrong-password branch stalls with the same arguments.
				vi.mocked(stall).mockClear();
				tracker.on.select('directus_users').responseOnce([mockUser]);
				mockProvider.login.mockRejectedValueOnce(new InvalidCredentialsError());
				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);
				expect(vi.mocked(stall).mock.calls).toEqual([[0, expect.any(Number)]]);
			});

			it('a locked user with TFA and no OTP gets the wrong-password error, not the OTP one', async () => {
				tracker.on
					.select('directus_users')
					.responseOnce([{ ...mockUser, tfa_secret: 'some-secret', bo_locked_until: future().getTime() }]);

				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);
			});

			it('a lock in the past or a user of another provider is not refused', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, bo_locked_until: new Date(Date.now() - 1000) }]);
				tracker.on.select('directus_users').responseOnce([]);
				tracker.on.insert('directus_sessions').response([1]);
				tracker.on.delete('directus_sessions').response(1);
				tracker.on.update('directus_users').response([1]);
				await expect(service.login('default', credentials)).resolves.toMatchObject({ id: mockUser.id });

				// The old lock end is cleared with the last_access update, and the counter is reset.
				expect(tracker.history.update).toHaveLength(1);
				expect(tracker.history.update[0]!.sql).toContain('bo_locked_until');
				expect(tracker.history.update[0]!.bindings).toContain(null);
				expect(lockout.resetFailedLogins).toHaveBeenCalledWith(mockUser.id);

				tracker.reset();
				vi.mocked(lockout.resetFailedLogins).mockClear();
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, provider: 'ldap', bo_locked_until: future() }]);
				tracker.on.select('directus_users').responseOnce([]);
				tracker.on.insert('directus_sessions').response([1]);
				tracker.on.delete('directus_sessions').response(1);
				tracker.on.update('directus_users').response([1]);
				await expect(service.login('ldap', credentials)).resolves.toMatchObject({ id: mockUser.id });
				expect(lockout.resetFailedLogins).not.toHaveBeenCalled();
			});

			it('no lock and no rule: the queries of a successful login are the ones before 038', async () => {
				setupHappyPathTracker();
				await service.login('default', credentials);

				// The user row; the enforce_tfa lookup goes through the mocked policy globals (D-246).
				expect(tracker.history.select).toHaveLength(1);
				expect(tracker.history.insert).toHaveLength(1);
				expect(tracker.history.delete).toHaveLength(1);
				expect(tracker.history.update).toHaveLength(1);
				expect(tracker.history.update[0]!.sql).not.toContain('bo_locked_until');
				expect(lockout.resetFailedLogins).toHaveBeenCalledTimes(1);
				expect(lockout.registerFailedLogin).not.toHaveBeenCalled();
			});

			it('a wrong password counts once; another provider error does not', async () => {
				tracker.on.select('directus_users').responseOnce([mockUser]);
				mockProvider.login.mockRejectedValueOnce(new InvalidCredentialsError());
				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);

				expect(lockout.registerFailedLogin).toHaveBeenCalledTimes(1);
				expect(lockout.registerFailedLogin).toHaveBeenCalledWith(expect.objectContaining({ id: mockUser.id }), context);
				expect(lockout.resetFailedLogins).not.toHaveBeenCalled();

				vi.mocked(lockout.registerFailedLogin).mockClear();
				tracker.on.select('directus_users').responseOnce([mockUser]);
				mockProvider.login.mockRejectedValueOnce(new Error('provider down'));
				await expect(service.login('default', credentials)).rejects.toThrow('provider down');
				expect(lockout.registerFailedLogin).not.toHaveBeenCalled();
			});

			it('a wrong OTP counts once; a missing OTP neither counts nor resets', async () => {
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, tfa_secret: 'some-secret' }]);
				vi.spyOn(TFAService.prototype, 'verifyOTP').mockResolvedValueOnce(false);
				await expect(service.login('default', credentials, { otp: '000000' })).rejects.toBeInstanceOf(InvalidOtpError);
				expect(lockout.registerFailedLogin).toHaveBeenCalledTimes(1);

				vi.mocked(lockout.registerFailedLogin).mockClear();
				tracker.on.select('directus_users').responseOnce([{ ...mockUser, tfa_secret: 'some-secret' }]);
				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidOtpError);
				expect(lockout.registerFailedLogin).not.toHaveBeenCalled();
				expect(lockout.resetFailedLogins).not.toHaveBeenCalled();
			});

			it('an unknown email, a user that is not active and a user of another provider are never counted', async () => {
				mockProvider.getUserID.mockRejectedValueOnce(new InvalidCredentialsError());
				await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);

				for (const over of [{ status: 'suspended' }, { provider: 'ldap' }]) {
					tracker.on.select('directus_users').responseOnce([{ ...mockUser, ...over }]);
					await expect(service.login('default', credentials)).rejects.toBeInstanceOf(InvalidCredentialsError);
				}

				expect(lockout.registerFailedLogin).not.toHaveBeenCalled();
			});
		});

		describe('finishLogin (spec 029)', () => {
			const finishOptions = (over: Record<string, unknown> = {}) => ({
				providerName: 'default',
				allowedAttempts: null as number | null,
				timeStart: 0,
				emitStatus: vi.fn(),
				...over,
			});

			it('passkey: no OTP even with tfa_secret, no enforce_tfa lookup, session row marked bo_passkey', async () => {
				const verifyOTP = vi.spyOn(TFAService.prototype, 'verifyOTP');
				tracker.on.insert('directus_sessions').response([1]);
				tracker.on.delete('directus_sessions').response(1);
				tracker.on.update('directus_users').response([1]);
				const options = finishOptions({ passkey: true, session: true, allowedAttempts: 5 });

				const result = await service.finishLogin(
					{ ...mockUser, tfa_secret: 'some-secret' } as any,
					{ passkey: true, mode: 'session' },
					options,
				);

				expect(result).toMatchObject({ accessToken: 'test-access-token', id: mockUser.id });
				expect(verifyOTP).not.toHaveBeenCalled();
				expect(tracker.history.select).toHaveLength(0);
				expect(tracker.history.insert[0]?.sql).toMatch(/bo_passkey/);
				expect(tracker.history.insert[0]?.bindings).toContain(true);
				const jwt = (await import('jsonwebtoken')).default;
				expect(vi.mocked(jwt.sign).mock.calls[0]![0]).not.toHaveProperty('enforce_tfa');
				expect(vi.mocked(jwt.sign).mock.calls[0]![0]).toHaveProperty('session', 'test-refresh-token');
				expect(options.emitStatus).toHaveBeenCalledWith(
					'success',
					{ passkey: true, mode: 'session' },
					expect.anything(),
				);
				expect(mockRateLimiter.set).toHaveBeenCalledWith(mockUser.id, 0, 0);
			});

			// Backoffice (spec 003, D-246): the claim takes the policies /policies/me/globals takes, not only the role's.
			it('password: enforce_tfa of the policy globals goes in the token, not looked up once TFA is on', async () => {
				const jwt = (await import('jsonwebtoken')).default;
				const claims = () => vi.mocked(jwt.sign).mock.calls.at(-1)![0];
				tracker.on.insert('directus_sessions').response([1]);
				tracker.on.delete('directus_sessions').response(1);
				tracker.on.update('directus_users').response([1]);
				vi.mocked(fetchRolesTree).mockResolvedValueOnce(['parent', 'child']);
				globals.mockResolvedValueOnce({ enforce_tfa: true });

				await service.finishLogin({ ...mockUser, tfa_secret: null } as any, {}, finishOptions());
				expect(claims()).toHaveProperty('enforce_tfa', true);
				expect(globals).toHaveBeenCalledWith(
					expect.objectContaining({ user: mockUser.id, roles: ['parent', 'child'] }),
					expect.anything(),
				);

				await service.finishLogin({ ...mockUser, tfa_secret: null } as any, {}, finishOptions());
				expect(claims()).not.toHaveProperty('enforce_tfa');

				globals.mockClear();
				vi.spyOn(TFAService.prototype, 'verifyOTP').mockResolvedValue(true);
				await service.finishLogin({ ...mockUser, tfa_secret: 'x' } as any, {}, finishOptions({ otp: '123456' }));
				expect(claims()).not.toHaveProperty('enforce_tfa');
				expect(globals).not.toHaveBeenCalled();
			});

			it('password: tfa_secret without otp is still InvalidOtpError', async () => {
				await expect(
					service.finishLogin({ ...mockUser, tfa_secret: 'some-secret' } as any, {}, finishOptions()),
				).rejects.toBeInstanceOf(InvalidOtpError);
			});
		});

		describe('consumeLoginAttempt (spec 029)', () => {
			it('null attempts: nothing consumed, null returned', async () => {
				await expect(service.consumeLoginAttempt({ ...mockUser } as any)).resolves.toBeNull();
				expect(mockRateLimiter.consume).not.toHaveBeenCalled();
			});

			it('exhausted: suspends the user and answers the allowed attempts', async () => {
				tracker.on.update('directus_users').responseOnce([1]);
				vi.spyOn(SettingsService.prototype, 'readSingleton').mockResolvedValue({ auth_login_attempts: 3 } as any);
				const { RateLimiterRes: MockRateLimiterRes } = await import('../rate-limiter.js');
				mockRateLimiter.consume.mockRejectedValueOnce(new MockRateLimiterRes());
				const user = { ...mockUser } as any;

				await expect(service.consumeLoginAttempt(user)).resolves.toBe(3);
				expect(user.status).toBe('suspended');
				expect(tracker.history.update[0]?.sql).toMatch(/directus_users/);
			});
		});

		// Backoffice (D-257): MySQL would match a number or an object with the token column by a cast.
		describe('a refresh token that is no string', () => {
			it.each([0, { token: 1 }, ['a']])('%o: 401 without a query', async (token: any) => {
				await expect(service.refresh(token)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
				await expect(service.logout(token)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
				expect(tracker.history.all).toHaveLength(0);
			});
		});

		describe('refresh keeps the passkey mark (spec 029, D-207.5)', () => {
			const record = (bo_passkey: boolean | null) => ({
				session_expires: new Date(Date.now() + 60_000),
				session_next_token: null,
				session_bo_passkey: bo_passkey,
				user_id: mockUser.id,
				user_status: 'active',
				user_provider: 'default',
				user_role: mockUser.role,
				share_id: null,
			});

			beforeEach(() => {
				vi.mocked(getAuthProvider).mockReturnValue({ refresh: vi.fn() } as any);
			});

			it.each([
				[true, true],
				[null, undefined],
			])('a session row with bo_passkey %s gives the rotated row %s', async (stored, written) => {
				tracker.on.select('directus_sessions').responseOnce([record(stored)]);
				tracker.on.update('directus_sessions').responseOnce(1);
				tracker.on.insert('directus_sessions').responseOnce([1]);
				tracker.on.update('directus_users').response([1]);
				tracker.on.delete('directus_sessions').response(1);

				await service.refresh('old-token', { session: true });

				expect(tracker.history.select[0]?.sql).toMatch(/bo_passkey/);
				const insert = tracker.history.insert[0]!;

				if (written) {
					expect(insert.sql).toMatch(/bo_passkey/);
					expect(insert.bindings).toContain(true);
				} else {
					expect(insert.sql).not.toMatch(/bo_passkey/);
				}
			});
		});

		// Backoffice (spec 036, D-220): the sign-in time and the last use of a session row.
		describe('session dates (spec 036)', () => {
			// The columns of a knex-mock-client insert or update with the value bound to each.
			const written = (query: { sql: string; bindings: unknown[] }) => {
				const head = query.sql.split(' where ')[0]!;

				const columns = head.startsWith('insert')
					? [...head.slice(head.indexOf('('), head.indexOf(')')).matchAll(/"(\w+)"/g)]
					: [...head.matchAll(/"(\w+)" = \?/g)];

				return Object.fromEntries(columns.map((m, i) => [m[1], query.bindings[i]]));
			};

			const record = (over: Record<string, unknown> = {}) => ({
				session_expires: new Date(Date.now() + 60_000),
				session_next_token: null,
				session_bo_passkey: null,
				session_bo_date_created: new Date('2026-12-01T08:00:00.000Z'),
				user_id: mockUser.id,
				user_status: 'active',
				user_provider: 'default',
				user_role: mockUser.role,
				share_id: null,
				...over,
			});

			const refreshTracker = (row: Record<string, unknown>) => {
				tracker.on.select('directus_sessions').responseOnce([row]);
				tracker.on.update('directus_sessions').responseOnce(1);
				tracker.on.insert('directus_sessions').responseOnce([1]);
				tracker.on.update('directus_users').response([1]);
				tracker.on.delete('directus_sessions').response(1);
			};

			beforeEach(() => {
				vi.mocked(getAuthProvider).mockReturnValue({ ...mockProvider, refresh: vi.fn() } as any);
			});

			it('login writes the same Date as sign-in time and last use', async () => {
				setupHappyPathTracker();

				await service.login('default', { email: 'john@example.com', password: 'password' }, { session: true });

				const row = written(tracker.history.insert[0]!);
				expect(row['bo_date_created']).toBeInstanceOf(Date);
				expect(row['bo_last_used']).toBe(row['bo_date_created']);
			});

			it('refresh token (row updated in place): last use only', async () => {
				refreshTracker(record());

				await service.refresh('old-token');

				expect(tracker.history.select[0]?.sql).toMatch(/bo_date_created/);
				const row = written(tracker.history.update[0]!);
				expect(row).toHaveProperty('token', 'test-refresh-token');
				expect(row['bo_last_used']).toBeInstanceOf(Date);
				expect(row).not.toHaveProperty('bo_date_created');
			});

			it.each([
				['the sign-in time of the old row', new Date('2026-12-01T08:00:00.000Z')],
				['null when the old row has none (DR row)', null],
			])('cookie (new row): %s and a new last use', async (_, stored) => {
				refreshTracker(record({ session_bo_date_created: stored }));

				await service.refresh('old-token', { session: true });

				const row = written(tracker.history.insert[0]!);
				expect(row['bo_date_created']).toEqual(stored);
				expect(row['bo_last_used']).toBeInstanceOf(Date);
			});

			// Backoffice: MySQL answers an update with a count; DR read `.length` of it and inserted a second row.
			it.each([
				['another refresh was first: its token, no new row', { next_token: 'winner' }],
				['signed out meanwhile: 401', undefined],
			])('cookie, the update matches no row, %s', async (_, session) => {
				tracker.on.select('directus_sessions').responseOnce([record()]);
				tracker.on.select('next_token').response(session ? [session] : []);
				tracker.on.update('directus_sessions').response(0);
				tracker.on.update('directus_users').response([1]);
				tracker.on.delete('directus_sessions').response(1);

				const refresh = service.refresh('old-token', { session: true });

				if (session) await expect(refresh).resolves.toHaveProperty('refreshToken', 'winner');
				else await expect(refresh).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

				expect(tracker.history.insert).toHaveLength(0);
			});

			it('cookie already refreshed (next_token set): only the expiry of the next row', async () => {
				refreshTracker(record({ session_next_token: 'next-token' }));

				await service.refresh('old-token', { session: true });

				expect(tracker.history.insert).toHaveLength(0);
				expect(Object.keys(written(tracker.history.update[0]!))).toEqual(['expires']);
			});
		});
	});
});
