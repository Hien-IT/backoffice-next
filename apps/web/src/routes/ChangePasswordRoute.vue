<!-- Backoffice (spec 034, D-217.3, contracts/web.md): the page a user with a temporary password must pass before any
other page (router/guard.ts). DR has no counterpart; the layout is the one of the TFA setup page (PublicView). -->
<script setup lang="ts">
import { useHead } from '@unhead/vue';
import { computed, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../api/sdk.ts';
import BoButton from '../components/BoButton.vue';
import BoIcon from '../components/BoIcon.vue';
import BoInput from '../components/BoInput.vue';
import BoNotice from '../components/BoNotice.vue';
import PasswordRules from '../components/PasswordRules.vue';
import { usePasswordRules } from '../composables/use-password-rules.ts';
import { useSafeRedirect } from '../composables/use-safe-redirect.ts';
import { type APIError, translateAPIError } from '../lang/index.ts';
import PublicView from '../layout/PublicView.vue';
import { useUserStore } from '../stores/user.ts';
import { passwordRuleErrors } from '../utils/password-rule-errors.ts';

const { t } = useI18n();
const router = useRouter();
const userStore = useUserStore();
const { redirect, resolveRedirect } = useSafeRedirect();

const password = ref('');
const confirm = ref('');
const saving = ref(false);
const error = ref<APIError | null>(null);
/** Set once the user tried to submit: the mismatch is not shown while the second field is still being typed. */
const submitted = ref(false);

const mismatch = computed(() => submitted.value && confirm.value !== password.value);
const canSave = computed(() => password.value !== '' && confirm.value !== '');

const errorText = computed(() => {
	if (!error.value) return null;
	const code = (error.value as { errors?: { extensions?: { code?: string } }[] }).errors?.[0]?.extensions?.code;
	if (code === 'FAILED_VALIDATION') return t('password_policy_not_met');
	if (code === 'INVALID_PAYLOAD') return t('password_same_as_current');
	return translateAPIError(error.value);
});

// Backoffice (spec 035, FR-040, FR-042, recipe Q-52): the rules checklist between the two inputs, read on mount for the
// signed-in user (nothing drawn when the API does not answer them), and one line per broken rule after a refusal.
const ruleErrors = computed(() => passwordRuleErrors(error.value));
const rulesId = useId();
const { rules, load: loadRules } = usePasswordRules(() => {
	const user = userStore.currentUser;
	return user && 'id' in user ? user.id : null;
});
onMounted(loadRules);

const query = router.currentRoute.value.query['redirect'];
if (typeof query === 'string') resolveRedirect(query);

function leave() {
	const user = userStore.currentUser;
	const fallback = (user && !('share' in user) && user.last_page) || '/login';

	// An allow-listed absolute URL (not the app's own) is left through window.location, like the TFA setup page.
	if (redirect.value && /^(https?:)?\/\//.test(redirect.value)) {
		window.location.href = redirect.value;
	} else {
		router.push(redirect.value ?? fallback);
	}
}

async function save() {
	submitted.value = true;
	error.value = null;
	if (!canSave.value || mismatch.value) return;

	saving.value = true;

	try {
		await sdk.request(
			requestEndpoint('/backoffice/users/me/password', { method: 'POST', body: { password: password.value } }),
		);

		userStore.passwordChangeRequired = false;
		userStore.passwordExpired = false;
		leave();
	} catch (err: unknown) {
		const code = (err as { errors?: { extensions?: { code?: string } }[] }).errors?.[0]?.extensions?.code;

		// The flag was turned off elsewhere (another tab, an administrator): read it again and go on.
		if (code === 'FORBIDDEN') {
			await userStore.hydrate();
			leave();
			return;
		}

		error.value = err as APIError;
	} finally {
		saving.value = false;
	}
}

useHead({ title: () => t('change_password') });
</script>

<template>
	<PublicView>
		<h1 class="mb-5 text-title-sm font-semibold text-gray-800 sm:text-title-md dark:text-white/90 sm:mb-8">
			{{ $t('change_password') }}
		</h1>

		<form novalidate class="flex flex-col gap-5" @submit.prevent="save">
			<p class="text-gray-700 dark:text-gray-400">
				{{ $t(userStore.passwordExpired ? 'change_password_expired_description' : 'change_password_description') }}
			</p>
			<div>
				<BoInput
					v-model="password"
					type="password"
					name="new-password"
					autocomplete="new-password"
					:label="$t('new_password')"
					:aria-describedby="rules ? rulesId : undefined"
					required
					autofocus
				/>
				<PasswordRules :id="rulesId" :rules :password />
			</div>
			<BoInput
				v-model="confirm"
				type="password"
				name="confirm-password"
				autocomplete="new-password"
				:label="$t('confirm_new_password')"
				:error="mismatch ? $t('passwords_do_not_match') : ''"
				required
			/>
			<BoNotice v-if="errorText" type="danger">
				{{ errorText }}
				<ul v-if="ruleErrors.length > 0" class="mt-2 list-disc space-y-1 ps-5 text-sm">
					<li v-for="(text, index) in ruleErrors" :key="index">{{ text }}</li>
				</ul>
			</BoNotice>
			<div class="flex items-center justify-between gap-4">
				<RouterLink
					to="/logout"
					class="rounded-sm text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400"
				>
					{{ $t('sign_out') }}
				</RouterLink>
				<BoButton type="submit" :loading="saving" :disabled="!canSave" class="ms-auto">{{ $t('save') }}</BoButton>
			</div>
		</form>

		<!-- Signed in, like the login page shows for an authenticated session. -->
		<template #notice>
			<BoIcon name="lock_open" size="sm" />
			{{ $t('authenticated') }}
		</template>
	</PublicView>
</template>
