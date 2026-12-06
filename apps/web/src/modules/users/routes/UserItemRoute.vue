<!-- Ported from directus/app/src/modules/users/routes/item.vue -->
<script setup lang="ts">
// Backoffice: user story 4 of feature 015 (FR-070 to FR-076), replacing the 012 profile page (D-48 lifted). The form is
// BoForm on use-item of 014; no collaboration (D-68), so no collab header, collision modal or collab dialogs, and
// "discard and stay" clears the edits; the unsaved-changes dialog puts "keep editing" first (D-76). The user box is
// recipe Q-18 (same width as the form, role badge by status). The interfaces of the form get `discardAllChanges` and
// `refresh` by inject as in DR; BoForm provides `values`. Errors open the error dialog (D-66).
import type { Field, PrimaryKey, User } from '@directus/types';
import { computed, provide, ref, toRefs, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../api/sdk.ts';
import { logout } from '../../../auth.ts';
import BoButton from '../../../components/BoButton.vue';
import BoDialog from '../../../components/BoDialog.vue';
import BoIcon from '../../../components/BoIcon.vue';
import BoNotice from '../../../components/BoNotice.vue';
import BoForm from '../../../components/form/BoForm.vue';
import SaveOptions from '../../../components/SaveOptions.vue';
import CommentsSidebarDetail from '../../../components/sidebar/CommentsSidebarDetail.vue';
import RevisionsSidebarDetail from '../../../components/sidebar/RevisionsSidebarDetail.vue';
import { useCollection } from '../../../composables/use-collection.ts';
import { useEditsGuard } from '../../../composables/use-edits-guard.ts';
import { useItem } from '../../../composables/use-item/index.ts';
import { notify } from '../../../composables/use-notices.ts';
import { usePasswordPolicies } from '../../../composables/use-password-policies.ts';
import { useShortcut } from '../../../composables/use-shortcut.ts';
import { useTokensSupport } from '../../../composables/use-tokens.ts';
import { translateAPIError } from '../../../lang/index.ts';
import PrivateView from '../../../layout/PrivateView.vue';
import { useCollectionsStore } from '../../../stores/collections.ts';
import { useFieldsStore } from '../../../stores/fields.ts';
import { useServerStore } from '../../../stores/server.ts';
import { useUserStore } from '../../../stores/user.ts';
import { formColumnClass } from '../../../utils/form-column.ts';
import { formatDate } from '../../../utils/format-date.ts';
import { getAssetUrl } from '../../../utils/get-asset-url.ts';
import { withPasswordRuleCollection } from '../../../utils/password-rule-errors.ts';
import { userName } from '../../../utils/user-name.ts';
import ContentNotFound from '../../content/routes/ContentNotFound.vue';
import UserInfoSidebarDetail from '../components/UserInfoSidebarDetail.vue';
import UserPasskeys from '../components/UserPasskeys.vue';
import UserSessions from '../components/UserSessions.vue';
import UserTokens from '../components/UserTokens.vue';
import UsersNavigation from '../components/UsersNavigation.vue';

type UserItem = User & {
	role: (Record<string, any> & { id: string; name?: string }) | null;
	avatar: { id: string; modified_on?: string | null } | null;
};

const props = defineProps<{
	primaryKey: string;
	role?: string | undefined;
}>();

const { t, locale } = useI18n();

const router = useRouter();

const form = useTemplateRef<InstanceType<typeof BoForm>>('form');
const fieldsStore = useFieldsStore();
const collectionsStore = useCollectionsStore();
const userStore = useUserStore();
const serverStore = useServerStore();

const { primaryKey } = toRefs(props);
const { breadcrumb } = useBreadcrumb();

const { info: collectionInfo } = useCollection(ref('directus_users'));

const revisionsSidebarDetail = ref<InstanceType<typeof RevisionsSidebarDetail> | null>(null);

const {
	isNew,
	edits,
	hasEdits,
	item: rawItem,
	permissions,
	saving,
	loading,
	save,
	remove,
	deleting,
	saveAsCopy,
	archive,
	archiving,
	isArchived,
	validationErrors,
	refresh,
} = useItem<User>(ref('directus_users'), primaryKey as unknown as import('vue').Ref<PrimaryKey | null>, null, {
	fields: ['*', 'role.*', 'avatar.id', 'avatar.modified_on'],
});

const item = computed(() => rawItem.value as UserItem | null);

// Backoffice (spec 038, D-222.3, recipe Q-56): the temporary lockout of this user, for an admin at a Backoffice API (the
// password policies probe: DR 404 and non-admins 403 show nothing). No clock: the lock end is compared when the record
// is read, so the notice stays after the lock ends until the page loads again; unlocking then is still fine.
const { available: lockoutAvailable } = usePasswordPolicies();

const lockedUntil = computed(() => {
	const value = (item.value as Record<string, any> | null)?.['bo_locked_until'] as string | null | undefined;
	return lockoutAvailable.value && !isNew.value && value && new Date(value).getTime() > Date.now() ? value : null;
});

const unlocking = ref(false);
// Owner 2026-12-06: Unlock and Activate ask first (BoDialog, Cancel first like Delete).
const confirmUnlock = ref(false);

async function unlock() {
	unlocking.value = true;

	try {
		await sdk.request(requestEndpoint(`/backoffice/users/${primaryKey.value}/unlock`, { method: 'POST' }));
		(rawItem.value as Record<string, any>)['bo_locked_until'] = null;
		notify({ title: t('user_unlocked') });
	} catch (error) {
		notify({ title: translateAPIError(error as never), type: 'error' });
	} finally {
		unlocking.value = false;
		confirmUnlock.value = false;
	}
}

// The notice button that opened a dialog is gone after a success: the page title takes the focus on close.
const pageTitle = () => document.querySelector<HTMLElement>('main h1');

// Backoffice (owner 2026-12-06, D-223, recipe Q-57): a suspended user (DR status, also set by auth_login_attempts) gets a
// notice above the form at both APIs; Activate sets the status back to active for whoever may edit the Status field.
const suspended = computed(() => !isNew.value && item.value?.status === 'suspended');

const activateAllowed = computed(
	() => updateAllowed.value !== false && fieldsFiltered.value.some((field) => field.field === 'status' && !field.meta?.readonly),
);

const activating = ref(false);
const confirmActivate = ref(false);

async function activate() {
	activating.value = true;

	try {
		await sdk.request(requestEndpoint(`/users/${primaryKey.value}`, { method: 'PATCH', body: { status: 'active' } }));
		(rawItem.value as Record<string, any>)['status'] = 'active';
		revisionsSidebarDetail.value?.refresh?.();
		notify({ title: t('user_activated') });
	} catch (error) {
		notify({ title: translateAPIError(error as never), type: 'error' });
	} finally {
		activating.value = false;
		confirmActivate.value = false;
	}
}

// Backoffice (spec 035, owner 2026-12-02): the password rule errors also mark the Password field, the notice stays.
const formValidationErrors = computed(() => withPasswordRuleCollection(validationErrors.value));

const {
	collectionPermissions: { createAllowed, revisionsAllowed },
	itemPermissions: { updateAllowed, deleteAllowed, saveAllowed, archiveAllowed, fields },
} = permissions;

const user = computed(() => ({ ...item.value, role: item.value?.role?.id }));

if (props.role) {
	edits.value = {
		role: props.role,
		...edits.value,
	};
}

const isSavable = computed(() => saveAllowed.value && hasEdits.value);

const { confirmLeave, leaveTo } = useEditsGuard(hasEdits);

const confirmDelete = ref(false);
const confirmArchive = ref(false);

// Provide the discard functionality to field interfaces
provide('discardAllChanges', discardAndStay);
provide('refresh', refresh);

const avatarSrc = computed(() => {
	if (!item.value?.avatar) return null;

	return getAssetUrl(item.value.avatar.id, {
		imageKey: 'system-medium-cover',
		cacheBuster: item.value.avatar.modified_on ?? false,
	});
});

const avatarError = ref<Event | null>(null);

const title = computed(() => {
	if (loading.value === true) return t('loading');

	if (isNew.value === false && item.value) {
		return userName(item.value as Record<string, any>);
	}

	return t('adding_user');
});

// These fields will be shown in the sidebar instead
// Backoffice (owner 2026-10-23, D-168): and no DR theme choice nor theme overrides, which do not change the
// Backoffice look (D-43, D-88); the values stay in the database for the DR app.
const fieldsDenyList = [
	'id',
	'last_page',
	'created_on',
	'created_by',
	'modified_by',
	'modified_on',
	'last_access',
	'theme_light',
	'theme_light_overrides',
	'theme_dark',
	'theme_dark_overrides',
];

// Backoffice (owner 2026-12-05, D-221.4): with named API tokens no DR static Token field; the value stays in the database
// and keeps signing requests at both APIs. Against a DR API (probe 404) it is shown.
const { tokensSupported } = useTokensSupport();

const fieldsFiltered = computed(() => {
	const list = fields.value
		.filter((field: Field) => !fieldsDenyList.includes(field.field))
		.filter((field: Field) => !(tokensSupported.value && field.field === 'token'))
		.map((field: Field) => {
			// These fields should only be editable when creating new users or by administrators
			// Backoffice: a readonly copy instead of mutating the shared field object of the store.
			if (!isNew.value && ['provider', 'external_identifier'].includes(field.field) && !userStore.isAdmin) {
				return { ...field, meta: { ...field.meta!, readonly: true } };
			}

			return field;
		});

	return passwordFlagAfterPassword(list);
});

// Backoffice (spec 034, D-217.3, FR-001): the temporary password toggle is a directus_fields row (not system), so
// BoForm (DR get-form-fields: system fields by sort, a divider, then the others) would show it last. A copy placed among
// the system fields right after Password puts it there; DR shows it at the end of the form.
function passwordFlagAfterPassword(list: Field[]): Field[] {
	const password = list.find((field) => field.field === 'password');
	if (!password) return list;

	return list.map((field) =>
		field.field === 'bo_password_change_required' && field.meta
			? {
					...field,
					meta: {
						...field.meta,
						system: true,
						group: password.meta?.group ?? null,
						sort: Number(password.meta?.sort ?? 0) + 0.5,
					},
				}
			: field,
	);
}

// Backoffice (owner 2026-10-18): the body is centred, the page header keeps the full width (layout-patterns §5).
const formColumn = computed(() => formColumnClass(fieldsFiltered.value));

const archiveTooltip = computed(() => {
	if (archiveAllowed.value === false) return t('not_allowed');
	if (isArchived.value === true) return t('unarchive');
	return t('archive');
});

useShortcut('meta+s', saveAndStay, form as never);
useShortcut('meta+shift+s', saveAndAddNew, form as never);

const currentUserId = computed(() => {
	const current = userStore.currentUser;
	return current && 'id' in current ? current.id : null;
});

function useBreadcrumb() {
	const breadcrumb = computed(() => [
		{
			name: t('user_directory'),
			to: `/users`,
		},
	]);

	return { breadcrumb };
}

async function saveAndQuit() {
	try {
		const savedItem = ((await save()) ?? {}) as Record<string, any>;
		await setLang(savedItem);
		await refreshCurrentUser();
		router.push({ name: 'users-active' });
	} catch {
		// `save` will show unexpected error dialog
	}
}

async function saveAndStay() {
	try {
		const savedItem = ((await save()) ?? {}) as Record<string, any>;
		await setLang(savedItem);
		await refreshCurrentUser();

		if (props.primaryKey === '+') {
			const newPrimaryKey = savedItem['id'];
			router.replace({ name: 'users-item', params: { primaryKey: newPrimaryKey } });
		} else {
			revisionsSidebarDetail.value?.refresh?.();
			refresh();
		}
	} catch {
		// `save` will show unexpected error dialog
	}
}

async function saveAndAddNew() {
	try {
		const savedItem = ((await save()) ?? {}) as Record<string, any>;
		await setLang(savedItem);
		await refreshCurrentUser();
		router.push({ name: 'users-item', params: { primaryKey: '+' } });
	} catch {
		// `save` will show unexpected error dialog
	}
}

async function saveAsCopyAndNavigate() {
	try {
		const newPrimaryKey = await saveAsCopy();
		if (newPrimaryKey) router.push({ name: 'users-item', params: { primaryKey: newPrimaryKey } });
	} catch {
		// `save` will show unexpected error dialog
	}
}

// Backoffice: a deleted user is not "not found" (DR has no not-found page here). Its async UsersNavigation would mount
// after logout() removed the module routes, and its named links would throw in router.resolve.
const deleted = ref(false);

async function deleteAndQuit() {
	if (deleting.value) return;

	// Set before remove(): it empties `item` and the page renders before this function resumes.
	deleted.value = true;

	try {
		// If the deleted user is the current user, we want to log them out
		if (currentUserId.value && currentUserId.value === item.value?.id) {
			await remove();
			await logout();
			return;
		}

		await remove();
		edits.value = {};
		router.replace({ name: 'users-active' });
	} catch {
		deleted.value = false;
		// `remove` will show the unexpected error dialog
	}
}

async function setLang(saved: Record<string, any>) {
	if (currentUserId.value !== item.value?.id) return;

	const newLang = saved?.['language'] ?? serverStore.info?.project?.default_language;

	if (newLang && newLang !== locale.value) {
		await Promise.all([fieldsStore.hydrate(), collectionsStore.hydrate()]);
	}
}

async function refreshCurrentUser() {
	// Backoffice: the 012 language watcher of the user store applies a changed language after this hydrate (CHK039).
	if (currentUserId.value === item.value?.id) {
		await userStore.hydrate();
	}
}

function discardAndLeave() {
	if (!leaveTo.value) return;
	edits.value = {};
	confirmLeave.value = false;
	router.push(leaveTo.value);
}

function discardAndStay() {
	// Backoffice: no collaboration session to discard (D-68): the edits go back to the saved item.
	edits.value = {};
	confirmLeave.value = false;
}

async function toggleArchive() {
	if (archiving.value) return;

	await archive();

	if (isArchived.value === true) {
		router.push({ name: 'users-active' });
	} else {
		confirmArchive.value = false;
	}
}

function revert(values: Record<string, any>) {
	edits.value = {
		...edits.value,
		...values,
	};
}

// Recipe Q-18: the role badge (Badge light) by status.
const STATUS_BADGE: Record<string, string> = {
	active: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
	invited: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
	suspended: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
	draft: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80',
	archived: 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-white/80',
};

const notFound = computed(() => !isNew.value && !loading.value && !item.value && !deleted.value);
</script>

<template>
	<ContentNotFound v-if="notFound" module="users" />
	<PrivateView v-else :title="title" back="/users" :breadcrumb="breadcrumb">
		<template #actions>
			<BoButton
				variant="secondary"
				icon="delete"
				class="action-delete hover:bg-error-600 hover:text-white"
				:aria-label="deleteAllowed ? $t('delete_label') : $t('not_allowed')"
				:title="deleteAllowed ? $t('delete_label') : $t('not_allowed')"
				:disabled="item === null || deleteAllowed !== true"
				@click="confirmDelete = true"
			/>

			<BoButton
				v-if="collectionInfo?.meta && collectionInfo.meta.archive_field && !isNew && collectionInfo.meta.singleton === false"
				variant="secondary"
				:icon="isArchived ? 'unarchive' : 'archive'"
				:aria-label="archiveTooltip"
				:title="archiveTooltip"
				:disabled="item === null || archiveAllowed !== true"
				@click="confirmArchive = true"
			/>

			<div class="flex items-center">
				<BoButton
					icon="check"
					:class="isSavable ? 'rounded-e-none' : ''"
					:aria-label="saveAllowed ? $t('save') : $t('not_allowed')"
					:title="saveAllowed ? $t('save') : $t('not_allowed')"
					:loading="saving"
					:disabled="!isSavable"
					@click="saveAndQuit"
				/>
				<SaveOptions
					v-if="isSavable"
					:disabled-options="createAllowed ? [] : ['save-and-add-new', 'save-as-copy']"
					@save-and-stay="saveAndStay"
					@save-and-add-new="saveAndAddNew"
					@save-as-copy="saveAsCopyAndNavigate"
					@discard-and-stay="discardAndStay"
				/>
			</div>
		</template>

		<template #navigation>
			<UsersNavigation :current-role="item?.role?.id ?? role" />
		</template>

		<div class="user-item flex flex-col gap-8" :class="formColumn">
			<div
				v-if="isNew === false"
				class="user-box flex items-center gap-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
			>
				<div class="avatar shrink-0">
					<div
						v-if="loading"
						class="size-20 animate-pulse rounded-full bg-gray-100 motion-reduce:animate-none dark:bg-gray-800"
						aria-hidden="true"
					/>
					<img
						v-else-if="avatarSrc && !avatarError"
						:src="avatarSrc"
						:alt="$t('avatar')"
						class="size-20 rounded-full object-cover"
						@error="avatarError = $event"
					/>
					<BoIcon v-else name="account_circle" class="text-gray-500 dark:text-gray-400 [font-size:5rem]!" aria-hidden="true" />
				</div>
				<!-- long names/emails are clipped, the name on one line: users/routes/item.vue:582, 615 -->
				<div class="user-box-content flex min-w-0 grow flex-col gap-1 overflow-hidden">
					<template v-if="loading">
						<div
							v-for="n in 3"
							:key="n"
							class="h-4 w-48 animate-pulse rounded bg-gray-100 motion-reduce:animate-none dark:bg-gray-800"
							aria-hidden="true"
						/>
					</template>
					<template v-else-if="isNew === false && item">
						<p class="name m-0 truncate text-lg font-semibold text-gray-800 dark:text-white/90">
							{{ userName(item as Record<string, any>) }}
							<span v-if="item.title" class="title font-normal text-gray-500 dark:text-gray-400">, {{ item.title }}</span>
						</p>
						<p v-if="item.email" class="email m-0 flex items-center gap-1 text-theme-sm text-gray-500 dark:text-gray-400">
							<BoIcon name="alternate_email" size="sm" aria-hidden="true" />
							{{ item.email }}
						</p>
						<p
							v-if="item.location"
							class="location m-0 flex items-center gap-1 text-theme-sm text-gray-500 dark:text-gray-400"
						>
							<BoIcon name="place" size="sm" aria-hidden="true" />
							{{ item.location }}
						</p>
						<span
							v-if="item.role?.name"
							class="role-badge mt-1 inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-theme-xs font-medium"
							:class="[item.status, STATUS_BADGE[item.status] ?? STATUS_BADGE['draft']]"
						>
							{{ item.role.name }}
							<span class="sr-only">({{ $t(`fields.directus_users.status_${item.status}`) }})</span>
						</span>
					</template>
				</div>
			</div>

			<!-- Backoffice (owner 2026-12-06, D-223, recipe Q-57): above the form card, before the lockout notice. -->
			<BoNotice v-if="suspended" type="danger" class="suspended-notice">
				{{ $t('user_suspended_notice') }}
				<BoButton
					v-if="activateAllowed"
					class="ms-3"
					variant="secondary"
					size="sm"
					@click="confirmActivate = true"
				>
					{{ $t('user_activate') }}
				</BoButton>
			</BoNotice>

			<!-- Backoffice (spec 038, D-222.3, recipe Q-56): above the form card. -->
			<BoNotice v-if="lockedUntil" type="warning" class="lockout-notice">
				{{ $t('user_locked_until', { date: formatDate(lockedUntil, { type: 'timestamp' }) }) }}
				<BoButton class="ms-3" variant="secondary" size="sm" @click="confirmUnlock = true">
					{{ $t('unlock') }}
				</BoButton>
			</BoNotice>

			<BoForm
				ref="form"
				v-model="edits"
				card
				:disabled="isNew ? false : updateAllowed === false"
				:fields="fieldsFiltered"
				:loading="loading"
				:initial-values="user"
				:primary-key="primaryKey"
				:validation-errors="formValidationErrors"
			/>

			<!-- Backoffice (spec 029, D-207.4): passkeys, outside the form card (layout-patterns §8). -->
			<UserPasskeys
				v-if="isNew === false && item"
				:user-id="String(primaryKey)"
				:provider="item.provider ?? null"
				:is-current-user="item.id === currentUserId"
			/>

			<!-- Backoffice (spec 036, D-220.1): sign-in sessions, after the Passkeys card. -->
			<UserSessions
				v-if="isNew === false && item"
				:user-id="String(primaryKey)"
				:is-current-user="item.id === currentUserId"
			/>

			<!-- Backoffice (spec 037, D-221.2): named API tokens, after the Sessions card. -->
			<UserTokens
				v-if="isNew === false && item"
				:user-id="String(primaryKey)"
				:is-current-user="item.id === currentUserId"
				:user-name="userName(item as Record<string, any>)"
			/>
		</div>

		<BoDialog v-model:open="confirmDelete" :title="$t('delete_are_you_sure')">
			<template #actions>
				<BoButton variant="secondary" @click="confirmDelete = false">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="deleting" @click="deleteAndQuit">{{ $t('delete_label') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="confirmArchive" :title="isArchived ? $t('unarchive_confirm') : $t('archive_confirm')">
			<template #actions>
				<BoButton variant="secondary" @click="confirmArchive = false">{{ $t('cancel') }}</BoButton>
				<BoButton :loading="archiving" @click="toggleArchive">
					{{ isArchived ? $t('unarchive') : $t('archive') }}
				</BoButton>
			</template>
		</BoDialog>

		<!-- Backoffice (owner 2026-12-06, recipes Q-56, Q-57): Unlock and Activate ask first. -->
		<BoDialog
			v-model:open="confirmUnlock"
			:title="$t('user_unlock_confirm')"
			:description="$t('user_unlock_confirm_copy')"
			:fallback-focus="pageTitle()"
		>
			<template #actions>
				<BoButton variant="secondary" @click="confirmUnlock = false">{{ $t('cancel') }}</BoButton>
				<BoButton :loading="unlocking" @click="unlock">{{ $t('unlock') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog
			v-model:open="confirmActivate"
			:title="$t('user_activate_confirm')"
			:description="$t('user_activate_confirm_copy')"
			:fallback-focus="pageTitle()"
		>
			<template #actions>
				<BoButton variant="secondary" @click="confirmActivate = false">{{ $t('cancel') }}</BoButton>
				<BoButton :loading="activating" @click="activate">{{ $t('user_activate') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="confirmLeave" :title="$t('unsaved_changes')" :description="$t('unsaved_changes_copy')">
			<template #actions>
				<!-- Backoffice: the non-discarding button first, it gets the initial focus (D-76). -->
				<BoButton @click="confirmLeave = false">{{ $t('keep_editing') }}</BoButton>
				<BoButton variant="secondary" @click="discardAndLeave">{{ $t('discard_changes') }}</BoButton>
			</template>
		</BoDialog>

		<template #sidebar>
			<UserInfoSidebarDetail :is-new="isNew" :user="item" />
			<RevisionsSidebarDetail
				v-if="isNew === false && revisionsAllowed"
				ref="revisionsSidebarDetail"
				collection="directus_users"
				:primary-key="primaryKey"
				@revert="revert"
			/>
			<CommentsSidebarDetail v-if="isNew === false" collection="directus_users" :primary-key="primaryKey" />
		</template>
	</PrivateView>
</template>
