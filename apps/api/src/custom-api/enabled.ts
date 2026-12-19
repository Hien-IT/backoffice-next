// Backoffice (spec 042, D-237.3, research R2): Custom API is off unless BACKOFFICE_CUSTOM_API_ENABLED is true, and runs
// only on the three databases whose read-only mode and timeouts were measured (research M-1..M-12).
import { useEnv } from '@backoffice/env';
import type { DatabaseClient } from '@backoffice/types';

export type CustomApiVendor = 'postgres' | 'mysql' | 'sqlite';

const SUPPORTED: readonly DatabaseClient[] = ['postgres', 'mysql', 'sqlite'];

export const isCustomApiEnabled = (): boolean => useEnv()['BACKOFFICE_CUSTOM_API_ENABLED'] === true;

export const isSupportedVendor = (client: DatabaseClient): client is CustomApiVendor => SUPPORTED.includes(client);
