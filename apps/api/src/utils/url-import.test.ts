import { useEnv } from '@backoffice/env';
import { expect, test, vi } from 'vitest';
import { assertUrlImportEnabled } from './url-import.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

test('D-236: off unless BACKOFFICE_FILES_IMPORT_URL_ENABLED is true', () => {
	vi.mocked(useEnv).mockReturnValue({});
	expect(assertUrlImportEnabled).toThrow('Importing files from a URL is turned off.');

	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_FILES_IMPORT_URL_ENABLED: false });
	expect(assertUrlImportEnabled).toThrow(expect.objectContaining({ code: 'FORBIDDEN', status: 403 }));

	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_FILES_IMPORT_URL_ENABLED: true });
	expect(assertUrlImportEnabled).not.toThrow();
});
