// Backoffice (spec 042, T075): the probe of the Custom APIs entry of Settings.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiFetch, getApiUrl } from '../api/sdk.ts';
import { _resetCustomApis, useCustomApis } from './use-custom-apis.ts';

vi.mock('../api/sdk.ts', () => ({ apiFetch: vi.fn(), getApiUrl: vi.fn() }));

const answer = (status: number) =>
	({ ok: status < 400, status, json: async () => ({ data: [] }) }) as unknown as Response;

beforeEach(() => {
	_resetCustomApis();
	vi.mocked(getApiUrl).mockReturnValue('http://localhost:3000/');
});

afterEach(() => vi.clearAllMocks());

test('Backoffice admin with the flag on (200): available, supported', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200));
	const { ready, available, unsupported } = useCustomApis();

	await expect(ready).resolves.toBe(true);
	expect(available.value).toBe(true);
	expect(unsupported.value).toBe(false);
	expect(apiFetch).toHaveBeenCalledWith('/backoffice/custom-apis?fields=id&limit=1', { method: 'GET' });
});

test('an unsupported database (503): available and unsupported (the page shows only the reason)', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(503));
	const { ready, available, unsupported } = useCustomApis();

	await expect(ready).resolves.toBe(true);
	expect(available.value).toBe(true);
	expect(unsupported.value).toBe(true);
});

test('DR or flag off (404), not admin (403), another error or the network: hidden, silently', async () => {
	for (const status of [404, 403, 500]) {
		_resetCustomApis();
		vi.mocked(apiFetch).mockResolvedValueOnce(answer(status));
		const { ready, available, unsupported } = useCustomApis();
		await expect(ready).resolves.toBe(false);
		expect(available.value).toBe(false);
		expect(unsupported.value).toBe(false);
	}

	_resetCustomApis();
	vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	await expect(useCustomApis().ready).resolves.toBe(false);
});

test('one read per API URL', async () => {
	vi.mocked(apiFetch).mockResolvedValue(answer(200));
	await useCustomApis().ready;
	await useCustomApis().ready;
	expect(apiFetch).toHaveBeenCalledTimes(1);

	vi.mocked(getApiUrl).mockReturnValue('http://other/');
	await useCustomApis().ready;
	expect(apiFetch).toHaveBeenCalledTimes(2);
});
