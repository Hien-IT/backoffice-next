// Ported from DR: api/src/permissions/lib/fetch-permissions.ts
import { appAccessSettingsFields } from '@backoffice/system-data';
import type { Accountability, Permission, PermissionsAction } from '@backoffice/types';
import type { Context } from '../types.js';
import { extractRequiredDynamicVariableContextForPermissions } from '../utils/extract-required-dynamic-variable-context.js';
import { fetchDynamicVariableData } from '../utils/fetch-dynamic-variable-data.js';
import { fetchRawPermissions } from '../utils/fetch-raw-permissions.js';
import { getPermissionsForShare } from '../utils/get-permissions-for-share.js';
import { processPermissions } from '../utils/process-permissions.js';

export interface FetchPermissionsOptions {
	action?: PermissionsAction;
	policies: string[];
	collections?: string[];
	accountability?: Pick<Accountability, 'user' | 'role' | 'roles' | 'app' | 'share' | 'ip'>;
	bypassDynamicVariableProcessing?: boolean;
}

// Backoffice (D-262): done after the cache, whose rows are shared with DR and stay as DR writes them.
function limitAppSettings(permissions: Permission[]): Permission[] {
	return permissions.map((permission) =>
		permission.system && permission.collection === 'directus_settings'
			? { ...permission, fields: appAccessSettingsFields }
			: permission,
	);
}

export async function fetchPermissions(options: FetchPermissionsOptions, context: Context) {
	const permissions = limitAppSettings(
		await fetchRawPermissions(
			{ ...options, bypassMinimalAppPermissions: options.bypassDynamicVariableProcessing ?? false },
			context,
		),
	);

	if (options.accountability && !options.bypassDynamicVariableProcessing) {
		const dynamicVariableContext = extractRequiredDynamicVariableContextForPermissions(permissions);

		const permissionsContext = await fetchDynamicVariableData(
			{
				accountability: options.accountability,
				policies: options.policies,
				dynamicVariableContext,
			},
			context,
		);

		// Replace dynamic variables with their actual values
		const processedPermissions = processPermissions({
			permissions,
			accountability: options.accountability,
			permissionsContext,
		});

		if (options.accountability.share && (options.action === undefined || options.action === 'read')) {
			return await getPermissionsForShare(options.accountability, options.collections, context);
		}

		return processedPermissions;
	}

	return permissions;
}
