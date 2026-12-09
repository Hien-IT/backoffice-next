// Spec 018 US6 (T090; FR-070, recipe Q-38): the header bell shows the unread count of the notifications store (hidden at
// 0, the button stays usable), names the count in its aria-label, announces a changed count in a polite live region and
// opens the notifications panel popover (owner 2026-10-21, D-132; its "View all" opens the drawer).
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';
import { emitter, Events } from '../events.ts';
import { useAppStore } from '../stores/app.ts';
import { useNotificationsStore } from '../stores/notifications.ts';
import { mountLayout } from '../test-utils/layout.ts';
import NotificationsBell from './NotificationsBell.vue';

// The panel content is NotificationsPanel.test.ts; here only that the bell opens it.
vi.mock('../components/NotificationsPanel.vue', async () => {
	const { h } = await import('vue');
	return { default: { render: () => h('button', { type: 'button' }, 'View all') } };
});

enableAutoUnmount(afterEach);

const bell = () => document.querySelector<HTMLButtonElement>('button')!;
const badge = () => document.querySelector('[data-testid="notifications-badge"]');
const live = () => document.querySelector('[aria-live="polite"]')!;

test('badge from the store, hidden at 0, aria-label with the count, live region on change, click opens the panel', async () => {
	await mountLayout(NotificationsBell, { beforeMount: () => void (useNotificationsStore().unread = 3) });

	expect(badge()!.textContent!.trim()).toBe('3');
	expect(badge()!.getAttribute('aria-hidden')).toBe('true');
	expect(bell().getAttribute('aria-label')).toBe('Notifications, 3 unread');
	// Not announced on load.
	expect(live().textContent).toBe('');
	expect(live().classList).toContain('sr-only');

	useNotificationsStore().unread = 2;
	await nextTick();
	expect(badge()!.textContent!.trim()).toBe('2');
	expect(live().textContent).toBe('Notifications, 2 unread');

	useNotificationsStore().unread = 0;
	await nextTick();
	expect(badge()).toBeNull();
	expect(bell().disabled).toBe(false);
	expect(bell().getAttribute('aria-label')).toBe('Notifications, 0 unread');

	bell().click();
	await vi.waitFor(() => expect(bell().getAttribute('aria-expanded')).toBe('true'));
	expect(bell().getAttribute('aria-haspopup')).toBe('dialog');
	expect(useAppStore().notificationsDrawerOpen).toBe(false);
});

test('more than 99 shows 99+, the label keeps the number', async () => {
	await mountLayout(NotificationsBell, { beforeMount: () => void (useNotificationsStore().unread = 120) });

	expect(badge()!.textContent!.trim()).toBe('99+');
	expect(bell().getAttribute('aria-label')).toBe('Notifications, 120 unread');
});

// D-116 (owner 2026-10-18, revised 2026-12-09): the count is recounted when the tab is used again (at most once a
// minute) and every minute while it is in use; the timer stops while the tab is idle.
test('the unread count is recounted when the tab is used again, throttled', async () => {
	let refresh!: ReturnType<typeof vi.spyOn>;
	await mountLayout(NotificationsBell, {
		beforeMount: () => {
			refresh = vi.spyOn(useNotificationsStore(), 'refreshUnreadCount').mockResolvedValue();
		},
	});

	emitter.emit(Events.tabActive);
	emitter.emit(Events.tabActive);
	expect(refresh).toHaveBeenCalledTimes(1);
});

test('the unread count is recounted every minute, not while the tab is idle, not after unmount', async () => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
	let refresh!: ReturnType<typeof vi.spyOn>;
	const { wrapper } = await mountLayout(NotificationsBell, {
		beforeMount: () => {
			refresh = vi.spyOn(useNotificationsStore(), 'refreshUnreadCount').mockResolvedValue();
		},
	});

	vi.advanceTimersByTime(59_000);
	expect(refresh).toHaveBeenCalledTimes(0);
	vi.advanceTimersByTime(61_000);
	expect(refresh).toHaveBeenCalledTimes(2);

	emitter.emit(Events.tabIdle);
	vi.advanceTimersByTime(180_000);
	expect(refresh).toHaveBeenCalledTimes(2);

	// Used again: one recount now, then the timer runs again.
	emitter.emit(Events.tabActive);
	expect(refresh).toHaveBeenCalledTimes(3);
	vi.advanceTimersByTime(60_000);
	expect(refresh).toHaveBeenCalledTimes(4);

	wrapper.unmount();
	emitter.emit(Events.tabActive);
	vi.advanceTimersByTime(120_000);
	expect(refresh).toHaveBeenCalledTimes(4);

	vi.useRealTimers();
});

// An ended session makes the recount fail (401); that is no unhandled rejection (the auth refresh signs out).
test('a failed recount is swallowed', async () => {
	let refresh!: ReturnType<typeof vi.spyOn>;
	await mountLayout(NotificationsBell, {
		beforeMount: () => {
			refresh = vi.spyOn(useNotificationsStore(), 'refreshUnreadCount').mockRejectedValue({ errors: [] });
		},
	});
	const unhandled = vi.fn();
	process.on('unhandledRejection', unhandled);

	emitter.emit(Events.tabActive);
	await new Promise((resolve) => setTimeout(resolve));
	expect(refresh).toHaveBeenCalledTimes(1);
	expect(unhandled).not.toHaveBeenCalled();

	process.off('unhandledRejection', unhandled);
});
