import type { Request, Response } from 'express';
import { expect, test, vi } from 'vitest';
import settingsCacheGuard from './settings-cache-guard.js';

function run(originalUrl: string, accountability: unknown, method = 'GET') {
	const res = { locals: {} } as Response;
	const next = vi.fn();
	settingsCacheGuard({ method, originalUrl, accountability } as unknown as Request, res, next);
	expect(next).toHaveBeenCalledOnce();
	return res.locals;
}

test('D-262: GET /settings skips the shared cache only for a user with app access who is no admin', () => {
	const user = { app: true, admin: false };

	expect(run('/settings?fields=*', user)).toEqual({ skipCacheRead: true, skipCacheWrite: true });
	expect(run('/Settings/', user)).toEqual({ skipCacheRead: true, skipCacheWrite: true });
	expect(run('/settings', { app: true, admin: true })).toEqual({});
	expect(run('/settings', { app: false, admin: false })).toEqual({});
	expect(run('/settings', undefined)).toEqual({});
	expect(run('/items/settings', user)).toEqual({});
	expect(run('/settings', user, 'PATCH')).toEqual({});
});
