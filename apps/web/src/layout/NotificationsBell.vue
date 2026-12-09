<!-- Ported from directus/app/src/views/private/components/module-bar-avatar.vue -->
<script setup lang="ts">
// Backoffice (spec 018 FR-070, recipe Q-38): the notifications button of module-bar-avatar.vue (:56-65) as the round
// TailAdmin header button with a count badge instead of VBadge (hidden at 0, the button stays usable for the Archive
// tab; above 99 shows `99+`, the full number is in the accessible name). An sr-only `aria-live="polite"` region
// announces a changed count (DR has none). No avatar or sign-out here: those are the UserMenu (D-45). Owner
// 2026-10-21 (D-132): the button opens the NotificationsPanel popover (latest inbox, mark as read), whose "View all"
// opens the drawer. At the bottom of the sidebar next to the user menu since 2026-10-22 (D-157).
import { useIntervalFn, useThrottleFn } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoIcon from '../components/BoIcon.vue';
import NotificationsPanel from '../components/NotificationsPanel.vue';
import { emitter, Events } from '../events.ts';
import { useAppStore } from '../stores/app.ts';
import { useNotificationsStore } from '../stores/notifications.ts';

const open = defineModel<boolean>('open', { default: false });

const { t } = useI18n();
const { notificationsDrawerOpen } = storeToRefs(useAppStore());
const { unread } = storeToRefs(useNotificationsStore());

// Only a change is announced, not the count on load.
const announcement = ref('');
watch(unread, (count) => (announcement.value = t('notifications_unread_count', { count })));

// Backoffice (D-116, owner 2026-10-18, revised 2026-12-09): DR never refreshes the count by itself (R-52). Here it
// is recounted every minute while the tab is in use and when it is used again. The timer follows the idle tracker
// (hidden tab, or 5 minutes without input) like the auth refresh, so an idle session still ends by itself.
const notificationsStore = useNotificationsStore();
// A failed recount keeps the old count: an ended session is handled by the auth refresh on the same event.
const count = () => notificationsStore.refreshUnreadCount().catch(() => {});
const recount = useThrottleFn(count, 60_000, false, true);
const { pause, resume } = useIntervalFn(count, 60_000);

function onActive() {
	recount();
	resume();
}

emitter.on(Events.tabIdle, pause);
emitter.on(Events.tabActive, onActive);

onUnmounted(() => {
	emitter.off(Events.tabIdle, pause);
	emitter.off(Events.tabActive, onActive);
});

function viewAll() {
	open.value = false;
	notificationsDrawerOpen.value = true;
}
</script>

<template>
	<PopoverRoot v-model:open="open">
		<PopoverTrigger as-child>
			<button
				type="button"
				class="relative flex size-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white dark:focus-visible:outline-brand-400"
				:aria-label="t('notifications_unread_count', { count: unread })"
				:title="t('notifications')"
			>
				<BoIcon name="notifications" />
				<span
					v-if="unread > 0"
					aria-hidden="true"
					class="absolute -end-0.5 -top-0.5 h-5 min-w-5 rounded-full bg-error-600 px-1 text-center text-theme-xs leading-5 font-medium text-white"
					data-testid="notifications-badge"
				>
					{{ unread > 99 ? '99+' : unread }}
				</span>
			</button>
		</PopoverTrigger>
		<PopoverPortal>
			<PopoverContent
				side="top"
				align="end"
				:side-offset="8"
				:collision-padding="16"
				class="z-99999 rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark"
			>
				<NotificationsPanel @close="open = false" @view-all="viewAll" />
			</PopoverContent>
		</PopoverPortal>
	</PopoverRoot>
	<span class="sr-only" aria-live="polite">{{ announcement }}</span>
</template>
