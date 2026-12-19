import { useEnv } from '@backoffice/env';
import { expect, test, vi } from 'vitest';
import { isCustomApiEnabled, isSupportedVendor } from './enabled.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

test('D-237.3: on only when BACKOFFICE_CUSTOM_API_ENABLED is true', () => {
	vi.mocked(useEnv).mockReturnValue({});
	expect(isCustomApiEnabled()).toBe(false);

	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_CUSTOM_API_ENABLED: 'true' });
	expect(isCustomApiEnabled()).toBe(false);

	vi.mocked(useEnv).mockReturnValue({ BACKOFFICE_CUSTOM_API_ENABLED: true });
	expect(isCustomApiEnabled()).toBe(true);
});

test('FR-004: Postgres, MySQL, SQLite only', () => {
	expect(['postgres', 'mysql', 'sqlite'].every((c) => isSupportedVendor(c as never))).toBe(true);
	expect(['mssql', 'oracle', 'cockroachdb', 'redshift'].some((c) => isSupportedVendor(c as never))).toBe(false);
});
