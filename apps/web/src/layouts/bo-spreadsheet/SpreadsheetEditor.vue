<script setup lang="ts">
// Backoffice (spec 043, FR-036, FR-043, recipe Q-63): the interface of a field over its cell. The row keeps its height.
import { useEventListener } from '@vueuse/core';
import { computed, nextTick, onMounted, provide, useId, useTemplateRef } from 'vue';
import FormFieldInterface from '../../components/form/FormFieldInterface.vue';
import { FORM_FIELD_A11Y, type FormField } from '../../components/form/types.ts';

const props = defineProps<{
	field: FormField;
	modelValue: unknown;
	label: string;
	error?: string | undefined;
	primaryKey: string | number;
}>();

const emit = defineEmits<{
	'update:modelValue': [value: unknown];
	/** `focus`: where the focus goes then; null when the user already moved it. */
	accept: [focus: 'cell' | 'next' | 'previous' | null];
	cancel: [];
}>();

const id = useId();
const root = useTemplateRef<HTMLElement>('root');

provide(
	FORM_FIELD_A11Y,
	computed(() => ({
		inputId: `${id}-input`,
		labelId: `${id}-label`,
		describedBy: props.error ? `${id}-error` : undefined,
		invalid: !!props.error,
	})),
);

onMounted(async () => {
	await nextTick();
	root.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	const control = root.value?.querySelector<HTMLElement>('input, textarea, button');
	control?.focus();
	if (control instanceof HTMLInputElement) control.select();
});

function accept(focus: 'cell' | 'next' | 'previous' | null) {
	// Text a number input cannot read: it reports an empty value, which must not replace the number.
	if (root.value?.querySelector<HTMLInputElement>('input')?.validity.badInput) return;
	emit('accept', focus);
}

/** Capture phase: before the control acts on Enter. An open list or picker keeps its keys (FR-043). */
function onKeydown(event: KeyboardEvent) {
	if (event.isComposing) return;
	// Selects the text of the control, not every row.
	if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') return event.stopPropagation();
	if (root.value?.querySelector('[aria-expanded="true"]')) return;

	const inTextarea = event.target instanceof HTMLTextAreaElement;

	if (event.key === 'Escape') emit('cancel');
	else if (event.key === 'Enter' && !(inTextarea && event.shiftKey)) accept('cell');
	else if (event.key === 'Tab') accept(event.shiftKey ? 'previous' : 'next');
	else return;

	event.preventDefault();
	event.stopPropagation();
}

/** The last press since the editor opened: what takes no focus, such as the empty page, is not named by `focusout`. */
let pressed: Element | null = null;

useEventListener(
	document,
	'mousedown',
	({ target }) => {
		pressed = target as Element;
		// The focus is in the list or picker of the control: no `focusout` of the control follows.
		if (!root.value?.contains(document.activeElement)) leave(pressed);
	},
	{ capture: true },
);

const onFocusout = (event: FocusEvent) => leave((event.relatedTarget as Element | null) ?? pressed);

/** Going to something else keeps the value, except to what the control itself opened or a dialog. */
function leave(to: Element | null) {
	if (!to || root.value?.contains(to)) return;
	if (to.closest('[data-reka-popper-content-wrapper], [data-reka-focus-guard], [role="dialog"], [role="listbox"]'))
		return;
	accept(null);
}
</script>

<template>
	<!-- The control is 1 px higher than the row: in the last one it ends with the row, or the table would scroll. -->
	<!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- keys of the control inside -->
	<div
		ref="root"
		data-grid-editor
		class="absolute start-0 -top-px z-1 w-full in-[tr:last-child]:-top-0.5 rounded-lg bg-white text-start whitespace-normal dark:bg-gray-900"
		@keydown.capture="onKeydown"
		@focusout="onFocusout"
	>
		<label :id="`${id}-label`" :for="`${id}-input`" class="sr-only">{{ label }}</label>
		<FormFieldInterface
			:field="field"
			:model-value="modelValue as any"
			:primary-key="primaryKey"
			@update:model-value="emit('update:modelValue', $event)"
		/>
		<p v-if="error" :id="`${id}-error`" class="px-1 py-1 text-theme-xs text-error-600 dark:text-error-400">
			{{ error }}
		</p>
	</div>
</template>
