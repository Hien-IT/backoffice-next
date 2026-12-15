import { useEnv } from '@backoffice/env';
import type { Request, Response } from 'express';
import { expect, test, vi } from 'vitest';
import urlImportCacheGuard from './url-import-cache-guard.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

function run(originalUrl: string, enabled: boolean) {
	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_FILES_IMPORT_URL_ENABLED: enabled });
	const res = { locals: {} } as Response;
	const next = vi.fn();
	urlImportCacheGuard({ method: 'GET', originalUrl } as Request, res, next);
	expect(next).toHaveBeenCalledOnce();
	return res.locals;
}

test('D-236: only GET /server/info skips the shared cache, and only while the import is off', () => {
	expect(run('/server/info?x=1', false)).toEqual({ skipCacheRead: true, skipCacheWrite: true });
	expect(run('/server/info', true)).toEqual({});
	expect(run('/items/articles', false)).toEqual({});
});
