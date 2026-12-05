// Backoffice (spec 037, T041, T048, T051, contracts/web.md, design-system Q-55): the API Tokens card in chromium with
// use-tokens mocked: visibility, the two-line name cell, empty values, loading, error with retry, the limit, the create
// dialog (expiry choices, custom date, validation), the one-time value dialog (copy, persistent, focus), rename and
// delete (errors, a token that is gone), the admin branch, keyboard, axe in light and dark.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetNotices, useNotices } from '../../../composables/use-notices.ts';
import type { ApiToken } from '../../../composables/use-tokens.ts';
import { i18n } from '../../../lang/index.ts';
import '../../../styles/index.css';
import { useUserStore } from '../../../stores/user.ts';
import type { AppUser } from '../../../types/user.ts';
import UserTokens from './UserTokens.vue';

// Built from parts: a literal token value reads as a leaked key to gitleaks.
const VALUE = ['bo', 'one-time-value-of-the-new-token'].join('_');

const state = vi.hoisted(() => ({ api: undefined as any, rows: [] as ApiToken[], available: true }));

vi.mock('../../../composables/use-tokens.ts', async (original) => {
	const actual = await original<typeof import('../../../composables/use-tokens.ts')>();
	const { ref } = await import('vue');

	return {
		...actual,
		useTokens: vi.fn(() => {
			const tokens = ref<ApiToken[]>([]);
			const available = ref(false);

			state.api = {
				tokens,
				loading: ref(false),
				error: ref<unknown>(null),
				available,
				load: vi.fn(async () => {
					tokens.value = state.rows;
					available.value = state.available;
				}),
				create: vi.fn(async (name: string, expires: string | null) => {
					const created = { ...apiToken('new', { name, expires }), token: VALUE };
					const { token: _value, ...row } = created;
					tokens.value = [row, ...tokens.value];
					return created;
				}),
				rename: vi.fn(async (id: string, name: string) => {
					tokens.value = tokens.value.map((t) => (t.id === id ? { ...t, name } : t));
				}),
				remove: vi.fn(async (id: string) => {
					tokens.value = tokens.value.filter((t) => t.id !== id);
				}),
			};

			return state.api;
		}),
	};
});

function apiToken(id: string, extra: Partial<ApiToken> = {}): ApiToken {
	return {
		id,
		name: `Token ${id}`,
		hint: 'x7Qe',
		expires: new Date(Date.now() + 30 * 86_400_000).toISOString(),
		date_created: new Date(Date.now() - 3_600_000).toISOString(),
		last_used: new Date(Date.now() - 60_000).toISOString(),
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
		apiToken('a', { name: 'Nightly backup' }),
		apiToken('b', { name: 'CI', expires: null, last_used: null }),
		apiToken('c', { name: 'Old script', expires: new Date(Date.now() - 86_400_000).toISOString() }),
	];
	useUserStore().currentUser = { id: 'me', admin_access: false } as unknown as AppUser;
});

function mountCard(props: Partial<{ userId: string; isCurrentUser: boolean; userName: string }> = {}) {
	return mount(UserTokens, {
		props: { userId: 'me', isCurrentUser: true, ...props },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
}

const card = () => document.querySelector<HTMLElement>('[data-testid="user-tokens"]');
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const rows = () => [...card()!.querySelectorAll('tbody tr')];
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]');
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];

const buttonIn = (root: ParentNode | null, text: string) =>
	// An icon button's text starts with the Material Symbols ligature ("add"): match the end.
	[...(root?.querySelectorAll('button') ?? [])].find((el) => el.textContent?.trim().endsWith(text));
const createButton = () => buttonIn(card(), 'Create Token')!;
const submitButton = () => [...dialog()!.querySelectorAll('button')].at(-1)!;

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

const settle = async () => {
	await flushPromises();
	// Reka moves the focus after its close animation.
	await new Promise((resolve) => setTimeout(resolve, 50));
};

async function openCreate(name: string | null = 'Deploy') {
	createButton().click();
	await flushPromises();
	if (name) await userEvent.type(dialog()!.querySelector<HTMLInputElement>('input[name="token-name"]')!, name);
}

async function pickExpiry(text: string) {
	await userEvent.click(dialog()!.querySelector<HTMLButtonElement>('button[role="combobox"]')!);
	await vi.waitFor(() => expect(listbox()).not.toBeNull());
	await userEvent.click(options().find((o) => o.textContent!.includes(text))!);
	await vi.waitFor(() => expect(listbox()).toBeNull());
}

const iso = (date: Date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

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

describe('own tokens (US1)', () => {
	test.each(['light', 'dark'])(
		'title, caption, columns, the two-line name cell, empty values; axe (%s)',
		async (theme) => {
			if (theme === 'dark') document.documentElement.classList.add('dark');
			mountCard();
			await flushPromises();

			expect(card()!.querySelector('h3')!.textContent).toContain('API Tokens');
			expect(card()!.textContent).toContain('Named tokens for scripts and integrations.');
			expect(card()!.querySelector('caption')!.textContent).toContain('API Tokens');
			// A header's text ends with the sort icon ligature: match the start.
			const headers = [...card()!.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
			for (const label of ['Name', 'Created', 'Last Used', 'Expires'])
				expect(headers.some((h) => h.startsWith(label))).toBe(true);

			const [nightly, ci, old] = rows();
			expect(nightly!.textContent).toContain('Nightly backup');
			expect(nightly!.textContent).toContain('…x7Qe');
			expect(nightly!.querySelector('[title="Nightly backup"]')).not.toBeNull();
			expect(nightly!.textContent).not.toContain('Expired');
			expect(nightly!.textContent).toMatch(/minute ago/);
			expect(ci!.textContent).toContain('Never used');
			expect(ci!.textContent).toContain('No expiry');
			expect(old!.textContent).toContain('Expired');
			expect(nightly!.querySelector('button[aria-label="Token actions: Nightly backup"]')).not.toBeNull();

			expect(await seriousViolations(card()!)).toEqual([]);
		},
	);

	test('empty state', async () => {
		state.rows = [];
		mountCard();
		await flushPromises();

		expect(card()!.textContent).toContain('No API tokens');
		expect(card()!.textContent).toContain('Create one for each script or integration.');
	});

	test('loading, then an error with a retry button that loads again', async () => {
		mountCard();
		await flushPromises();

		state.api.tokens.value = [];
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

	test('20 tokens: the create button is disabled and described by the limit line', async () => {
		state.rows = Array.from({ length: 20 }, (_, i) => apiToken(`t${i}`));
		mountCard();
		await flushPromises();

		const button = createButton();
		expect(button.disabled).toBe(true);
		const limit = document.getElementById(button.getAttribute('aria-describedby')!);
		expect(limit!.textContent).toContain('A user can have at most 20 tokens.');
	});
});

describe('create (US1)', () => {
	test('90 days is preselected with its date; an empty name sends nothing; N days sends about now + N days', async () => {
		mountCard();
		await flushPromises();
		await openCreate(null);

		expect(dialog()!.textContent).toContain('90 days');
		expect(dialog()!.textContent).toContain('Expires on');
		expect(await seriousViolations(dialog()!)).toEqual([]);

		submitButton().click();
		await flushPromises();
		expect(state.api.create).not.toHaveBeenCalled();
		expect(dialog()!.querySelector('input[name="token-name"]')!.getAttribute('aria-invalid')).toBe('true');

		await userEvent.type(dialog()!.querySelector<HTMLInputElement>('input[name="token-name"]')!, 'Deploy');
		await pickExpiry('7 days');
		submitButton().click();
		await flushPromises();

		const [name, expires] = state.api.create.mock.calls[0]!;
		expect(name).toBe('Deploy');
		expect(Math.abs(Date.parse(expires) - (Date.now() + 7 * 86_400_000))).toBeLessThan(60_000);
	});

	test('No expiry shows its warning and sends null', async () => {
		mountCard();
		await flushPromises();
		await openCreate();
		await pickExpiry('No expiry');

		expect(dialog()!.textContent).toContain('A token without expiry works until it is deleted.');
		submitButton().click();
		await flushPromises();
		expect(state.api.create).toHaveBeenCalledWith('Deploy', null);
	});

	test('Custom date: empty or past is an error linked to the field; a future day sends its end in local time', async () => {
		mountCard();
		await flushPromises();
		await openCreate();
		await pickExpiry('Custom date');

		const group = dialog()!.querySelector<HTMLElement>('[role="group"]')!;
		expect(group.textContent).toContain('Expiry date');

		submitButton().click();
		await flushPromises();
		expect(state.api.create).not.toHaveBeenCalled();
		const error = document.getElementById(group.getAttribute('aria-describedby')!);
		expect(error!.textContent).toContain('Pick a date in the future.');

		const cell = (date: Date) => group.querySelector<HTMLElement>(`[data-value="${iso(date)}"]`);
		const yesterday = new Date(Date.now() - 86_400_000);

		if (cell(yesterday)) {
			await userEvent.click(cell(yesterday)!);
			submitButton().click();
			await flushPromises();
			expect(state.api.create).not.toHaveBeenCalled();
		}

		const later = new Date(Date.now() + 2 * 86_400_000);
		await userEvent.click(cell(later)!);
		submitButton().click();
		await flushPromises();

		expect(state.api.create).toHaveBeenCalledWith('Deploy', new Date(`${iso(later)}T23:59:59`).toISOString());
	});

	test('the value shows once: warning, read-only field, Copy; outside click keeps it; Done clears it and refocuses', async () => {
		const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
		mountCard();
		await flushPromises();
		await openCreate();
		submitButton().click();
		await flushPromises();

		expect(dialog()!.textContent).toContain('Token created');
		expect(dialog()!.textContent).toContain('Copy this token now. You will not be able to see it again.');
		const field = dialog()!.querySelector<HTMLInputElement>('input[aria-label="Token"]')!;
		expect(field.value).toBe(VALUE);
		expect(field.readOnly).toBe(true);
		expect(await seriousViolations(dialog()!)).toEqual([]);

		buttonIn(dialog(), 'Copy')!.click();
		await flushPromises();
		expect(writeText).toHaveBeenCalledWith(VALUE);
		expect(useNotices().queue.value.map((n) => n.title)).toContain('Token copied');

		await userEvent.click(document.body, { position: { x: 5, y: 5 } });
		await settle();
		expect(dialog()).not.toBeNull();

		buttonIn(dialog(), 'Done')!.click();
		await settle();
		expect(dialog()).toBeNull();
		expect(document.body.innerHTML).not.toContain(VALUE);
		expect(document.activeElement).toBe(createButton());
	});

	test('Escape also closes the value dialog; an API error stays in the create dialog', async () => {
		mountCard();
		await flushPromises();
		await openCreate();

		state.api.create.mockRejectedValueOnce({ errors: [{ message: 'x', extensions: { code: 'INVALID_PAYLOAD' } }] });
		submitButton().click();
		await flushPromises();
		expect(dialog()!.querySelector('[role="alert"]')).not.toBeNull();

		submitButton().click();
		await flushPromises();
		expect(dialog()!.textContent).toContain('Token created');

		await userEvent.keyboard('{Escape}');
		await settle();
		expect(dialog()).toBeNull();
		expect(document.body.innerHTML).not.toContain(VALUE);
	});
});

describe('rename and delete (US2)', () => {
	test('rename by keyboard: the menu, the old name prefilled, the row renamed, focus back on the trigger', async () => {
		mountCard();
		await flushPromises();

		const trigger = card()!.querySelector<HTMLButtonElement>('button[aria-label="Token actions: Nightly backup"]')!;
		trigger.focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
		const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((i) => i.textContent?.trim());
		expect(items.some((i) => i?.endsWith('Rename token'))).toBe(true);
		expect(items.some((i) => i?.endsWith('Delete'))).toBe(true);
		await userEvent.keyboard('{Enter}');
		await flushPromises();

		const input = dialog()!.querySelector<HTMLInputElement>('input[name="token-rename"]')!;
		expect(input.value).toBe('Nightly backup');
		await userEvent.clear(input);
		await userEvent.type(input, 'Nightly backup v2{Enter}');
		await settle();

		expect(state.api.rename).toHaveBeenCalledWith('a', 'Nightly backup v2');
		expect(dialog()).toBeNull();
		expect(rows()[0]!.textContent).toContain('Nightly backup v2');
		expect(document.activeElement).toBe(trigger);
	});

	test('delete: the name in the dialog, Cancel sends nothing, confirm removes the row; focus on the header button', async () => {
		mountCard();
		await flushPromises();

		card()!.querySelector<HTMLButtonElement>('button[aria-label="Token actions: CI"]')!.click();
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click();
		await flushPromises();

		expect(dialog()!.textContent).toContain('Delete this token?');
		expect(dialog()!.textContent).toContain('Anything still using "CI" will be refused.');
		const actions = [...dialog()!.querySelectorAll('button')].map((b) => b.textContent?.trim());
		expect(actions.indexOf('Cancel')).toBeLessThan(actions.length - 1);
		expect(await seriousViolations(dialog()!)).toEqual([]);

		buttonIn(dialog(), 'Cancel')!.click();
		await settle();
		expect(state.api.remove).not.toHaveBeenCalled();

		card()!.querySelector<HTMLButtonElement>('button[aria-label="Token actions: CI"]')!.click();
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click();
		await flushPromises();
		submitButton().click();
		await settle();

		expect(state.api.remove).toHaveBeenCalledWith('b');
		expect(rows()).toHaveLength(2);
		expect(document.activeElement).toBe(createButton());
	});

	test('an API error shows in the dialog; a token that is gone closes it with an info notice', async () => {
		mountCard();
		await flushPromises();

		state.api.remove.mockRejectedValueOnce({
			errors: [{ message: 'x', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
		});
		card()!.querySelector<HTMLButtonElement>('button[aria-label="Token actions: CI"]')!.click();
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull());
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click();
		await flushPromises();
		submitButton().click();
		await flushPromises();
		expect(dialog()!.querySelector('[role="alert"]')).not.toBeNull();

		const { TokenGoneError } = await import('../../../composables/use-tokens.ts');
		state.api.remove.mockRejectedValueOnce(new TokenGoneError());
		submitButton().click();
		await settle();

		expect(dialog()).toBeNull();
		expect(useNotices().queue.value.map((n) => [n.title, n.type])).toContainEqual([
			'That token no longer exists.',
			'info',
		]);
	});
});

describe('another user, admin (US3)', () => {
	beforeEach(() => {
		useUserStore().currentUser = { id: 'me', admin_access: true } as unknown as AppUser;
	});

	test.each(['light', 'dark'])('a delete button per row, no rename, the "acts as" lines; axe (%s)', async (theme) => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
		mountCard({ userId: 'other', isCurrentUser: false, userName: 'Service Account' });
		await flushPromises();

		expect(state.api.load).toHaveBeenCalled();
		expect(card()!.querySelectorAll('tbody button[aria-label^="Delete token: "]')).toHaveLength(3);
		expect(card()!.querySelector('button[aria-label^="Token actions"]')).toBeNull();

		card()!.querySelector<HTMLButtonElement>('button[aria-label="Delete token: CI"]')!.click();
		await flushPromises();
		expect(dialog()!.textContent).toContain('This token acts as Service Account.');
		expect(await seriousViolations(dialog()!)).toEqual([]);
		buttonIn(dialog(), 'Cancel')!.click();
		await settle();

		await openCreate();
		submitButton().click();
		await flushPromises();
		expect(dialog()!.textContent).toContain('This token acts as Service Account.');
		expect(await seriousViolations(dialog()!)).toEqual([]);
	});

	test('on the own page an admin gets the own-page card', async () => {
		mountCard();
		await flushPromises();

		expect(card()!.querySelector('button[aria-label="Token actions: CI"]')).not.toBeNull();
	});
});
