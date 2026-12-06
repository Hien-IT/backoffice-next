// The user story 4 part of directus/app/src/modules/users/routes/item.vue (no DR test): the item query, the user
// box, the form without the sidebar fields, save of the edited fields only, a new user from a role, archive, delete
// (yourself logs out), the module not-found page (FR-070 to FR-076). The information panel has its own test
// (UserInfoSidebarDetail.test.ts).
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { RouteRecordRaw } from 'vue-router';
import { replaceQueue } from '../../../api/sdk.ts';
import { logout } from '../../../auth.ts';
import { resetNotices, useNotices } from '../../../composables/use-notices.ts';
import { _resetPasswordPolicies } from '../../../composables/use-password-policies.ts';
import { _resetTokensSupport } from '../../../composables/use-tokens.ts';
import { useCollectionsStore } from '../../../stores/collections.ts';
import { useFieldsStore } from '../../../stores/fields.ts';
import { usePermissionsStore } from '../../../stores/permissions.ts';
import { useRelationsStore } from '../../../stores/relations.ts';
import { useServerStore } from '../../../stores/server.ts';
import { useUserStore } from '../../../stores/user.ts';
import { assertOnlyKnownRequests, calls, json, mockFixtureApi } from '../../../test-utils/fetch.ts';
import { loadSnapshot } from '../../../test-utils/fixtures.ts';
import { mountLayout } from '../../../test-utils/layout.ts';
import { resetNavigationForTests } from '../composables/use-navigation.ts';
import UserItemRoute from './UserItemRoute.vue';

// Spec 029 (T033): the Passkeys card has its own browser test; here only where and with what it is mounted.
vi.mock('../components/UserPasskeys.vue', async () => {
	const { defineComponent, h } = await import('vue');
	return {
		default: defineComponent({
			props: { userId: String, provider: String, isCurrentUser: Boolean },
			setup: (props) => () =>
				h('div', {
					'data-testid': 'passkeys-stub',
					'data-user': props.userId,
					'data-provider': props.provider,
					'data-current': String(props.isCurrentUser),
				}),
		}),
	};
});

// Spec 036 (T032): the Sessions card has its own browser test; here only where and with what it is mounted.
vi.mock('../components/UserSessions.vue', async () => {
	const { defineComponent, h } = await import('vue');
	return {
		default: defineComponent({
			props: { userId: String, isCurrentUser: Boolean },
			setup: (props) => () =>
				h('div', {
					'data-testid': 'sessions-stub',
					'data-user': props.userId,
					'data-current': String(props.isCurrentUser),
				}),
		}),
	};
});

// Spec 037 (T042): the API Tokens card has its own browser test; here only where and with what it is mounted.
vi.mock('../components/UserTokens.vue', async () => {
	const { defineComponent, h } = await import('vue');
	return {
		default: defineComponent({
			props: { userId: String, isCurrentUser: Boolean, userName: String },
			setup: (props) => () =>
				h('div', {
					'data-testid': 'tokens-stub',
					'data-user': props.userId,
					'data-current': String(props.isCurrentUser),
					'data-name': props.userName,
				}),
		}),
	};
});

vi.mock('../../../auth.ts', async (original) => ({
	...(await original<typeof import('../../../auth.ts')>()),
	logout: vi.fn(),
}));

enableAutoUnmount(afterEach);
afterEach(() => {
	vi.unstubAllGlobals();
	vi.mocked(logout).mockReset();
	assertOnlyKnownRequests(calls(fetch));
});

const snapshot = loadSnapshot();
const userOf = (email: string) => snapshot.directoryUsers.find((u) => u['email'] === email)!;

let fetch: ReturnType<typeof mockFixtureApi>;
let answers: Record<string, unknown> = {};

beforeEach(async () => {
	answers = {};
	_resetTokensSupport();
	_resetPasswordPolicies();
	resetNavigationForTests();
	resetNotices();
	await replaceQueue();
});

const routes: RouteRecordRaw[] = [
	{ path: '/users/:primaryKey', name: 'users-item', component: { render: () => null } },
	{ path: '/users', name: 'users-active', component: { render: () => null } },
	{ path: '/users/roles/:role', name: 'roles-collection', component: { render: () => null } },
	{ path: '/:p(.*)*', component: { render: () => null } },
];

async function setup(props: Record<string, unknown>, afterHydrate?: () => void) {
	const mounted = await mountLayout(UserItemRoute, {
		props,
		routes,
		path: `/users/${props['primaryKey']}`,
		async beforeMount() {
			fetch = mockFixtureApi(loadSnapshot(), { user: 'admin', answers: answers as never });
			await useUserStore().hydrate();
			await Promise.all([
				useFieldsStore().hydrate(),
				useRelationsStore().hydrate(),
				useCollectionsStore().hydrate(),
				usePermissionsStore().hydrate(),
			]);
			afterHydrate?.();
			useServerStore().info.queryLimit = { default: 100, max: -1 };
		},
	});

	await flushPromises();
	await flushPromises();
	return mounted;
}

const button = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('button, a')].find((el) => el.getAttribute('aria-label') === name);
const labels = () => [...document.querySelectorAll('main label')].map((l) => l.textContent?.trim());

function fill(label: string, value: string) {
	const element = [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === label)!;
	const input = document.getElementById(element.htmlFor) as HTMLInputElement;
	input.value = value;
	input.dispatchEvent(new Event('input'));
}

// Owner 2026-12-06: Unlock and Activate open a confirm dialog (teleported to the body).
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const dialogButton = (name: string) =>
	[...(dialog()?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === name);

describe('UserItemRoute', () => {
	test('loads the user with its role and avatar, shows the user box and the form without the sidebar fields', async () => {
		const user = userOf('bo-suspended@example.com');
		await setup({ primaryKey: user['id'] });

		expect(calls(fetch)).toContain(`GET /users/${user['id']}?fields=*,role.*,avatar.id,avatar.modified_on`);
		const box = document.querySelector('.user-box')!;
		expect(box.querySelector('.name')!.textContent).toContain('Sam Suspended');
		expect(box.querySelector('.email')!.textContent).toContain('bo-suspended@example.com');
		const badge = box.querySelector('.role-badge')!;
		expect(badge.textContent).toContain('bo-editor');
		expect(badge.className).toContain('suspended');
		expect(badge.className).toContain('text-error-700');
		expect(document.querySelector('main h1')!.textContent).toContain('Sam Suspended');

		// fieldsDenyList: the sidebar fields stay out of the form; the email is in the box and the form (CHK102).
		expect(labels()).toContain('Email');
		expect(labels()).not.toContain('Last Page');
		expect(labels()).not.toContain('Last Access');
	});

	// Backoffice (spec 034, D-217.3, FR-001): the toggle of migration 20261201A is a directus_fields row, so the fields
	// store puts it after every system field; the page moves it right after Password.
	const addPasswordFlagField = () =>
		useFieldsStore().fields.push({
			collection: 'directus_users',
			field: 'bo_password_change_required',
			type: 'boolean',
			name: 'Require Password Change at Login',
			schema: { is_nullable: true, default_value: false } as never,
			meta: {
				collection: 'directus_users',
				field: 'bo_password_change_required',
				special: ['cast-boolean'],
				interface: 'boolean',
				width: 'half',
				hidden: false,
				readonly: false,
				sort: null,
				group: null,
				system: false,
				translations: [{ language: 'en-US', translation: 'Require Password Change at Login' }],
			} as never,
		});
	const formFields = () => [...document.querySelectorAll('main [data-field]')].map((el) => el.getAttribute('data-field'));

	test.each([
		['an existing user', () => userOf('bo-draft@example.com')['id']],
		['a new user', () => '+'],
	])('the temporary password toggle comes right after Password (%s)', async (_name, key) => {
		await setup({ primaryKey: key() }, addPasswordFlagField);

		const order = formFields();
		expect(order).toContain('bo_password_change_required');
		expect(order[order.indexOf('password') + 1]).toBe('bo_password_change_required');
	});

	test('without the field (the API is Directus, or no migration) the form keeps its order', async () => {
		await setup({ primaryKey: userOf('bo-draft@example.com')['id'] });

		const order = formFields();
		expect(order).not.toContain('bo_password_change_required');
		expect(order[order.indexOf('password') + 1]).toBe('avatar');
	});

	test('save sends only the edited fields and goes to the directory', async () => {
		const user = userOf('bo-draft@example.com');
		const { router } = await setup({ primaryKey: user['id'] });

		fill('Title', 'Engineer');
		await flushPromises();
		button('Save')!.click();
		await flushPromises();
		await flushPromises();

		const patch = fetch.mock.calls.find(
			([url, init]) => String(url).includes(`/users/${user['id']}`) && init?.method === 'PATCH',
		)!;
		expect(JSON.parse(patch[1]!.body as string)).toEqual({ title: 'Engineer' });
		expect(router.currentRoute.value.fullPath).toBe('/users');
	});

	test('a new user from a role route starts with that role; no user box; title "Adding User"', async () => {
		const editor = snapshot.roles.find((r) => r['name'] === 'bo-editor')!['id'];
		await setup({ primaryKey: '+', role: editor });

		expect(document.querySelector('.user-box')).toBeNull();
		expect(document.querySelector('main h1')!.textContent).toContain('Adding User');
		// Spec 036: no Sessions card while creating a user; spec 037: no API Tokens card either.
		expect(document.querySelector('[data-testid="sessions-stub"]')).toBeNull();
		expect(document.querySelector('[data-testid="tokens-stub"]')).toBeNull();

		fill('Email', 'new-user@example.com');
		await flushPromises();
		button('Save')!.click();
		await flushPromises();
		await flushPromises();

		const post = fetch.mock.calls.find(([url, init]) => String(url).endsWith('/users') && init?.method === 'POST')!;
		expect(JSON.parse(post[1]!.body as string)).toMatchObject({ role: editor, email: 'new-user@example.com' });
	});

	test('archive patches the status and goes to the directory', async () => {
		const user = userOf('bo-active@example.com');
		const { router } = await setup({ primaryKey: user['id'] });

		button('Archive')!.click();
		await flushPromises();
		[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
			.find((b) => b.textContent?.trim() === 'Archive')!
			.click();
		await flushPromises();
		await flushPromises();

		const patch = fetch.mock.calls.find(
			([url, init]) => String(url).includes(`/users/${user['id']}`) && init?.method === 'PATCH',
		)!;
		expect(JSON.parse(patch[1]!.body as string)).toEqual({ status: 'archived' });
		expect(router.currentRoute.value.fullPath).toBe('/users');
	});

	test('delete another user goes back to the directory; deleting yourself logs out', async () => {
		const user = userOf('bo-token@example.com');
		const { router } = await setup({ primaryKey: user['id'] });

		button('Delete')!.click();
		await flushPromises();
		[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
			.find((b) => b.textContent?.trim() === 'Delete')!
			.click();
		await flushPromises();
		await flushPromises();

		expect(calls(fetch)).toContain(`DELETE /users/${user['id']}`);
		expect(router.currentRoute.value.fullPath).toBe('/users');
		expect(logout).not.toHaveBeenCalled();
	});

	test('deleting yourself logs out', async () => {
		await setup({ primaryKey: snapshot.users.admin.me['id'] as string });
		button('Delete')!.click();
		await flushPromises();
		[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
			.find((b) => b.textContent?.trim() === 'Delete')!
			.click();
		await vi.waitFor(() => expect(logout).toHaveBeenCalled());
		// No not-found page in between: its async navigation would mount after logout removed the module routes.
		expect(document.body.textContent).not.toContain('Page Not Found');
	});

	// Spec 029 (D-207.4): the Passkeys card follows the form, with the user, its provider and whether it is oneself.
	test('the Passkeys card follows the form, with the user id, its provider and not oneself', async () => {
		const other = userOf('bo-active@example.com');
		await setup({ primaryKey: other['id'] });
		const stub = document.querySelector<HTMLElement>('[data-testid="passkeys-stub"]')!;

		expect(stub.dataset).toMatchObject({ user: other['id'], provider: 'default', current: 'false' });
		// After the form cards, in the same column.
		expect(stub.parentElement!.classList.contains('user-item')).toBe(true);
	});

	// Spec 036 (D-220.1): the Sessions card comes right after the Passkeys card, outside the form card.
	test('the Sessions card follows the Passkeys card, with the user id and whether it is oneself', async () => {
		const other = userOf('bo-active@example.com');
		await setup({ primaryKey: other['id'] });
		const stub = document.querySelector<HTMLElement>('[data-testid="sessions-stub"]')!;

		expect(stub.dataset).toMatchObject({ user: other['id'], current: 'false' });
		expect(stub.previousElementSibling!.getAttribute('data-testid')).toBe('passkeys-stub');
	});

	test('on the own page the Sessions card gets isCurrentUser', async () => {
		await setup({ primaryKey: snapshot.users.admin.me['id'] as string });
		expect(document.querySelector<HTMLElement>('[data-testid="sessions-stub"]')!.dataset['current']).toBe('true');
	});

	// Spec 037 (D-221.2): the API Tokens card comes right after the Sessions card.
	test('the API Tokens card follows the Sessions card, with the user id, whether it is oneself and the name', async () => {
		const other = userOf('bo-active@example.com');
		await setup({ primaryKey: other['id'] });
		const stub = document.querySelector<HTMLElement>('[data-testid="tokens-stub"]')!;

		expect(stub.dataset).toMatchObject({ user: other['id'], current: 'false' });
		expect(stub.dataset['name']).toBeTruthy();
		expect(stub.previousElementSibling!.getAttribute('data-testid')).toBe('sessions-stub');
	});

	test('on the own page the API Tokens card gets isCurrentUser', async () => {
		await setup({ primaryKey: snapshot.users.admin.me['id'] as string });
		expect(document.querySelector<HTMLElement>('[data-testid="tokens-stub"]')!.dataset['current']).toBe('true');
	});

	// Owner 2026-12-05 (D-221.4): the DR static Token field only shows when the API has no named tokens (DR).
	test('the static Token field shows against a DR API (the probe 404s)', async () => {
		await setup({ primaryKey: userOf('bo-active@example.com')['id'] });

		expect(calls(fetch)).toContain('GET /backoffice/users/me/tokens');
		expect(labels()).toContain('Token');
	});

	test.each([['an existing user', () => userOf('bo-active@example.com')['id']], ['a new user', () => '+']])(
		'no static Token field when the API has named tokens (%s)',
		async (_, primaryKey) => {
			answers['GET /backoffice/users/me/tokens'] = [];
			await setup({ primaryKey: primaryKey() });

			expect(labels()).toContain('Email');
			expect(labels()).not.toContain('Token');
		},
	);

	// Backoffice (spec 038, D-222.3, recipe Q-56): the lockout notice above the form and its Unlock button.
	describe('lockout notice (spec 038)', () => {
		const user = () => userOf('bo-active@example.com');
		const unlockCall = () => `POST /backoffice/users/${user()['id']}/unlock`;
		const notice = () => document.querySelector<HTMLElement>('main .lockout-notice');
		const unlockButton = () =>
			[...(notice()?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Unlock')!;

		function locked(until: string | null, probe = true) {
			if (probe) answers['GET /backoffice/password-policies'] = [];
			answers[`GET /users/${user()['id']}`] = { ...user(), role: null, avatar: null, bo_locked_until: until };
		}

		const future = () => new Date(Date.now() + 3_600_000).toISOString();

		test('shown above the form card while the lock runs, with the end time and one Unlock button', async () => {
			locked(future());
			await setup({ primaryKey: user()['id'] });

			expect(notice()!.textContent).toContain('This account is temporarily locked after failed logins until');
			expect(notice()!.textContent).not.toContain('{date}');
			expect(notice()!.querySelectorAll('button')).toHaveLength(1);
			// Before the form in the page: a keyboard user reaches Unlock before the fields.
			const form = document.querySelector('main [data-field]')!;
			expect(notice()!.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(unlockButton().tabIndex).toBe(0);
		});

		test.each([
			['no lock', () => locked(null)],
			['a lock that has ended', () => locked(new Date(Date.now() - 1000).toISOString())],
			['the API is DR (the probe fails)', () => locked(future(), false)],
		])('hidden: %s', async (_name, arrange) => {
			arrange();
			await setup({ primaryKey: user()['id'] });

			expect(document.querySelector('main [data-field]')).not.toBeNull();
			expect(notice()).toBeNull();
		});

		test('hidden on the page of a new user', async () => {
			answers['GET /backoffice/password-policies'] = [];
			await setup({ primaryKey: '+' });
			expect(notice()).toBeNull();
		});

		test('Unlock asks first: Cancel closes the dialog and sends nothing', async () => {
			locked(future());
			await setup({ primaryKey: user()['id'] });

			unlockButton().click();
			await flushPromises();
			expect(dialog()!.textContent).toContain('Unlock this account?');
			expect(dialog()!.textContent).toContain('More failed logins lock the account again.');
			// Cancel comes first and takes the focus, like the Delete dialog.
			expect(document.activeElement).toBe(dialogButton('Cancel'));

			dialogButton('Cancel')!.click();
			await flushPromises();
			expect(dialog()).toBeNull();
			expect(calls(fetch).filter((c) => c === unlockCall())).toHaveLength(0);
			expect(notice()).not.toBeNull();
		});

		test('Unlock confirmed: one POST, loading meanwhile, then the notice is gone, a toast and the focus on the page title', async () => {
			locked(future());
			let release!: () => void;
			answers[unlockCall()] = () =>
				new Promise<Response>((resolve) => (release = () => resolve(new Response(null, { status: 204 }))));
			await setup({ primaryKey: user()['id'] });

			unlockButton().click();
			await flushPromises();
			dialogButton('Unlock')!.click();
			await flushPromises();
			expect(dialogButton('Unlock')!.disabled).toBe(true);
			dialogButton('Unlock')!.click();
			await flushPromises();

			release();
			await flushPromises();
			await flushPromises();

			expect(calls(fetch).filter((c) => c === unlockCall())).toHaveLength(1);
			expect(dialog()).toBeNull();
			expect(notice()).toBeNull();
			expect(useNotices().queue.value.map((n) => n.title)).toContain('Temporary lock removed');
			expect(document.activeElement).toBe(document.querySelector('main h1'));
		});

		test('Unlock refused: the dialog closes, the notice stays, an error toast, the button works again', async () => {
			locked(future());
			answers[unlockCall()] = () =>
				json({ errors: [{ message: 'no', extensions: { code: 'FORBIDDEN' } }] }, 403);
			await setup({ primaryKey: user()['id'] });

			unlockButton().click();
			await flushPromises();
			dialogButton('Unlock')!.click();
			await flushPromises();
			await flushPromises();

			expect(dialog()).toBeNull();
			expect(notice()).not.toBeNull();
			expect(unlockButton().disabled).toBe(false);
			expect(useNotices().queue.value.map((n) => n.type)).toContain('error');
		});
	});

	describe('suspended notice (D-223)', () => {
		const user = () => userOf('bo-suspended@example.com');
		const patchCall = () => `PATCH /users/${user()['id']}`;
		const notice = () => document.querySelector<HTMLElement>('main .suspended-notice');
		const activateButton = () =>
			[...(notice()?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Activate');

		test('shown above the form card for a suspended user, at both APIs, with one Activate button', async () => {
			// No password policies probe answer: the notice does not depend on it (Suspended is a DR status).
			await setup({ primaryKey: user()['id'] });

			expect(notice()!.textContent).toContain('This account is suspended');
			expect(notice()!.getAttribute('role')).toBe('alert');
			expect(notice()!.querySelectorAll('button')).toHaveLength(1);
			const form = document.querySelector('main [data-field]')!;
			expect(notice()!.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		});

		test.each([
			['an active user', () => userOf('bo-active@example.com')['id']],
			['a new user', () => '+'],
		])('hidden: %s', async (_name, pk) => {
			await setup({ primaryKey: pk() });
			expect(document.querySelector('main [data-field]')).not.toBeNull();
			expect(notice()).toBeNull();
		});

		test('no Activate button when the Status field cannot be edited', async () => {
			await setup({ primaryKey: user()['id'] }, () => {
				const status = useFieldsStore().getField('directus_users', 'status')!;
				status.meta = { ...status.meta!, readonly: true };
			});

			expect(notice()).not.toBeNull();
			expect(activateButton()).toBeUndefined();
		});

		test('Activate asks first: Cancel closes the dialog and sends nothing', async () => {
			await setup({ primaryKey: user()['id'] });

			activateButton()!.click();
			await flushPromises();
			expect(dialog()!.textContent).toContain('Activate this account?');
			expect(dialog()!.textContent).toContain('The status changes from Suspended to Active');
			expect(document.activeElement).toBe(dialogButton('Cancel'));

			dialogButton('Cancel')!.click();
			await flushPromises();
			expect(dialog()).toBeNull();
			expect(calls(fetch).some((c) => c.startsWith('PATCH '))).toBe(false);
			expect(notice()).not.toBeNull();
		});

		test('Activate confirmed: one PATCH of the status, then the notice is gone, a toast and the focus on the page title', async () => {
			let release!: () => void;
			answers[patchCall()] = () =>
				new Promise<Response>(
					(resolve) => (release = () => resolve(json({ data: { ...user(), status: 'active' } }))),
				);
			await setup({ primaryKey: user()['id'] });

			activateButton()!.click();
			await flushPromises();
			dialogButton('Activate')!.click();
			await flushPromises();
			expect(dialogButton('Activate')!.disabled).toBe(true);
			release();
			await flushPromises();
			await flushPromises();

			const patches = (fetch as unknown as { mock: { calls: [RequestInfo, RequestInit?][] } }).mock.calls.filter(
				([input, init]) => init?.method === 'PATCH' && String(input).includes(`/users/${user()['id']}`),
			);
			expect(patches).toHaveLength(1);
			expect(JSON.parse(String(patches[0]![1]!.body))).toEqual({ status: 'active' });
			expect(dialog()).toBeNull();
			expect(notice()).toBeNull();
			expect(document.querySelector('.role-badge')!.className).toContain('active');
			expect(useNotices().queue.value.map((n) => n.title)).toContain('Account activated');
			expect(document.activeElement).toBe(document.querySelector('main h1'));
		});

		test('Activate refused: the dialog closes, the notice stays and an error toast shows', async () => {
			answers[patchCall()] = () => json({ errors: [{ message: 'no', extensions: { code: 'FORBIDDEN' } }] }, 403);
			await setup({ primaryKey: user()['id'] });

			activateButton()!.click();
			await flushPromises();
			dialogButton('Activate')!.click();
			await flushPromises();
			await flushPromises();

			expect(dialog()).toBeNull();
			expect(notice()).not.toBeNull();
			expect(activateButton()!.disabled).toBe(false);
			expect(useNotices().queue.value.map((n) => n.type)).toContain('error');
		});
	});

	test('the provider of an SSO user is passed (the card hides itself for it)', async () => {
		await setup({ primaryKey: userOf('bo-sso@example.com')['id'] });
		expect(document.querySelector<HTMLElement>('[data-testid="passkeys-stub"]')!.dataset['provider']).toBe('oidc');
	});

	test('a missing user shows the module not-found page', async () => {
		await setup({ primaryKey: 'not-there' });
		expect(document.body.textContent).toContain('Page Not Found');
	});
});
