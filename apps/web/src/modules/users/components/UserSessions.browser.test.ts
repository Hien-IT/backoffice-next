// Backoffice (spec 036, T031, T039, T042, contracts/web.md, design-system Q-54): the Sessions card in chromium with
// use-sessions mocked: visibility, the two-line device cell, chips, unknown values, loading, error with retry, a long
// list, sign out one session (Cancel first, errors, a session that is gone, focus), sign out all other sessions, the
// admin branch, keyboard, axe in light and dark.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetNotices, useNotices } from '../../../composables/use-notices.ts';
import type { Session } from '../../../composables/use-sessions.ts';
import { i18n } from '../../../lang/index.ts';
import '../../../styles/index.css';
import { useUserStore } from '../../../stores/user.ts';
import type { AppUser } from '../../../types/user.ts';
import UserSessions from './UserSessions.vue';

const state = vi.hoisted(() => ({ api: undefined as any, rows: [] as Session[], available: true }));

vi.mock('../../../composables/use-sessions.ts', async (original) => {
	const actual = await original<typeof import('../../../composables/use-sessions.ts')>();
	const { ref } = await import('vue');

	return {
		...actual,
		useSessions: vi.fn(() => {
			const sessions = ref<Session[]>([]);
			const available = ref(false);

			state.api = {
				sessions,
				loading: ref(false),
				error: ref<unknown>(null),
				available,
				load: vi.fn(async () => {
					sessions.value = state.rows;
					available.value = state.available;
				}),
				revoke: vi.fn(async (id: string) => {
					sessions.value = sessions.value.filter((s) => s.id !== id);
				}),
				revokeOthers: vi.fn(async () => {
					sessions.value = sessions.value.filter((s) => s.current);
				}),
			};

			return state.api;
		}),
	};
});

const CHROME_MAC =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FIREFOX_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

function session(id: string, extra: Partial<Session> = {}): Session {
	return {
		id,
		ip: '10.0.0.1',
		user_agent: CHROME_MAC,
		origin: 'https://admin.example.com',
		expires: new Date(Date.now() + 7 * 86_400_000).toISOString(),
		date_created: new Date(Date.now() - 3_600_000).toISOString(),
		last_used: new Date(Date.now() - 60_000).toISOString(),
		passkey: false,
		current: false,
		...extra,
	};
}

enableAutoUnmount(afterEach);

afterEach(() => document.documentElement.classList.remove('dark'));

beforeEach(() => {
	setActivePinia(createPinia());
	resetNotices();
	state.available = true;
	state.rows = [
		session('a', { current: true }),
		session('b', { user_agent: FIREFOX_WIN, ip: '10.0.0.2', origin: null, passkey: true }),
	];
	useUserStore().currentUser = { id: 'me', admin_access: false } as unknown as AppUser;
});

function mountCard(props: Partial<{ userId: string; isCurrentUser: boolean }> = {}) {
	return mount(UserSessions, {
		props: { userId: 'me', isCurrentUser: true, ...props },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
}

const card = () => document.querySelector<HTMLElement>('[data-testid="user-sessions"]');
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const rows = () => [...card()!.querySelectorAll('tbody tr')];

const buttonIn = (root: ParentNode | null, text: string) =>
	// An icon button's text starts with the Material Symbols ligature ("logout"): match the end.
	[...(root?.querySelectorAll('button') ?? [])].find((el) => el.textContent?.trim().endsWith(text));

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

const settle = async () => {
	await flushPromises();
	// Reka moves the focus after its close animation.
	await new Promise((resolve) => setTimeout(resolve, 50));
};

describe('visibility', () => {
	test('a 404 (the API is DR) renders nothing', async () => {
		state.available = false;
		mountCard();
		await flushPromises();

		expect(state.api.load).toHaveBeenCalled();
		expect(card()).toBeNull();
	});

	test('a non-admin on another user page: no request, no card', async () => {
		mountCard({ userId: 'other', isCurrentUser: false });
		await flushPromises();

		expect(state.api.load).not.toHaveBeenCalled();
		expect(card()).toBeNull();
	});
});

describe('own sessions (US1)', () => {
	test.each(['light', 'dark'])(
		'title, caption, columns, the two-line device cell and chips; axe (%s)',
		async (theme) => {
			if (theme === 'dark') document.documentElement.classList.add('dark');
			mountCard();
			await flushPromises();

			expect(card()!.querySelector('h3')!.textContent).toContain('Sessions');
			expect(card()!.textContent).toContain('Devices currently signed in to this account.');
			expect(card()!.querySelector('caption')!.textContent).toContain('Sessions');
			// A header's text ends with the sort icon ligature: match the start.
			const headers = [...card()!.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
			for (const label of ['Device', 'Signed In', 'Last Used', 'Expires'])
				expect(headers.some((h) => h.startsWith(label))).toBe(true);

			const [current, other] = rows();
			expect(current!.textContent).toContain('Chrome · macOS');
			expect(current!.textContent).toContain('This device');
			expect(current!.querySelector(`[title="${CHROME_MAC}"]`)).not.toBeNull();
			expect(current!.textContent).toContain('10.0.0.1 · https://admin.example.com');
			expect(current!.querySelector('button')).toBeNull();

			expect(other!.textContent).toContain('Firefox · Windows');
			expect(other!.textContent).toContain('Passkey');
			expect(other!.textContent).not.toContain('This device');
			expect(other!.textContent).toContain('10.0.0.2');
			expect(other!.querySelector('button[aria-label="Sign out session: Firefox · Windows"]')).not.toBeNull();

			// Relative times with the full date in the title.
			expect(other!.textContent).toMatch(/hour ago/);
			expect(other!.querySelector('span[title]')).not.toBeNull();

			expect(await seriousViolations(card()!)).toEqual([]);
		},
	);

	test('empty values read Unknown', async () => {
		state.rows = [
			session('a', { current: true }),
			session('dr', { user_agent: null, ip: null, origin: null, date_created: null, last_used: null }),
		];
		mountCard();
		await flushPromises();

		const dr = rows()[1]!;
		expect(dr.textContent).toContain('Unknown');
		expect(dr.querySelector('button[aria-label="Sign out session: Unknown"]')).not.toBeNull();
	});

	test('loading, then an error with a retry button that loads again', async () => {
		mountCard();
		await flushPromises();

		state.api.sessions.value = [];
		state.api.loading.value = true;
		await flushPromises();
		expect(card()!.textContent).toContain('Loading');

		state.api.loading.value = false;
		state.api.error.value = { errors: [{ message: 'x', extensions: { code: 'INTERNAL_SERVER_ERROR' } }] };
		await flushPromises();
		expect(card()!.querySelector('[role="alert"]')).not.toBeNull();

		state.api.load.mockClear();
		buttonIn(card(), 'Try again')!.click();
		expect(state.api.load).toHaveBeenCalledOnce();
	});

	test('20 sessions show without paging; the card does not overflow its column', async () => {
		state.rows = [session('a', { current: true }), ...Array.from({ length: 19 }, (_, i) => session(`s${i}`))];
		const host = document.createElement('div');
		host.style.width = '47.375rem';
		document.body.append(host);

		mount(UserSessions, { props: { userId: 'me', isCurrentUser: true }, global: { plugins: [i18n] }, attachTo: host });
		await flushPromises();

		expect(rows()).toHaveLength(20);
		expect(card()!.scrollWidth).toBeLessThanOrEqual(card()!.clientWidth + 1);
		host.remove();
	});
});

describe('sign out (US2)', () => {
	test('one session: Cancel first and sends nothing; confirm removes the row; focus goes to the header button', async () => {
		mountCard();
		await flushPromises();

		const trigger = card()!.querySelector<HTMLButtonElement>('button[aria-label^="Sign out session"]')!;
		trigger.focus();
		await userEvent.keyboard('{Enter}');
		await flushPromises();

		expect(dialog()!.textContent).toContain('Sign out this session?');
		expect(dialog()!.textContent).toContain('Firefox · Windows · 10.0.0.2');
		const actions = [...dialog()!.querySelectorAll('button')].map((b) => b.textContent?.trim());
		expect(actions.indexOf('Cancel')).toBeLessThan(actions.findIndex((a) => a?.endsWith('Sign out session')));
		expect(await seriousViolations(dialog()!)).toEqual([]);

		await userEvent.keyboard('{Escape}');
		await settle();
		expect(dialog()).toBeNull();
		expect(state.api.revoke).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(trigger);

		trigger.click();
		await flushPromises();
		buttonIn(dialog(), 'Cancel')!.click();
		await settle();
		expect(state.api.revoke).not.toHaveBeenCalled();

		trigger.click();
		await flushPromises();
		[...dialog()!.querySelectorAll('button')].at(-1)!.click();
		await settle();

		expect(state.api.revoke).toHaveBeenCalledWith('b');
		expect(dialog()).toBeNull();
		expect(rows()).toHaveLength(1);
		// The row is gone and no other session is left: the header button is disabled, the title takes the focus.
		expect(document.activeElement).toBe(card()!.querySelector('h3'));
	});

	test('the row gone with other sessions left: focus on the header button', async () => {
		state.rows = [session('a', { current: true }), session('b'), session('c')];
		mountCard();
		await flushPromises();

		card()!.querySelector<HTMLButtonElement>('button[aria-label^="Sign out session"]')!.click();
		await flushPromises();
		[...dialog()!.querySelectorAll('button')].at(-1)!.click();
		await settle();

		expect(document.activeElement).toBe(buttonIn(card(), 'Sign out all other sessions'));
	});

	test('an API error shows in the dialog; a session that is gone closes it with an info notice', async () => {
		mountCard();
		await flushPromises();

		state.api.revoke.mockRejectedValueOnce({
			errors: [{ message: 'x', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
		});
		card()!.querySelector<HTMLButtonElement>('button[aria-label^="Sign out session"]')!.click();
		await flushPromises();
		[...dialog()!.querySelectorAll('button')].at(-1)!.click();
		await flushPromises();
		expect(dialog()!.querySelector('[role="alert"]')).not.toBeNull();

		const { SessionGoneError } = await import('../../../composables/use-sessions.ts');
		state.api.revoke.mockRejectedValueOnce(new SessionGoneError());
		[...dialog()!.querySelectorAll('button')].at(-1)!.click();
		await settle();

		expect(dialog()).toBeNull();
		expect(useNotices().queue.value.map((n) => [n.title, n.type])).toContainEqual([
			'That session no longer exists.',
			'info',
		]);
	});

	test('all other sessions: disabled with none, the count in the dialog, keyboard only', async () => {
		state.rows = [session('a', { current: true })];
		const only = mountCard();
		await flushPromises();
		expect(buttonIn(card(), 'Sign out all other sessions')!.disabled).toBe(true);
		only.unmount();

		state.rows = [session('a', { current: true }), session('b'), session('c')];
		mountCard();
		await flushPromises();

		const header = buttonIn(card(), 'Sign out all other sessions')!;
		header.focus();
		await userEvent.keyboard('{Enter}');
		await flushPromises();
		expect(dialog()!.textContent).toContain('2 other session(s) will be signed out.');

		await userEvent.keyboard('{Escape}');
		await settle();
		expect(document.activeElement).toBe(header);

		header.click();
		await flushPromises();
		[...dialog()!.querySelectorAll('button')].at(-1)!.click();
		await settle();

		expect(state.api.revokeOthers).toHaveBeenCalledOnce();
		expect(rows()).toHaveLength(1);
		expect(document.activeElement).toBe(card()!.querySelector('h3'));
	});
});

describe('another user, admin (US3)', () => {
	beforeEach(() => {
		useUserStore().currentUser = { id: 'me', admin_access: true } as unknown as AppUser;
	});

	test.each(['light', 'dark'])('every row has a button, no "This device", the admin texts; axe (%s)', async (theme) => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
		state.rows = [session('x', { current: true }), session('y')];
		mountCard({ userId: 'other', isCurrentUser: false });
		await flushPromises();

		expect(state.api.load).toHaveBeenCalled();
		expect(card()!.textContent).not.toContain('This device');
		expect(card()!.querySelectorAll('tbody button[aria-label^="Sign out session"]')).toHaveLength(2);

		card()!.querySelector<HTMLButtonElement>('tbody button')!.click();
		await flushPromises();
		expect(dialog()!.textContent).toContain('This user will have to sign in again on that device.');
		expect(await seriousViolations(dialog()!)).toEqual([]);
		buttonIn(dialog(), 'Cancel')!.click();
		await settle();

		buttonIn(card(), 'Sign out all sessions')!.click();
		await flushPromises();
		expect(dialog()!.textContent).toContain('2 session(s) of this user will be signed out.');
	});

	test('empty state; the header button is disabled', async () => {
		state.rows = [];
		mountCard({ userId: 'other', isCurrentUser: false });
		await flushPromises();

		expect(card()!.textContent).toContain('No active sessions');
		expect(buttonIn(card(), 'Sign out all sessions')!.disabled).toBe(true);
	});

	test('on the own page an admin gets the own-page card', async () => {
		mountCard();
		await flushPromises();

		expect(card()!.textContent).toContain('This device');
		expect(buttonIn(card(), 'Sign out all other sessions')).toBeDefined();
	});
});
