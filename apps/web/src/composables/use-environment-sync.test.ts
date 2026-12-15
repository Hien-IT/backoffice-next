// Backoffice (spec 032, D-214.1, T044): the probe of the Environment Sync entry of Settings.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiFetch, getApiUrl } from '../api/sdk.ts';
import { _resetEnvironmentSync, useEnvironmentSync } from './use-environment-sync.ts';

vi.mock('../api/sdk.ts', () => ({ apiFetch: vi.fn(), getApiUrl: vi.fn() }));

const answer = (status: number) => ({ ok: status < 400, status }) as unknown as Response;
const info = (vendor: unknown) =>
	({ ok: true, status: 200, json: async () => ({ data: { backoffice: '1', vendor } }) }) as unknown as Response;

beforeEach(() => {
	_resetEnvironmentSync();
	vi.mocked(getApiUrl).mockReturnValue('http://localhost:3000/');
});

afterEach(() => vi.clearAllMocks());

test('Backoffice (200): available', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200));
	const { ready, available } = useEnvironmentSync();
	await expect(ready).resolves.toBe(true);
	expect(available.value).toBe(true);
	expect(apiFetch).toHaveBeenCalledWith('/backoffice/sync', { method: 'GET' });
});

test('a DR API (404), a user who is not admin (403) or a network error: not available, silently', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(404));
	await expect(useEnvironmentSync().ready).resolves.toBe(false);

	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(403));
	await expect(useEnvironmentSync().ready).resolves.toBe(false);

	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	await expect(useEnvironmentSync().ready).resolves.toBe(false);
});

test('one probe per API URL', async () => {
	vi.mocked(apiFetch).mockResolvedValue(answer(200));
	await useEnvironmentSync().ready;
	await useEnvironmentSync().ready;
	expect(apiFetch).toHaveBeenCalledTimes(1);

	vi.mocked(getApiUrl).mockReturnValue('http://other/');
	await useEnvironmentSync().ready;
	expect(apiFetch).toHaveBeenCalledTimes(2);
});

// Spec 041 (contracts/web.md "Nhận biết API và vendor"): the same answer gives the database vendor.
test('041: vendor from data.vendor of the answer, null on 404, a network error or an answer without it', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(info('postgres'));
	const sync = useEnvironmentSync();
	await expect(sync.ready).resolves.toBe(true);
	expect(sync.vendor.value).toBe('postgres');
	expect(sync.available.value).toBe(true);

	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(404));
	await useEnvironmentSync().ready;
	expect(useEnvironmentSync().vendor.value).toBeNull();

	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	await useEnvironmentSync().ready;
	expect(useEnvironmentSync().vendor.value).toBeNull();

	// A 200 without a JSON body (an older Backoffice, a proxy page): available, vendor unknown.
	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200));
	await expect(useEnvironmentSync().ready).resolves.toBe(true);
	expect(useEnvironmentSync().vendor.value).toBeNull();

	_resetEnvironmentSync();
	vi.mocked(apiFetch).mockResolvedValueOnce(info(42));
	await useEnvironmentSync().ready;
	expect(useEnvironmentSync().vendor.value).toBeNull();
	expect(apiFetch).toHaveBeenCalledTimes(5);
});

test('041: the vendor of another API URL replaces the first one, one request per URL', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(info('mysql'));
	await useEnvironmentSync().ready;
	expect(useEnvironmentSync().vendor.value).toBe('mysql');

	vi.mocked(getApiUrl).mockReturnValue('http://other/');
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(404));
	await useEnvironmentSync().ready;
	expect(useEnvironmentSync().vendor.value).toBeNull();
	expect(apiFetch).toHaveBeenCalledTimes(2);
});
