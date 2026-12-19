import { useEnv } from '@backoffice/env';
import type { Request, Response } from 'express';
import { expect, test, vi } from 'vitest';
import customApiCacheGuard from './custom-api-cache-guard.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

function run(originalUrl: string, enabled: boolean) {
	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_CUSTOM_API_ENABLED: enabled });
	const res = { locals: {} } as Response;
	const next = vi.fn();
	customApiCacheGuard({ method: 'GET', originalUrl } as Request, res, next);
	expect(next).toHaveBeenCalledOnce();
	return res.locals;
}

test('spec 042 R12: /api/* and /backoffice/custom-apis* skip the shared cache while the flag is on', () => {
	const skip = { skipCacheRead: true, skipCacheWrite: true };

	expect(run('/api/orders/paid?x=1', true)).toEqual(skip);
	expect(run('/api', true)).toEqual(skip);
	expect(run('/backoffice/custom-apis', true)).toEqual(skip);
	expect(run('/backoffice/custom-apis/test', true)).toEqual(skip);
	expect(run('/apis/x', true)).toEqual({});
	expect(run('/items/api', true)).toEqual({});
});

test('SC-015: flag off, nothing changes', () => {
	expect(run('/api/orders', false)).toEqual({});
	expect(run('/backoffice/custom-apis', false)).toEqual({});
});
