<!-- Backoffice (spec 036, D-220.1, contracts/web.md, design-system component-specs Q-54): the Sessions card of the user
page, after the Passkeys card (layout-patterns §8). Own page: the sessions of oneself, sign out one other session or all
other sessions; the session in use is marked and has no button (Sign Out is the way out of it). Another user's page
(admin): sign out one session or all of them. Hidden for a non-admin on another user's page and when the API is DR. -->
<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../components/BoButton.vue';
import BoChip from '../../../components/BoChip.vue';
import BoDialog from '../../../components/BoDialog.vue';
import BoIcon from '../../../components/BoIcon.vue';
import BoNotice from '../../../components/BoNotice.vue';
import BoTable, { type BoTableColumn } from '../../../components/BoTable.vue';
import { notify } from '../../../composables/use-notices.ts';
import { type Session, SessionGoneError, useSessions } from '../../../composables/use-sessions.ts';
import { translateAPIError } from '../../../lang/index.ts';
import { useUserStore } from '../../../stores/user.ts';
import { formatDate } from '../../../utils/format-date.ts';
import { describeUserAgent } from '../../../utils/user-agent.ts';

const props = defineProps<{
	userId: string;
	isCurrentUser: boolean;
}>();

const { t } = useI18n();
const userStore = useUserStore();
const id = useId();

const allowed = computed(() => props.isCurrentUser || userStore.isAdmin);

const { sessions, loading, error, available, load, revoke, revokeOthers } = useSessions(
	() => props.userId,
	() => props.isCurrentUser,
);

watch(
	() => [allowed.value, props.userId] as const,
	([show]) => {
		if (show) load();
	},
	{ immediate: true },
);

const visible = computed(() => allowed.value && available.value);

const columns = computed<BoTableColumn[]>(() => [
	// 250 + 130 + 130 + 140 + the 56 px button column = the 706 px table of the form column: the name and its badge stay on
	// one line, "about 1 hour ago" and "in about 24 hours" fit (only "less than a minute ago" is cut; the full date is in title).
	{ key: 'device', label: t('session_device'), width: 250 },
	{ key: 'date_created', label: t('session_signed_in'), width: 130 },
	{ key: 'last_used', label: t('session_last_used'), width: 130 },
	{ key: 'expires', label: t('session_expires'), width: 140 },
]);

const relative = (value: string | null) =>
	value ? formatDate(value, { type: 'timestamp', relative: true, suffix: true }) : null;
const exact = (value: string | null) => (value ? new Date(value).toLocaleString() : undefined);

function deviceOf(session: Session): string {
	const { browser, os } = describeUserAgent(session.user_agent);
	return [browser, os].filter(Boolean).join(' · ') || t('unknown');
}

const placeOf = (session: Session) => [session.ip ?? t('unknown'), session.origin].filter(Boolean).join(' · ');

/** Own page: the sessions but the one in use; another user's page: all of them. */
const revocable = computed(() => sessions.value.filter((s) => !(props.isCurrentUser && s.current)));

// The header button is where the focus goes when the row that opened a dialog is gone; disabled, the title takes it.
const headerButton = ref<{ $el: HTMLElement } | null>(null);
const title = ref<HTMLElement | null>(null);
const fallbackFocus = computed(() => (revocable.value.length > 0 ? headerButton.value?.$el : title.value) ?? null);

/** A message key of this card, or an API error (translateAPIError). */
type DialogError = { key: string } | { api: unknown } | null;

const errorText = (value: DialogError) => {
	if (!value) return null;
	return 'key' in value ? t(value.key) : translateAPIError(value.api as never);
};

const busy = ref(false);

// One session.
const revoking = ref<Session | null>(null);
const revokeError = ref<DialogError>(null);

function openRevoke(session: Session) {
	revoking.value = session;
	revokeError.value = null;
}

async function submitRevoke() {
	if (!revoking.value) return;
	busy.value = true;

	try {
		await revoke(revoking.value.id);
		revoking.value = null;
	} catch (err) {
		if (err instanceof SessionGoneError) {
			revoking.value = null;
			notify({ title: t('session_gone'), type: 'info' });
		} else {
			revokeError.value = { api: err };
		}
	} finally {
		busy.value = false;
	}
}

// Every other session (own page) or every session (another user's page).
const revokingAll = ref(false);
const revokeAllError = ref<DialogError>(null);
const revokeAllCount = ref(0);

function openRevokeAll() {
	revokeAllCount.value = revocable.value.length;
	revokeAllError.value = null;
	revokingAll.value = true;
}

async function submitRevokeAll() {
	busy.value = true;

	try {
		await revokeOthers();
		revokingAll.value = false;
	} catch (err) {
		revokeAllError.value = { api: err };
	} finally {
		busy.value = false;
	}
}
</script>

<template>
	<div
		v-if="visible"
		class="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
		data-testid="user-sessions"
	>
		<div class="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
			<div class="flex min-w-0 items-start gap-3">
				<BoIcon name="devices" class="mt-0.5 text-gray-500 dark:text-gray-400" />
				<div class="min-w-0">
					<h3
						:id="`${id}-title`"
						ref="title"
						tabindex="-1"
						class="text-base font-medium text-gray-800 focus:outline-none dark:text-white/90"
					>
						{{ $t('sessions') }}
					</h3>
					<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ $t('sessions_description') }}</p>
				</div>
			</div>
			<BoButton
				ref="headerButton"
				size="sm"
				variant="secondary"
				icon="logout"
				:disabled="loading || revocable.length === 0"
				@click="openRevokeAll"
			>
				{{ isCurrentUser ? $t('sessions_revoke_others') : $t('sessions_revoke_all') }}
			</BoButton>
		</div>

		<div class="border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800">
			<BoNotice v-if="error" type="danger">
				{{ translateAPIError(error as never) }}
				<BoButton class="ms-3" variant="secondary" size="sm" @click="load">{{ $t('sessions_retry') }}</BoButton>
			</BoNotice>
			<BoTable
				v-else
				:columns="columns"
				:rows="sessions"
				row-key="id"
				:loading="loading && sessions.length === 0"
				:caption="$t('sessions')"
				:append-width="56"
			>
				<template #[`item.device`]="{ item }">
					<div class="py-2">
						<div class="flex min-w-0 items-center gap-1.5">
							<span class="truncate text-sm text-gray-800 dark:text-white/90" :title="item.user_agent ?? undefined">
								{{ deviceOf(item as Session) }}
							</span>
							<!-- Badge success light (owner 2026-12-05: the gray chip on its own line looked off), on the name line. -->
							<span
								v-if="isCurrentUser && item.current"
								class="inline-flex shrink-0 items-center rounded-full bg-success-50 px-2 py-0.5 text-theme-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400"
							>
								{{ $t('session_this_device') }}
							</span>
							<BoChip v-if="item.passkey" class="shrink-0" size="sm" :text="$t('session_passkey')" />
						</div>
						<div class="truncate text-theme-xs text-gray-500 dark:text-gray-400">{{ placeOf(item as Session) }}</div>
					</div>
				</template>
				<template #[`item.date_created`]="{ item }">
					<span v-if="item.date_created" :title="exact(item.date_created)">{{ relative(item.date_created) }}</span>
					<span v-else>{{ $t('unknown') }}</span>
				</template>
				<template #[`item.last_used`]="{ item }">
					<span v-if="item.last_used" :title="exact(item.last_used)">{{ relative(item.last_used) }}</span>
					<span v-else>{{ $t('unknown') }}</span>
				</template>
				<template #[`item.expires`]="{ item }">
					<span :title="exact(item.expires)">{{ relative(item.expires) }}</span>
				</template>
				<template #item-append="{ item }">
					<BoButton
						v-if="!(isCurrentUser && item.current)"
						variant="ghost"
						size="sm"
						square
						icon="logout"
						:aria-label="`${$t('session_revoke')}: ${deviceOf(item as Session)}`"
						@click="openRevoke(item as Session)"
					/>
				</template>
				<template #empty>
					<div class="flex flex-col items-center gap-1 py-4 text-center">
						<BoIcon name="devices" class="text-gray-500 dark:text-gray-400" />
						<p class="text-base font-medium text-gray-800 dark:text-white/90">{{ $t('sessions_none') }}</p>
					</div>
				</template>
			</BoTable>
		</div>

		<BoDialog
			:open="revoking !== null"
			:title="$t('session_revoke_title')"
			:fallback-focus="fallbackFocus"
			@update:open="!$event && (revoking = null)"
		>
			<p class="text-sm text-gray-700 dark:text-gray-400">
				{{ revoking ? `${deviceOf(revoking)} · ${placeOf(revoking)}` : '' }}
			</p>
			<p v-if="!isCurrentUser" class="mt-2 text-sm text-gray-700 dark:text-gray-400">
				{{ $t('session_revoke_admin_text') }}
			</p>
			<BoNotice v-if="revokeError" type="danger" class="mt-4">{{ errorText(revokeError) }}</BoNotice>
			<template #actions>
				<BoButton variant="secondary" @click="revoking = null">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="busy" @click="submitRevoke">{{ $t('session_revoke') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog
			v-model:open="revokingAll"
			:title="isCurrentUser ? $t('sessions_revoke_others') : $t('sessions_revoke_all')"
			:fallback-focus="fallbackFocus"
		>
			<p class="text-sm text-gray-700 dark:text-gray-400">
				{{
					isCurrentUser
						? $t('sessions_revoke_others_text', { count: revokeAllCount })
						: $t('sessions_revoke_all_text', { count: revokeAllCount })
				}}
			</p>
			<BoNotice v-if="revokeAllError" type="danger" class="mt-4">{{ errorText(revokeAllError) }}</BoNotice>
			<template #actions>
				<BoButton variant="secondary" @click="revokingAll = false">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="busy" @click="submitRevokeAll">
					{{ isCurrentUser ? $t('sessions_revoke_others') : $t('sessions_revoke_all') }}
				</BoButton>
			</template>
		</BoDialog>
	</div>
</template>
