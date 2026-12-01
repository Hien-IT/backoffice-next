<!-- Ported from directus/app/src/interfaces/input-hash/input-hash.vue -->
<script setup lang="ts">
// Backoffice: VInput is ../input/InputField.vue (port of v-input.vue); the stored hash never reaches the input
// (FR-066): the input starts empty and shows `value_securely_stored` with a lock icon while a hash is stored.
// Monospace font and the primary (hashed) / warning (open) lock colors as in DR, from the theme.
import { computed, inject, provide, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoIcon from '../../components/BoIcon.vue';
import { FORM_FIELD_A11Y } from '../../components/form/types.ts';
import PasswordRules from '../../components/PasswordRules.vue';
import { usePasswordRules } from '../../composables/use-password-rules.ts';
import InputField from '../input/InputField.vue';

const props = defineProps<{
	value: string | null;
	disabled?: boolean | undefined;
	nonEditable?: boolean | undefined;
	placeholder?: string | undefined;
	masked?: boolean | undefined;
	autocomplete?: string | undefined;
	collection?: string | undefined;
	field?: string | undefined;
	primaryKey?: string | number | null | undefined;
}>();

const emit = defineEmits(['input']);

defineOptions({
	inheritAttrs: false,
});

const { t } = useI18n();

const isHashed = ref(false);
const localValue = ref<string | null>(null);

const autocomplete = computed(() => {
	if (props.autocomplete) return props.autocomplete;

	if (props.masked) return 'new-password';

	return 'off';
});

const internalPlaceholder = computed(() => {
	return isHashed.value ? t('value_securely_stored') : props.placeholder;
});

watch(
	() => props.value,
	() => {
		isHashed.value = !!(props.value && props.value.length > 0);
	},
	{ immediate: true },
);

function emitValue(newValue: string) {
	emit('input', newValue);
	localValue.value = newValue;
}

const hashed = computed(() => isHashed.value && !localValue.value);

// Backoffice (spec 035, FR-040): the password rules checklist (recipe Q-52) under the password of an existing user.
// The rules are read on the first focus, so the user page sends no extra request while it loads; the input lists the
// checklist in aria-describedby next to the note and error of the form field.
const showRules = computed(
	() =>
		props.collection === 'directus_users' &&
		props.field === 'password' &&
		props.primaryKey != null &&
		props.primaryKey !== '+',
);

// One reader per user: the user page keeps this component when it opens another user.
const passwordRules = computed(() => {
	const key = props.primaryKey;
	return usePasswordRules(() => String(key));
});
const rules = computed(() => passwordRules.value.rules.value);
const rulesId = useId();
const a11y = inject(FORM_FIELD_A11Y, null);

if (a11y) {
	provide(
		FORM_FIELD_A11Y,
		computed(() => ({
			...a11y.value,
			describedBy:
				[a11y.value.describedBy, showRules.value && rules.value && rulesId].filter(Boolean).join(' ') || undefined,
		})),
	);
}

function onFocus() {
	if (showRules.value) passwordRules.value.load();
}
</script>

<template>
	<InputField
		:placeholder="internalPlaceholder"
		:disabled
		:non-editable
		:type="masked ? 'password' : 'text'"
		:autocomplete
		:model-value="localValue"
		class="font-[family-name:ui-monospace,SFMono-Regular,Menlo,monospace]"
		:class="{
			'[&_input]:placeholder:text-brand-500 dark:[&_input]:placeholder:text-brand-400':
				hashed && (!disabled || nonEditable),
		}"
		:data-hashed="hashed || undefined"
		@update:model-value="emitValue"
		@focus="onFocus"
	>
		<template #append>
			<BoIcon
				data-lock
				:name="hashed ? 'lock' : 'lock_open'"
				:class="
					disabled && !(hashed && nonEditable)
						? 'text-gray-500 dark:text-gray-400'
						: hashed
							? 'text-brand-500 dark:text-brand-400'
							: 'text-warning-600 dark:text-warning-500'
				"
			/>
		</template>
	</InputField>
	<PasswordRules v-if="showRules" :id="rulesId" :rules :password="localValue" />
</template>
