// Backoffice (spec 035, T058): the rules of the checklist under a password input.
import { afterEach, expect, test, vi } from 'vitest';
import { apiFetch } from '../api/sdk.ts';
import { fetchPasswordRules, usePasswordRules } from './use-password-rules.ts';

vi.mock('../api/sdk.ts', () => ({ apiFetch: vi.fn() }));

const RULES = {
	min_length: 12,
	require_uppercase: true,
	require_lowercase: false,
	require_number: false,
	require_special: false,
	expiry_days: null,
	min_age_days: null,
	history_count: 5,
	patterns: [],
};

const answer = (status: number, data?: unknown) =>
	({ ok: status < 400, status, json: async () => ({ data }) }) as unknown as Response;

afterEach(() => vi.clearAllMocks());

test('200 gives the rules of the user', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200, { rules: RULES }));
	await expect(fetchPasswordRules('u-1')).resolves.toEqual(RULES);
	expect(apiFetch).toHaveBeenCalledWith('/backoffice/users/u-1/password-rules', { method: 'GET' });
});

test('no rules, 403, 404 or a network error give null', async () => {
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(200, { rules: null }));
	await expect(fetchPasswordRules('u-1')).resolves.toBeNull();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(403));
	await expect(fetchPasswordRules('u-1')).resolves.toBeNull();
	vi.mocked(apiFetch).mockResolvedValueOnce(answer(404));
	await expect(fetchPasswordRules('u-1')).resolves.toBeNull();
	vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
	await expect(fetchPasswordRules('u-1')).resolves.toBeNull();
});

test('no request for an empty id or a new item (+)', async () => {
	await expect(fetchPasswordRules('')).resolves.toBeNull();
	await expect(fetchPasswordRules('+')).resolves.toBeNull();
	await expect(fetchPasswordRules(null)).resolves.toBeNull();
	expect(apiFetch).not.toHaveBeenCalled();
});

test('usePasswordRules reads once, on load', async () => {
	vi.mocked(apiFetch).mockResolvedValue(answer(200, { rules: RULES }));
	const { rules, load } = usePasswordRules(() => 'u-1');

	expect(apiFetch).not.toHaveBeenCalled();
	await load();
	await load();
	expect(rules.value).toEqual(RULES);
	expect(apiFetch).toHaveBeenCalledTimes(1);
});
