<script setup lang="ts">
// Backoffice (spec 042, contracts/web.md "A11y", recipe Q-60 question 5): a labelled SQL editor, the `input-code`
// interface with `language="sql"`. Its label, note and server error reach the CodeMirror input through
// FORM_FIELD_A11Y, as FormField does in a form (one provide per editor, so each step has its own).
import { computed, provide, useId } from 'vue';
import BoIcon from '../../../../../components/BoIcon.vue';
import { FORM_FIELD_A11Y } from '../../../../../components/form/types.ts';
import InputCode from '../../../../../interfaces/input-code/InputCode.vue';

const props = defineProps<{ modelValue: string | null; label: string; note?: string; error?: string | undefined }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const uid = useId();
const ids = { input: `${uid}-input`, label: `${uid}-label`, note: `${uid}-note`, error: `${uid}-error` };

provide(
	FORM_FIELD_A11Y,
	computed(() => ({
		inputId: ids.input,
		labelId: ids.label,
		describedBy: [props.note && ids.note, props.error && ids.error].filter(Boolean).join(' ') || undefined,
		invalid: !!props.error,
	})),
);
</script>

<template>
	<div class="sql-editor">
		<label :id="ids.label" :for="ids.input" class="mb-1.5 block text-sm font-semibold text-gray-800 dark:text-white/90">
			{{ label }}
		</label>
		<InputCode :value="modelValue ?? ''" language="sql" @input="emit('update:modelValue', $event ?? '')" />
		<p v-if="note" :id="ids.note" class="mt-1 mb-0 text-theme-xs text-gray-500 dark:text-gray-400">{{ note }}</p>
		<p
			v-if="error"
			:id="ids.error"
			role="alert"
			class="mt-1.5 mb-0 flex items-center gap-1 text-theme-xs text-error-600 dark:text-error-400"
		>
			<BoIcon name="error" size="sm" />
			{{ error }}
		</p>
	</div>
</template>
