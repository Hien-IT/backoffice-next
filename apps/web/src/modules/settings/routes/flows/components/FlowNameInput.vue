<script setup lang="ts">
// Backoffice (spec 045, D-251.2, recipe Q-66): the name of a flow, typed or a translation key chosen or created
// (`$t:<key>`), as field labels have; the idea is from DR 12 PR 27472. The control is the `system-input-translated-string`
// interface, labelled through FORM_FIELD_A11Y as in a form.
import { computed, provide } from 'vue';
import { FORM_FIELD_A11Y } from '../../../../../components/form/types.ts';
import InputTranslatedString from '../../../../../interfaces/_system/system-input-translated-string/InputTranslatedString.vue';

const { autofocus = false } = defineProps<{ label: string; placeholder: string; autofocus?: boolean }>();
const name = defineModel<string | null>({ required: true });

const inputId = 'flow-drawer-name';
const labelId = `${inputId}-label`;
provide(
	FORM_FIELD_A11Y,
	computed(() => ({ inputId, labelId, describedBy: undefined, invalid: false })),
);

// A chosen key shows as a button that clears it: a click on a label `for` it would clear the name.
const labelFor = computed(() => (name.value?.startsWith('$t:') ? undefined : inputId));
</script>

<template>
	<div>
		<label :id="labelId" :for="labelFor" class="mb-1.5 block text-sm font-semibold text-gray-800 dark:text-white/90">
			{{ label }}
			<span class="text-error-600 dark:text-error-400" aria-hidden="true">*</span>
			<span class="sr-only">({{ $t('required') }})</span>
		</label>
		<InputTranslatedString :value="name" :autofocus="autofocus" :placeholder="placeholder" @input="name = $event" />
	</div>
</template>
