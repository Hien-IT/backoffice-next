// getService (task T028, research R6 of spec 004): own services, plain ItemsService for collections whose service comes
// later (D-31), ForbiddenError for other system collections, ItemsService for user collections.
import { SchemaBuilder } from '@backoffice/schema-builder';
import { describe, expect, test, vi } from 'vitest';
import { AccessService } from '../services/access.service.js';
import { ActivityService } from '../services/activity.service.js';
import { CommentsService } from '../services/comments.service.js';
import { DashboardsService } from '../services/dashboards.service.js';
import { FilesService } from '../services/files.service.js';
import { FlowsService } from '../services/flows.service.js';
import { FoldersService } from '../services/folders.service.js';
import { ItemsService } from '../services/items.service.js';
import { NotificationsService } from '../services/notifications.service.js';
import { OperationsService } from '../services/operations.service.js';
import { PanelsService } from '../services/panels.service.js';
import { PermissionsService } from '../services/permissions.service.js';
import { PoliciesService } from '../services/policies.service.js';
import { PresetsService } from '../services/presets.service.js';
import { RevisionsService } from '../services/revisions.service.js';
import { RolesService } from '../services/roles.service.js';
import { SettingsService } from '../services/settings.service.js';
import { SharesService } from '../services/shares.service.js';
import { TranslationsService } from '../services/translations.service.js';
import { UsersService } from '../services/users.service.js';
import { VersionsService } from '../services/versions.service.js';
import { COLLECTIONS_WITHOUT_SERVICE_YET, getService } from './get-service.js';

vi.mock('../database/index.js', () => ({ default: vi.fn(() => ({})), getDatabaseClient: vi.fn(() => 'postgres') }));

const opts = { schema: new SchemaBuilder().collection('articles', (c) => c.field('id').id()).build(), knex: {} as any };

describe('getService', () => {
	test.each([
		['directus_access', AccessService],
		['directus_activity', ActivityService],
		['directus_comments', CommentsService],
		['directus_dashboards', DashboardsService],
		['directus_files', FilesService],
		['directus_flows', FlowsService],
		['directus_folders', FoldersService],
		['directus_notifications', NotificationsService],
		['directus_operations', OperationsService],
		['directus_panels', PanelsService],
		['directus_permissions', PermissionsService],
		['directus_policies', PoliciesService],
		['directus_presets', PresetsService],
		['directus_revisions', RevisionsService],
		['directus_roles', RolesService],
		['directus_settings', SettingsService],
		['directus_shares', SharesService],
		['directus_translations', TranslationsService],
		['directus_users', UsersService],
		['directus_versions', VersionsService],
	])('%s has its own service', (collection, Service) => {
		expect(getService(collection, opts)).toBeInstanceOf(Service);
	});

	test('only the deployment collections (out of scope, Principle XI) are left (D-31)', () => {
		expect(COLLECTIONS_WITHOUT_SERVICE_YET).toEqual([
			'directus_deployments',
			'directus_deployment_projects',
			'directus_deployment_runs',
		]);
	});

	test.each(COLLECTIONS_WITHOUT_SERVICE_YET)('%s gets a plain ItemsService (D-31)', (collection) => {
		const service = getService(collection, opts);
		expect(service.constructor).toBe(ItemsService);
		expect(service.collection).toBe(collection);
	});

	test.each([
		'directus_sessions',
		'directus_migrations',
		'directus_fields',
		'directus_collections',
		'directus_relations',
	])('%s is forbidden, as in Directus', (collection) => {
		expect(() => getService(collection, opts)).toThrow("You don't have permission to access this.");
	});

	test('with allowGenericSystemCollections they get a plain ItemsService, the others keep their own service', () => {
		const generic = (collection: string) => getService(collection, opts, { allowGenericSystemCollections: true });

		expect(generic('directus_fields').constructor).toBe(ItemsService);
		expect(generic('directus_users')).toBeInstanceOf(UsersService);
	});

	test('a user collection gets a plain ItemsService', () => {
		expect(getService('articles', opts).constructor).toBe(ItemsService);
	});
});
