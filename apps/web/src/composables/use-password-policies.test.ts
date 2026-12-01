// Backoffice (spec 035, T057): the probe and the choices of the Password Policies entry and the two selects.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiFetch, getApiUrl } from '../api/sdk.ts';
import { _resetPasswordPolicies, usePasswordPolicies } from './use-password-policies.ts';

vi.mock('../api/sdk.ts', () => ({ apiFetch: vi.fn(), getApiUrl: vi.fn() }));

const answer = (status: number, data?: unknown) =>
	({ ok: status < 400, status, json: async () => ({ data }) }) as unknown as Response;

const PATH = '/backoffice/password-policies?fields=id,name&limit=-1&sort=name';

beforeEach(() => {
	_resetPasswordPolicies();
	vi.mocked(getApiUrl).mockReturnValue('http://localhost:3000/');
});

afterEach(() => vi.clearAllMocks());

test('Backoffice admin (200): available, with id and name of each policy', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200, [{ id: 'a', name: 'PCI-DSS', min_length: 12 }]));
	const { ready, available, items } = usePasswordPolicies();

	await expect(ready).resolves.toBe(true);
	expect(available.value).toBe(true);
	expect(items.value).toEqual([{ id: 'a', name: 'PCI-DSS' }]);
	expect(apiFetch).toHaveBeenCalledWith(PATH, { method: 'GET' });
});

test('a DR API (404), a user who is not admin (403) or a network error: not available, no items, silently', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(404));
	await expect(usePasswordPolicies().ready).resolves.toBe(false);

	_resetPasswordPolicies();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(403));
	await expect(usePasswordPolicies().ready).resolves.toBe(false);

	_resetPasswordPolicies();
	vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	const { ready, items } = usePasswordPolicies();
	await expect(ready).resolves.toBe(false);
	expect(items.value).toEqual([]);
});

test('one read per API URL; refresh reads again', async () => {
	vi.mocked(apiFetch).mockResolvedValue(answer(200, []));
	await usePasswordPolicies().ready;
	await usePasswordPolicies().ready;
	expect(apiFetch).toHaveBeenCalledTimes(1);

	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200, [{ id: 'b', name: 'New' }]));
	const { refresh, items } = usePasswordPolicies();
	await expect(refresh()).resolves.toBe(true);
	expect(items.value).toEqual([{ id: 'b', name: 'New' }]);
	expect(apiFetch).toHaveBeenCalledTimes(2);

	vi.mocked(getApiUrl).mockReturnValue('http://other/');
	await usePasswordPolicies().ready;
	expect(apiFetch).toHaveBeenCalledTimes(3);
});
