<script setup lang="ts">
// Backoffice (D-242, owner 2026-12-24): the quick language button, next to the notifications bell of the sidebar and at
// the top of the card of the public pages. One press goes to the language on its face (as the switch of the
// documentation); DR only has the Language field of the user page, which keeps the full list. A signed-in user who may
// not update their own `language` gets no button.
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { isFieldAllowed } from '../composables/use-permissions/utils/is-field-allowed.ts';
import { showUnexpectedError } from '../composables/use-notices.ts';
import { usePermissionsStore } from '../stores/permissions.ts';
import { useUserStore } from '../stores/user.ts';

// shortcut: a toggle between the two languages with strings (D-46), make it a menu when a third one is bundled.
const LANGUAGES = {
	'en-US': { code: 'EN', name: 'English' },
	'vi-VN': { code: 'VI', name: 'Tiếng Việt' },
} as const;

const { locale } = useI18n();
const userStore = useUserStore();
const permissionsStore = usePermissionsStore();

const target = computed(() => (locale.value === 'vi-VN' ? 'en-US' : 'vi-VN'));

const allowed = computed(() => {
	const user = userStore.currentUser;
	if (!user || 'share' in user || userStore.isAdmin) return true;
	const permission = permissionsStore.getPermission('directus_users', 'update');
	return !!permission && isFieldAllowed(permission, 'language');
});

const saving = ref(false);

// The button is not disabled while saving: it would lose the focus.
async function switchLanguage() {
	if (saving.value) return;
	saving.value = true;

	try {
		await userStore.switchLanguage(target.value);
	} catch (error) {
		showUnexpectedError(error);
	} finally {
		saving.value = false;
	}
}
</script>

<template>
	<button
		v-if="allowed"
		type="button"
		:lang="target"
		:aria-label="`${LANGUAGES[target].code} – ${LANGUAGES[target].name}`"
		:title="LANGUAGES[target].name"
		class="flex size-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-theme-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white dark:focus-visible:outline-brand-400"
		data-testid="language-switch"
		@click="switchLanguage"
	>
		{{ LANGUAGES[target].code }}
	</button>
</template>
