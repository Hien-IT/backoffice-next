import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';
import type { RouteLocationNormalized } from 'vue-router';
import { resetNotices, useNotices } from '../composables/use-notices.ts';
import { i18n } from '../lang/index.ts';
import { setLanguage } from '../lang/set-language.ts';
import { calls, json, mockApi } from '../test-utils/fetch.ts';
import type { AppUser } from '../types/user.ts';
import { useAppStore } from './app.ts';
import { useServerStore } from './server.ts';
import { useUserStore } from './user.ts';

vi.mock('../lang/set-language.ts', () => ({ setLanguage: vi.fn() }));

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	resetNotices();
	vi.mocked(setLanguage).mockClear();
	setActivePinia(createPinia());
});
afterEach(() => {
	vi.unstubAllGlobals();
	i18n.global.locale.value = 'en-US';
});

const route = (fullPath: string) => ({ path: fullPath.split('?')[0], fullPath }) as RouteLocationNormalized;

describe('hydrate', () => {
	test('merges /users/me, /policies/me/globals and /roles/me like Directus', async () => {
		const fetch = mockApi({
			'GET /users/me': { id: 'u1', avatar: 'f1', language: null },
			'GET /policies/me/globals': { app_access: true, admin_access: false, enforce_tfa: false },
			'GET /roles/me': [{ id: 'r1' }],
		});
		const store = useUserStore();

		await store.hydrate();

		expect(calls(fetch).sort()).toEqual([
			// Backoffice (spec 034, D-217.3): the temporary password flag, read with the user.
			'GET /backoffice/users/me/password',
			'GET /policies/me/globals',
			'GET /roles/me?fields=id',
			'GET /users/me?fields=*,role.id',
		]);
		expect(store.currentUser).toEqual({
			id: 'u1',
			avatar: { id: 'f1' },
			language: null,
			app_access: true,
			admin_access: false,
			enforce_tfa: false,
			roles: [{ id: 'r1' }],
		});
		expect(store.isAdmin).toBe(false);
	});

	test('keeps the error and no user when a request fails', async () => {
		mockApi({});
		const store = useUserStore();

		await store.hydrate();

		expect(store.currentUser).toBeNull();
		expect(store.error).toBeTruthy();
		expect(store.loading).toBe(false);
	});

	test('a share session loads without /roles/me (403); a user still fails on it (FR-084)', async () => {
		const forbidden = () => json({ errors: [{ message: 'FORBIDDEN', extensions: { code: 'FORBIDDEN' } }] }, 403);
		mockApi({
			'GET /users/me': { share: 's1' },
			'GET /policies/me/globals': { app_access: false },
			'GET /roles/me': forbidden,
		});
		const share = useUserStore();
		await share.hydrate();
		expect(share.currentUser).toEqual({ share: 's1', app_access: false, roles: [] });

		setActivePinia(createPinia());
		mockApi({
			'GET /users/me': { id: 'u1' },
			'GET /policies/me/globals': { app_access: true },
			'GET /roles/me': forbidden,
		});
		const user = useUserStore();
		await user.hydrate();
		expect(user.currentUser).toBeNull();
		expect(user.error).toMatchObject({ errors: [{ extensions: { code: 'FORBIDDEN' } }] });
	});

	// Backoffice (spec 034, FR-012): the flag of GET /backoffice/users/me/password; any other answer means "not asked"
	// (DR has no such route: 404; a share session: 401), never an error of the store.
	test('passwordChangeRequired follows GET /backoffice/users/me/password; any failure is false, not an error', async () => {
		const base = {
			'GET /users/me': { id: 'u1' },
			'GET /policies/me/globals': { app_access: true },
			'GET /roles/me': [],
		};

		mockApi({ ...base, 'GET /backoffice/users/me/password': { change_required: true } });
		const store = useUserStore();
		await store.hydrate();
		expect(store.passwordChangeRequired).toBe(true);
		expect(store.error).toBeNull();

		mockApi({ ...base, 'GET /backoffice/users/me/password': { change_required: false } });
		await store.hydrate();
		expect(store.passwordChangeRequired).toBe(false);

		for (const status of [401, 404, 500]) {
			store.passwordChangeRequired = true;
			mockApi({ ...base, 'GET /backoffice/users/me/password': () => json({ errors: [] }, status) });
			await store.hydrate();
			expect(store.passwordChangeRequired, String(status)).toBe(false);
			expect(store.error).toBeNull();
			expect(store.currentUser).toMatchObject({ id: 'u1' });
		}

		store.passwordChangeRequired = true;
		mockApi({
			...base,
			'GET /backoffice/users/me/password': () => {
				throw new TypeError('network');
			},
		});
		await store.hydrate();
		expect(store.passwordChangeRequired).toBe(false);
		expect(store.error).toBeNull();

		store.passwordChangeRequired = true;
		await store.dehydrate();
		expect(store.passwordChangeRequired).toBe(false);
	});

	// Backoffice (spec 035, T071, FR-031, FR-035): `expired` of the same answer; any other answer means not expired.
	test('passwordExpired follows `expired` of GET /backoffice/users/me/password; any failure is false', async () => {
		const base = {
			'GET /users/me': { id: 'u1' },
			'GET /policies/me/globals': { app_access: true },
			'GET /roles/me': [],
		};

		mockApi({ ...base, 'GET /backoffice/users/me/password': { change_required: true, expired: true } });
		const store = useUserStore();
		await store.hydrate();
		expect(store.passwordChangeRequired).toBe(true);
		expect(store.passwordExpired).toBe(true);

		mockApi({ ...base, 'GET /backoffice/users/me/password': { change_required: true, expired: false } });
		await store.hydrate();
		expect(store.passwordChangeRequired).toBe(true);
		expect(store.passwordExpired).toBe(false);

		// A 034 API without the key.
		mockApi({ ...base, 'GET /backoffice/users/me/password': { change_required: true } });
		await store.hydrate();
		expect(store.passwordExpired).toBe(false);

		for (const status of [401, 403, 404, 500]) {
			store.passwordExpired = true;
			store.passwordChangeRequired = true;
			mockApi({ ...base, 'GET /backoffice/users/me/password': () => json({ errors: [] }, status) });
			await store.hydrate();
			expect(store.passwordExpired, String(status)).toBe(false);
			expect(store.passwordChangeRequired, String(status)).toBe(false);
		}

		store.passwordExpired = true;
		mockApi({
			...base,
			'GET /backoffice/users/me/password': () => {
				throw new TypeError('network');
			},
		});
		await store.hydrate();
		expect(store.passwordExpired).toBe(false);

		store.passwordExpired = true;
		await store.dehydrate();
		expect(store.passwordExpired).toBe(false);
	});

	test('hydrateAdditionalFields merges extra fields and ignores errors', async () => {
		mockApi({ 'GET /users/me': { department: 'x' } });
		const store = useUserStore();
		store.currentUser = { id: 'u1' } as AppUser;

		await store.hydrateAdditionalFields(['department']);
		expect(store.currentUser).toEqual({ id: 'u1', department: 'x' });

		mockApi({});
		await store.hydrateAdditionalFields(['other']);
		expect(store.currentUser).toEqual({ id: 'u1', department: 'x' });

		await store.dehydrate();
		expect(store.currentUser).toBeNull();
	});
});

describe('language and direction', () => {
	test('user language → default_language of settings → en-US', () => {
		const store = useUserStore();
		const server = useServerStore();

		expect(store.language).toBe('en-US');

		server.info.project = { default_language: 'vi-VN' } as never;
		expect(store.language).toBe('vi-VN');

		store.currentUser = { id: 'u1', language: 'de-DE' } as AppUser;
		expect(store.language).toBe('de-DE');
	});

	test('direction follows the loaded language unless the user saved one', () => {
		const store = useUserStore();
		store.currentUser = { id: 'u1', language: 'ar-SA' } as AppUser;

		// ar-SA is not bundled: the app shows en-US, so left to right (D-46)
		expect(store.textDirection).toBe('ltr');

		i18n.global.locale.value = 'ar-SA' as never;
		expect(store.textDirection).toBe('rtl');

		store.currentUser = { id: 'u1', text_direction: 'ltr' } as AppUser;
		expect(store.textDirection).toBe('ltr');
	});

	test('fullName', () => {
		const store = useUserStore();
		expect(store.fullName).toBeNull();

		store.currentUser = { id: 'u1', first_name: 'Ada', last_name: 'Lovelace' } as AppUser;
		expect(store.fullName).toBe('Ada Lovelace');

		store.currentUser = { share: 's1', app_access: false, admin_access: false };
		expect(store.fullName).toBeNull();
	});
});

describe('language button (D-242)', () => {
	const signIn = (language: string | null, patch: unknown = {}) =>
		mockApi({
			'GET /users/me': { id: 'u1', avatar: null, language },
			'GET /policies/me/globals': { app_access: true },
			'GET /roles/me': [],
			'PATCH /users/me': patch,
			'GET /fields': [],
			'GET /collections': [],
		});

	const writes = (fetch: ReturnType<typeof mockApi>) =>
		fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([, init]) => JSON.parse(String(init!.body)));

	test('signed in: saved to the own profile, then the app follows and reads fields and collections again', async () => {
		const fetch = signIn(null);
		const store = useUserStore();
		await store.hydrate();
		useAppStore().hydrated = true;

		await store.switchLanguage('vi-VN');
		await vi.waitFor(() => expect(calls(fetch).slice(-2).sort()).toEqual(['GET /collections', 'GET /fields']));

		expect(writes(fetch)).toEqual([{ language: 'vi-VN' }]);
		expect(store.currentUser).toMatchObject({ language: 'vi-VN' });
		expect(setLanguage).toHaveBeenCalledWith('vi-VN');
	});

	test('a refused save throws and keeps the language, also for the public pages', async () => {
		signIn('en-US', () => json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403));
		const store = useUserStore();
		await store.hydrate();

		await expect(store.switchLanguage('vi-VN')).rejects.toBeTruthy();
		expect(store.language).toBe('en-US');

		await store.dehydrate();
		expect(store.language).toBe('en-US');
	});

	test('without a user: kept in this browser, over the project default, applied at the next start', async () => {
		const fetch = signIn(null);
		useServerStore().info.project = { default_language: 'en-US' } as never;
		await useUserStore().switchLanguage('vi-VN');
		expect(useUserStore().language).toBe('vi-VN');
		expect(writes(fetch)).toEqual([]);

		await nextTick();
		setActivePinia(createPinia());
		vi.mocked(setLanguage).mockClear();
		expect(useUserStore().language).toBe('vi-VN');
		expect(setLanguage).toHaveBeenCalledWith('vi-VN');
	});

	test('a choice before signing in goes to the profile once; later sign-ins leave the profile alone', async () => {
		const fetch = signIn('en-US');
		const store = useUserStore();
		await store.switchLanguage('vi-VN');

		await store.hydrate();
		expect(writes(fetch)).toEqual([{ language: 'vi-VN' }]);
		expect(store.language).toBe('vi-VN');

		await store.dehydrate();
		expect(store.language).toBe('vi-VN');
		await store.hydrate();
		expect(writes(fetch)).toHaveLength(1);
		expect(store.language).toBe('en-US');
	});

	test('the profile already has the choice: no write; a share session writes nothing and uses the choice', async () => {
		const fetch = signIn('vi-VN');
		const store = useUserStore();
		await store.switchLanguage('vi-VN');
		await store.hydrate();
		expect(writes(fetch)).toEqual([]);

		store.currentUser = { share: 's1', app_access: false, admin_access: false };
		await store.switchLanguage('en-US');
		expect(store.language).toBe('en-US');
		expect(writes(fetch)).toEqual([]);
	});

	test('a refused write at sign-in does not stop it: the profile language, no error dialog', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		signIn('en-US', () => json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403));
		const store = useUserStore();
		await store.switchLanguage('vi-VN');
		await store.hydrate();

		expect(store.error).toBeNull();
		expect(store.currentUser).toMatchObject({ id: 'u1' });
		expect(store.language).toBe('en-US');
		expect(useNotices().dialogs.value).toEqual([]);
	});
});

describe('trackPage', () => {
	test('writes last_page through PATCH /users/me/track/page', async () => {
		const fetch = mockApi({ 'PATCH /users/me/track/page': null });
		const store = useUserStore();
		store.currentUser = { id: 'u1', last_page: null } as AppUser;

		await store.trackPage(route('/files?x=1'));

		expect(calls(fetch)).toEqual(['PATCH /users/me/track/page']);
		expect(fetch.mock.calls[0]![1]!.body).toBe('{"last_page":"/files?x=1"}');
		expect((store.currentUser as AppUser).last_page).toBe('/files?x=1');
	});

	test('skips previews, share users and no user', async () => {
		const fetch = mockApi({});
		const store = useUserStore();

		await store.trackPage(route('/files'));
		store.currentUser = { id: 'u1' } as AppUser;
		await store.trackPage(route('/content/a/1/preview'));
		store.currentUser = { share: 's1', app_access: false, admin_access: false };
		await store.trackPage(route('/content'));

		expect(fetch).not.toHaveBeenCalled();
	});
});
