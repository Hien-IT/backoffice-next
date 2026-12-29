// Backoffice (D-264 of spec 009, D-266 of spec 010)
import { afterEach, expect, test, vi } from 'vitest';
import { ItemsService } from '../services/items.service.js';
import { getService } from '../utils/get-service.js';
import { getItemsService } from './get-items-service.js';

vi.mock('../utils/get-service.js', () => ({ getService: vi.fn(() => 'own service') }));

vi.mock('../services/items.service.js', async () => {
	const { mockItemsService } = await import('../test-utils/services/items-service.js');
	return mockItemsService();
});

const options = (user: string | null) => ({ schema: {}, accountability: { user, admin: true } }) as any;

afterEach(() => void vi.clearAllMocks());

test.each([
	['posts', 'u1'],
	['directus_users', null],
	['directus_comments', 'u1'],
])('%s for the user %s goes through its own service', (collection, user) => {
	expect(getItemsService(collection, options(user))).toBe('own service');
	expect(getService).toHaveBeenCalledWith(collection, options(user), { allowGenericSystemCollections: true });
});

test.each([
	['directus_comments', null],
	['directus_versions', 'u1'],
	['directus_translations', 'u1'],
])('%s for the user %s is written with a plain ItemsService, as in DR 11', (collection, user) => {
	expect(getItemsService(collection, options(user))).toBeInstanceOf(ItemsService);
	expect(getService).not.toHaveBeenCalled();
});
