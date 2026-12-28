// Ported from DR: packages/system-data/src/app-access-permissions/index.ts
import { loadYaml } from '../load-yaml.js';
import type { DataPermission, Permission } from '../types.js';
const permissions = loadYaml(new URL('./app-access-permissions.yaml', import.meta.url));
const schemaPermissionsRaw = loadYaml(new URL('./schema-access-permissions.yaml', import.meta.url));

const defaults: Partial<Permission> = {
	policy: null,
	permissions: {},
	validation: null,
	presets: null,
	fields: ['*'],
	system: true,
};

export const schemaPermissions: Permission[] = (schemaPermissionsRaw as unknown as DataPermission[]).map(
	(row) => ({ ...defaults, ...row }) as Permission,
);

/** Backoffice (D-262): what app access alone gives to read of `directus_settings`, see the comment of the file. */
export const appAccessSettingsFields = loadYaml(new URL('./settings-fields.yaml', import.meta.url)) as string[];

export const appAccessMinimalPermissions: Permission[] = [
	...schemaPermissions,
	...(permissions as unknown as DataPermission[]),
].map((row) => ({ ...defaults, ...row }) as Permission);
