<!-- Backoffice (spec 037, D-221.2, contracts/web.md, design-system component-specs Q-55): the API Tokens card of the user
page, after the Sessions card (layout-patterns §8). Own page: create, rename, delete; another user's page (admin): create
and delete. A new token's value shows once in a persistent dialog and lives only in a local ref until that dialog
closes. Hidden for a non-admin on another user's page and when the API is DR. -->
<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../components/BoButton.vue';
import BoChip from '../../../components/BoChip.vue';
import BoDatePicker from '../../../components/BoDatePicker.vue';
import BoDialog from '../../../components/BoDialog.vue';
import BoIcon from '../../../components/BoIcon.vue';
import BoInput from '../../../components/BoInput.vue';
import BoMenu from '../../../components/BoMenu.vue';
import BoNotice from '../../../components/BoNotice.vue';
import BoSelect from '../../../components/BoSelect.vue';
import BoTable, { type BoTableColumn } from '../../../components/BoTable.vue';
import { useClipboard } from '../../../composables/use-clipboard.ts';
import { notify } from '../../../composables/use-notices.ts';
import { type ApiToken, MAX_TOKENS, TokenGoneError, useTokens } from '../../../composables/use-tokens.ts';
import { translateAPIError } from '../../../lang/index.ts';
import { useUserStore } from '../../../stores/user.ts';
import { formatDate } from '../../../utils/format-date.ts';

const props = defineProps<{
	userId: string;
	isCurrentUser: boolean;
	/** The name of the user of the page, for the "acts as" line an admin sees after creating a token for them. */
	userName?: string | null;
}>();

const { t, d } = useI18n();
const userStore = useUserStore();
const id = useId();
const { isCopySupported, copyToClipboard } = useClipboard();

const allowed = computed(() => props.isCurrentUser || userStore.isAdmin);

const { tokens, loading, error, available, load, create, rename, remove } = useTokens(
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
const atLimit = computed(() => tokens.value.length >= MAX_TOKENS);

const columns = computed<BoTableColumn[]>(() => [
	// The widths of the Sessions card (Q-54): 250 + 130 + 130 + 140 + the 56 px button column.
	{ key: 'name', label: t('name'), width: 250 },
	{ key: 'date_created', label: t('api_token_created_at'), width: 130 },
	{ key: 'last_used', label: t('api_token_last_used'), width: 130 },
	{ key: 'expires', label: t('api_token_expires'), width: 140 },
]);

const relative = (value: string | null) =>
	value ? formatDate(value, { type: 'timestamp', relative: true, suffix: true }) : null;
const exact = (value: string | null) => (value ? new Date(value).toLocaleString() : undefined);
const isExpired = (token: ApiToken) => token.expires !== null && Date.parse(token.expires) <= Date.now();

// The header button is where the focus goes when the row that opened a dialog is gone; disabled, the title takes it.
const headerButton = ref<{ $el: HTMLElement } | null>(null);
const title = ref<HTMLElement | null>(null);
const fallbackFocus = computed(() => (atLimit.value ? title.value : headerButton.value?.$el) ?? null);

/** A message key of this card, or an API error (translateAPIError). */
type DialogError = { key: string } | { api: unknown } | null;

const errorText = (value: DialogError) => {
	if (!value) return null;
	return 'key' in value ? t(value.key) : translateAPIError(value.api as never);
};

const busy = ref(false);
const nameInvalid = (value: string | null) => !value?.trim() || value.trim().length > 255;

// Create: the form, then the value shown once (recipe Q-55).
const DAYS = [7, 30, 90, 365];
const creating = ref(false);
const phase = ref<'form' | 'value'>('form');
const newName = ref<string | null>(null);
const expiry = ref<string>('90');
const customDate = ref<string | null>(null);
const submitted = ref(false);
const createError = ref<DialogError>(null);
/** The value of the token just created: only here, cleared when the dialog closes. */
const value = ref<string | null>(null);

const expiryItems = computed(() => [
	...DAYS.map((days) => ({ text: t('api_token_expiry_days', { count: days }), value: String(days) })),
	{ text: t('api_token_expiry_custom'), value: 'custom' },
	{ text: t('api_token_no_expiry'), value: 'never' },
]);

/** The expiry the API gets: N days from now, the end of the picked day in the browser's time zone, or null. */
const expiresAt = computed<Date | null | undefined>(() => {
	if (expiry.value === 'never') return null;

	if (expiry.value === 'custom') {
		if (!customDate.value) return undefined;
		const end = new Date(`${customDate.value.slice(0, 10)}T23:59:59`);
		return Number.isNaN(end.getTime()) || end.getTime() <= Date.now() ? undefined : end;
	}

	return new Date(Date.now() + Number(expiry.value) * 86_400_000);
});

const expiryHint = computed(() => {
	if (expiry.value === 'never') return t('api_token_no_expiry_hint');
	return expiresAt.value ? t('api_token_expires_on', { date: d(expiresAt.value, 'short') }) : null;
});

const expiryError = computed(() =>
	submitted.value && expiry.value === 'custom' && expiresAt.value === undefined ? t('api_token_expiry_invalid') : null,
);

function openCreate() {
	phase.value = 'form';
	newName.value = null;
	expiry.value = '90';
	customDate.value = null;
	submitted.value = false;
	createError.value = null;
	value.value = null;
	creating.value = true;
}

async function submitCreate() {
	submitted.value = true;
	if (nameInvalid(newName.value) || expiresAt.value === undefined) return;
	busy.value = true;
	createError.value = null;

	try {
		const created = await create(newName.value!.trim(), expiresAt.value?.toISOString() ?? null);
		value.value = created.token;
		phase.value = 'value';
	} catch (err) {
		createError.value = { api: err };
	} finally {
		busy.value = false;
	}
}

watch(creating, (open) => {
	if (!open) value.value = null;
});

function selectAll(event: FocusEvent) {
	(event.target as HTMLInputElement).select();
}

function copyValue() {
	copyToClipboard(value.value, { success: t('api_token_copied') });
}

// Rename (own tokens only).
const renaming = ref<ApiToken | null>(null);
const renameValue = ref<string | null>(null);
const renameError = ref<DialogError>(null);

function openRename(token: ApiToken) {
	renaming.value = token;
	renameValue.value = token.name;
	renameError.value = null;
}

async function submitRename() {
	if (!renaming.value || nameInvalid(renameValue.value)) return;
	busy.value = true;

	try {
		await rename(renaming.value.id, renameValue.value!.trim());
		renaming.value = null;
	} catch (err) {
		if (err instanceof TokenGoneError) {
			renaming.value = null;
			notify({ title: t('api_token_gone'), type: 'info' });
		} else {
			renameError.value = { api: err };
		}
	} finally {
		busy.value = false;
	}
}

// Delete (own, or another user's for an admin).
const deleting = ref<ApiToken | null>(null);
const deleteError = ref<DialogError>(null);

function openDelete(token: ApiToken) {
	deleting.value = token;
	deleteError.value = null;
}

async function submitDelete() {
	if (!deleting.value) return;
	busy.value = true;

	try {
		await remove(deleting.value.id);
		deleting.value = null;
	} catch (err) {
		if (err instanceof TokenGoneError) {
			deleting.value = null;
			notify({ title: t('api_token_gone'), type: 'info' });
		} else {
			deleteError.value = { api: err };
		}
	} finally {
		busy.value = false;
	}
}

const menuItems = (token: ApiToken) => [
	{ text: t('api_token_rename'), icon: 'edit', onSelect: () => openRename(token) },
	{ text: t('delete_label'), icon: 'delete', danger: true, onSelect: () => openDelete(token) },
];
</script>

<template>
	<div
		v-if="visible"
		class="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
		data-testid="user-tokens"
	>
		<div class="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
			<div class="flex min-w-0 items-start gap-3">
				<BoIcon name="key" class="mt-0.5 text-gray-500 dark:text-gray-400" />
				<div class="min-w-0">
					<h3
						:id="`${id}-title`"
						ref="title"
						tabindex="-1"
						class="text-base font-medium text-gray-800 focus:outline-none dark:text-white/90"
					>
						{{ $t('api_tokens') }}
					</h3>
					<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ $t('api_tokens_description') }}</p>
				</div>
			</div>
			<div class="flex flex-col items-end gap-1">
				<BoButton
					ref="headerButton"
					size="sm"
					icon="add"
					:disabled="atLimit || loading"
					:aria-describedby="atLimit ? `${id}-limit` : undefined"
					@click="openCreate"
				>
					{{ $t('api_token_create') }}
				</BoButton>
				<p v-if="atLimit" :id="`${id}-limit`" class="text-theme-xs text-gray-500 dark:text-gray-400">
					{{ $t('api_token_limit', { count: MAX_TOKENS }) }}
				</p>
			</div>
		</div>

		<div class="border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800">
			<BoNotice v-if="error" type="danger">
				{{ translateAPIError(error as never) }}
				<BoButton class="ms-3" variant="secondary" size="sm" @click="load">{{ $t('sessions_retry') }}</BoButton>
			</BoNotice>
			<BoTable
				v-else
				:columns="columns"
				:rows="tokens"
				row-key="id"
				:loading="loading && tokens.length === 0"
				:caption="$t('api_tokens')"
				:append-width="56"
			>
				<template #[`item.name`]="{ item }">
					<div class="py-2">
						<div class="flex min-w-0 items-center gap-1.5">
							<span class="truncate text-sm text-gray-800 dark:text-white/90" :title="item.name">{{ item.name }}</span>
							<BoChip v-if="isExpired(item as ApiToken)" class="shrink-0" size="sm" :text="$t('api_token_expired')" />
						</div>
						<div class="font-mono text-theme-xs text-gray-500 dark:text-gray-400">…{{ item.hint }}</div>
					</div>
				</template>
				<template #[`item.date_created`]="{ item }">
					<span :title="exact(item.date_created)">{{ relative(item.date_created) }}</span>
				</template>
				<template #[`item.last_used`]="{ item }">
					<span v-if="item.last_used" :title="exact(item.last_used)">{{ relative(item.last_used) }}</span>
					<span v-else>{{ $t('api_token_never_used') }}</span>
				</template>
				<template #[`item.expires`]="{ item }">
					<span v-if="item.expires" :title="exact(item.expires)">{{ relative(item.expires) }}</span>
					<span v-else>{{ $t('api_token_no_expiry') }}</span>
				</template>
				<template #item-append="{ item }">
					<BoMenu v-if="isCurrentUser" :items="menuItems(item as ApiToken)" align="end">
						<template #trigger>
							<BoButton
								variant="ghost"
								size="sm"
								square
								icon="more_vert"
								:aria-label="$t('api_token_actions', { name: item.name })"
							/>
						</template>
					</BoMenu>
					<BoButton
						v-else
						variant="ghost"
						size="sm"
						square
						icon="delete"
						:aria-label="$t('api_token_delete', { name: item.name })"
						@click="openDelete(item as ApiToken)"
					/>
				</template>
				<template #empty>
					<div class="flex flex-col items-center gap-1 py-4 text-center">
						<BoIcon name="key" class="text-gray-500 dark:text-gray-400" />
						<p class="text-base font-medium text-gray-800 dark:text-white/90">{{ $t('api_tokens_none') }}</p>
						<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ $t('api_tokens_none_hint') }}</p>
					</div>
				</template>
			</BoTable>
		</div>

		<BoDialog
			v-model:open="creating"
			:title="phase === 'form' ? $t('api_token_create') : $t('api_token_created')"
			:persistent="phase === 'value'"
			:fallback-focus="fallbackFocus"
		>
			<form v-if="phase === 'form'" :id="`${id}-create`" class="space-y-4" @submit.prevent="submitCreate">
				<BoInput
					v-model="newName"
					name="token-name"
					:label="$t('name')"
					:maxlength="255"
					:invalid="submitted && nameInvalid(newName)"
					autofocus
				/>
				<div>
					<BoSelect v-model="expiry" :items="expiryItems" :label="$t('api_token_expires')" />
					<p v-if="expiryHint" class="mt-1.5 text-theme-xs text-gray-500 dark:text-gray-400">{{ expiryHint }}</p>
				</div>
				<div
					v-if="expiry === 'custom'"
					role="group"
					:aria-labelledby="`${id}-date-label`"
					:aria-describedby="expiryError ? `${id}-date-error` : undefined"
				>
					<p :id="`${id}-date-label`" class="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
						{{ $t('api_token_expiry_date') }}
					</p>
					<div class="inline-block rounded-lg border border-gray-300 p-3 dark:border-gray-700">
						<BoDatePicker v-model="customDate" type="date" />
					</div>
					<p v-if="expiryError" :id="`${id}-date-error`" role="alert" class="mt-1.5 text-theme-xs text-error-500">
						{{ expiryError }}
					</p>
				</div>
			</form>
			<div v-else class="space-y-4">
				<BoNotice type="warning">{{ $t('api_token_copy_warning') }}</BoNotice>
				<div class="flex items-center gap-2">
					<div class="min-w-0 flex-1 [&_input]:font-mono">
						<BoInput :model-value="value" readonly :aria-label="'Token'" @focus="selectAll" />
					</div>
					<BoButton v-if="isCopySupported" variant="secondary" icon="content_copy" @click="copyValue">
						{{ $t('copy') }}
					</BoButton>
				</div>
				<p v-if="!isCurrentUser && userName" class="text-sm text-gray-700 dark:text-gray-400">
					{{ $t('api_token_acts_as', { name: userName }) }}
				</p>
			</div>
			<BoNotice v-if="createError" type="danger" class="mt-4">{{ errorText(createError) }}</BoNotice>
			<template #actions>
				<template v-if="phase === 'form'">
					<BoButton variant="secondary" @click="creating = false">{{ $t('cancel') }}</BoButton>
					<BoButton type="submit" :form="`${id}-create`" :loading="busy">{{ $t('api_token_create') }}</BoButton>
				</template>
				<BoButton v-else @click="creating = false">{{ $t('done') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog
			:open="renaming !== null"
			:title="$t('api_token_rename')"
			:fallback-focus="fallbackFocus"
			@update:open="!$event && (renaming = null)"
		>
			<form :id="`${id}-rename`" @submit.prevent="submitRename">
				<BoInput
					v-model="renameValue"
					name="token-rename"
					:label="$t('name')"
					:maxlength="255"
					:invalid="nameInvalid(renameValue)"
					autofocus
				/>
			</form>
			<BoNotice v-if="renameError" type="danger" class="mt-4">{{ errorText(renameError) }}</BoNotice>
			<template #actions>
				<BoButton variant="secondary" @click="renaming = null">{{ $t('cancel') }}</BoButton>
				<BoButton type="submit" :form="`${id}-rename`" :loading="busy" :disabled="nameInvalid(renameValue)">
					{{ $t('save') }}
				</BoButton>
			</template>
		</BoDialog>

		<BoDialog
			:open="deleting !== null"
			:title="$t('api_token_delete_title')"
			:fallback-focus="fallbackFocus"
			@update:open="!$event && (deleting = null)"
		>
			<p class="text-sm text-gray-700 dark:text-gray-400">
				{{ $t('api_token_delete_text', { name: deleting?.name ?? '' }) }}
			</p>
			<p v-if="!isCurrentUser && userName" class="mt-2 text-sm text-gray-700 dark:text-gray-400">
				{{ $t('api_token_acts_as', { name: userName }) }}
			</p>
			<BoNotice v-if="deleteError" type="danger" class="mt-4">{{ errorText(deleteError) }}</BoNotice>
			<template #actions>
				<BoButton variant="secondary" @click="deleting = null">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="busy" @click="submitDelete">{{ $t('delete_label') }}</BoButton>
			</template>
		</BoDialog>
	</div>
</template>
