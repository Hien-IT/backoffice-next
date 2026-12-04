// Backoffice (spec 036, T030, T038, contracts/web.md): the requests of the Sessions card.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { requestEndpoint, sdk } from '../api/sdk.ts';
import { SessionGoneError, useSessions } from './use-sessions.ts';

vi.mock('../api/sdk.ts', () => ({
	sdk: { request: vi.fn() },
	requestEndpoint: vi.fn((path: string, options: Record<string, unknown>) => ({ path, ...options })),
}));

const session = (id: string, current = false) => ({
	id,
	ip: '10.0.0.1',
	user_agent: null,
	origin: null,
	expires: '2026-12-12T09:00:00.000Z',
	date_created: null,
	last_used: null,
	passkey: false,
	current,
});

const apiError = (status: number, code: string) => ({
	errors: [{ message: code, extensions: { code } }],
	response: { status },
});

const sent = () => vi.mocked(requestEndpoint).mock.calls.map(([path, options]) => `${options?.method} ${path}`);

beforeEach(() => {
	vi.mocked(sdk.request).mockReset();
});

afterEach(() => {
	vi.clearAllMocks();
});

test('own sessions: the me path; available after a 200; loading while the request runs', async () => {
	const own = useSessions('u1', true);
	expect(own.available.value).toBe(false);

	let resolve!: (value: unknown) => void;
	vi.mocked(sdk.request).mockReturnValueOnce(new Promise((r) => (resolve = r)));
	const pending = own.load();
	expect(own.loading.value).toBe(true);

	resolve([session('a', true), session('b')]);
	await pending;

	expect(own.loading.value).toBe(false);
	expect(own.available.value).toBe(true);
	expect(own.error.value).toBeNull();
	expect(own.sessions.value.map((s) => s.id)).toEqual(['a', 'b']);
	expect(sent()).toEqual(['GET /backoffice/users/me/sessions']);
});

test('another user: the :pk path', async () => {
	vi.mocked(sdk.request).mockResolvedValueOnce([]);
	await useSessions('u2', false).load();
	expect(sent()).toEqual(['GET /backoffice/users/u2/sessions']);
});

test('a 404 (the API is DR) leaves the card unavailable without an error', async () => {
	const own = useSessions('u1', true);
	vi.mocked(sdk.request).mockRejectedValueOnce(apiError(404, 'ROUTE_NOT_FOUND'));
	await own.load();

	expect(own.available.value).toBe(false);
	expect(own.error.value).toBeNull();
});

test('another error is kept and the card stays available', async () => {
	const own = useSessions('u1', true);
	vi.mocked(sdk.request).mockRejectedValueOnce(apiError(500, 'INTERNAL_SERVER_ERROR'));
	await own.load();

	expect(own.available.value).toBe(true);
	expect(own.error.value).toMatchObject({ response: { status: 500 } });
});

test('revoke and revokeOthers send DELETE, then load again', async () => {
	const own = useSessions('u1', true);
	vi.mocked(sdk.request)
		.mockResolvedValueOnce(undefined)
		.mockResolvedValueOnce([session('a', true)])
		.mockResolvedValueOnce(undefined)
		.mockResolvedValueOnce([session('a', true)]);

	await own.revoke('b');
	await own.revokeOthers();

	expect(sent()).toEqual([
		'DELETE /backoffice/users/me/sessions/b',
		'GET /backoffice/users/me/sessions',
		'DELETE /backoffice/users/me/sessions',
		'GET /backoffice/users/me/sessions',
	]);
	expect(own.sessions.value.map((s) => s.id)).toEqual(['a']);
});

test('another user: revoke and revoke all under /backoffice/users/:pk/sessions', async () => {
	const other = useSessions('u2', false);
	vi.mocked(sdk.request).mockResolvedValue([]);

	await other.revoke('x');
	await other.revokeOthers();

	expect(sent()).toEqual([
		'DELETE /backoffice/users/u2/sessions/x',
		'GET /backoffice/users/u2/sessions',
		'DELETE /backoffice/users/u2/sessions',
		'GET /backoffice/users/u2/sessions',
	]);
});

test('a 403 on revoke (the session is gone) loads again, then throws SessionGoneError', async () => {
	const own = useSessions('u1', true);
	vi.mocked(sdk.request)
		.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'))
		.mockResolvedValueOnce([session('a', true)]);

	await expect(own.revoke('b')).rejects.toBeInstanceOf(SessionGoneError);
	expect(sent()).toEqual(['DELETE /backoffice/users/me/sessions/b', 'GET /backoffice/users/me/sessions']);
});

test('another revoke error is thrown as is, without a reload', async () => {
	const own = useSessions('u1', true);
	const error = apiError(400, 'INVALID_PAYLOAD');
	vi.mocked(sdk.request).mockRejectedValueOnce(error);

	await expect(own.revoke('a')).rejects.toBe(error);
	expect(sent()).toEqual(['DELETE /backoffice/users/me/sessions/a']);
});
