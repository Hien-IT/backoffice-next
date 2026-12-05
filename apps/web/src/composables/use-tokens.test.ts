// Backoffice (spec 037, T040, T047, contracts/web.md): the requests of the API Tokens card.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { requestEndpoint, sdk } from '../api/sdk.ts';
import { _resetTokensSupport, TokenGoneError, useTokens, useTokensSupport } from './use-tokens.ts';

vi.mock('../api/sdk.ts', () => ({
	sdk: { request: vi.fn() },
	requestEndpoint: vi.fn((path: string, options: Record<string, unknown>) => ({ path, ...options })),
	getApiUrl: vi.fn(() => 'http://api.test'),
}));

const apiToken = (id: string) => ({
	id,
	name: `token ${id}`,
	hint: 'x7Qe',
	expires: null,
	date_created: '2026-12-05T08:00:00.000Z',
	last_used: null,
});

const apiError = (status: number, code: string) => ({
	errors: [{ message: code, extensions: { code } }],
	response: { status },
});

const sent = () => vi.mocked(requestEndpoint).mock.calls.map(([path, options]) => `${options?.method} ${path}`);
const bodies = () => vi.mocked(requestEndpoint).mock.calls.map(([, options]) => options?.body);

beforeEach(() => {
	vi.mocked(sdk.request).mockReset();
});

afterEach(() => {
	vi.clearAllMocks();
});

test('own tokens: the me path; available after a 200; loading while the request runs', async () => {
	const own = useTokens('u1', true);
	expect(own.available.value).toBe(false);

	let resolve!: (value: unknown) => void;
	vi.mocked(sdk.request).mockReturnValueOnce(new Promise((r) => (resolve = r)));
	const pending = own.load();
	expect(own.loading.value).toBe(true);

	resolve([apiToken('a'), apiToken('b')]);
	await pending;

	expect(own.loading.value).toBe(false);
	expect(own.available.value).toBe(true);
	expect(own.error.value).toBeNull();
	expect(own.tokens.value.map((t) => t.id)).toEqual(['a', 'b']);
	expect(sent()).toEqual(['GET /backoffice/users/me/tokens']);
});

test('another user: the :pk path', async () => {
	vi.mocked(sdk.request).mockResolvedValueOnce([]);
	await useTokens('u2', false).load();
	expect(sent()).toEqual(['GET /backoffice/users/u2/tokens']);
});

test('a 404 (the API is DR) leaves the card unavailable without an error', async () => {
	const own = useTokens('u1', true);
	vi.mocked(sdk.request).mockRejectedValueOnce(apiError(404, 'ROUTE_NOT_FOUND'));
	await own.load();

	expect(own.available.value).toBe(false);
	expect(own.error.value).toBeNull();
});

test('another error is kept and the card stays available', async () => {
	const own = useTokens('u1', true);
	vi.mocked(sdk.request).mockRejectedValueOnce(apiError(500, 'INTERNAL_SERVER_ERROR'));
	await own.load();

	expect(own.available.value).toBe(true);
	expect(own.error.value).toMatchObject({ response: { status: 500 } });
});

test('create sends the name and expiry, loads again and returns the value without keeping it', async () => {
	const own = useTokens('u1', true);
	const value = ['bo', 'created-value'].join('_');
	vi.mocked(sdk.request)
		.mockResolvedValueOnce({ ...apiToken('n'), token: value })
		.mockResolvedValueOnce([apiToken('n')]);

	const created = await own.create('Nightly', '2027-03-05T00:00:00.000Z');

	expect(created.token).toBe(value);
	expect(sent()).toEqual(['POST /backoffice/users/me/tokens', 'GET /backoffice/users/me/tokens']);
	expect(bodies()[0]).toEqual({ name: 'Nightly', expires: '2027-03-05T00:00:00.000Z' });
	expect(JSON.stringify(own.tokens.value)).not.toContain(value);
});

test('another user: create without expiry under /backoffice/users/:pk/tokens', async () => {
	const other = useTokens('u2', false);
	vi.mocked(sdk.request)
		.mockResolvedValueOnce({ ...apiToken('n'), token: 'v' })
		.mockResolvedValueOnce([]);

	await other.create('Service', null);

	expect(sent()).toEqual(['POST /backoffice/users/u2/tokens', 'GET /backoffice/users/u2/tokens']);
	expect(bodies()[0]).toEqual({ name: 'Service', expires: null });
});

test('rename sends PATCH with the name and remove sends DELETE, each then loads again', async () => {
	const own = useTokens('u1', true);
	vi.mocked(sdk.request).mockResolvedValue([]);

	await own.rename('a', 'New name');
	await own.remove('a');

	expect(sent()).toEqual([
		'PATCH /backoffice/users/me/tokens/a',
		'GET /backoffice/users/me/tokens',
		'DELETE /backoffice/users/me/tokens/a',
		'GET /backoffice/users/me/tokens',
	]);
	expect(bodies()[0]).toEqual({ name: 'New name' });
});

test('a 403 on rename or remove (the token is gone) loads again, then throws TokenGoneError', async () => {
	const own = useTokens('u1', true);
	vi.mocked(sdk.request)
		.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'))
		.mockResolvedValueOnce([])
		.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'))
		.mockResolvedValueOnce([]);

	await expect(own.rename('b', 'x')).rejects.toBeInstanceOf(TokenGoneError);
	await expect(own.remove('b')).rejects.toBeInstanceOf(TokenGoneError);
	expect(sent()).toEqual([
		'PATCH /backoffice/users/me/tokens/b',
		'GET /backoffice/users/me/tokens',
		'DELETE /backoffice/users/me/tokens/b',
		'GET /backoffice/users/me/tokens',
	]);
});

test('another error is thrown as is, without a reload', async () => {
	const own = useTokens('u1', true);
	const error = apiError(400, 'INVALID_PAYLOAD');
	vi.mocked(sdk.request).mockRejectedValueOnce(error);

	await expect(own.rename('a', '')).rejects.toBe(error);
	expect(sent()).toEqual(['PATCH /backoffice/users/me/tokens/a']);
});

test('D-221.4: the support probe sends one GET per app session; a 200 means supported, a 404 not', async () => {
	_resetTokensSupport();
	vi.mocked(sdk.request).mockResolvedValueOnce([]);
	const first = useTokensSupport();
	expect(await first.ready).toBe(true);
	expect(useTokensSupport().tokensSupported.value).toBe(true);
	expect(sent()).toEqual(['GET /backoffice/users/me/tokens']);

	_resetTokensSupport();
	vi.mocked(sdk.request).mockRejectedValueOnce(apiError(404, 'ROUTE_NOT_FOUND'));
	const dr = useTokensSupport();
	expect(await dr.ready).toBe(false);
	expect(dr.tokensSupported.value).toBe(false);
});
