<script setup lang="ts">
// Backoffice (spec 042, contracts/web.md "A11y", recipe Q-60 question 5): a labelled SQL editor, the `input-code`
// interface with `language="sql"`. Its label, note and server error reach the CodeMirror input through
// FORM_FIELD_A11Y, as FormField does in a form.
// Owner change 2026-12-21: with a `vendor`, a hint of node-sql-parser shows under the editor 400 ms after the last
// change: a syntax error, or the tables and columns missing from the schema of the fields store (a warning, never an
// error: the parser may not know a form the database takes; Save stays open).
import { watchDebounced } from '@vueuse/core';
import { computed, provide, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import BoIcon from '../../../../../components/BoIcon.vue';
import { FORM_FIELD_A11Y } from '../../../../../components/form/types.ts';
import InputCode from '../../../../../interfaces/input-code/InputCode.vue';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { syntaxHint, type SyntaxHint } from '../syntax.ts';

const props = defineProps<{
	modelValue: string | null;
	label: string;
	note?: string;
	error?: string | undefined;
	vendor?: string | null;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const { t } = useI18n();
const uid = useId();
const ids = {
	input: `${uid}-input`,
	label: `${uid}-label`,
	note: `${uid}-note`,
	error: `${uid}-error`,
	syntax: `${uid}-syntax`,
};

const fieldsStore = useFieldsStore();
// Real columns per table: the fields store holds every table of the database for an admin (alias fields have no schema).
const schema = computed(() => {
	const tables = new Map<string, Set<string>>();
	for (const field of fieldsStore.fields) {
		if (!field.schema) continue;
		const table = field.collection.toLowerCase();
		if (!tables.has(table)) tables.set(table, new Set());
		tables.get(table)!.add(field.field.toLowerCase());
	}
	return tables;
});

const hint = ref<SyntaxHint | null>(null);
let checked = 0;

watchDebounced(
	() => [props.modelValue, props.vendor, schema.value] as const,
	async ([sql, vendor, tables]) => {
		const run = ++checked;
		const result = await syntaxHint(sql ?? '', vendor ?? null, tables).catch(() => null);
		if (run === checked) hint.value = result;
	},
	{ debounce: 400, immediate: true },
);

const hintText = computed(() => {
	const value = hint.value;
	if (!value) return '';
	if (value.kind === 'names') return t('custom_api_sql_unknown_names', { names: value.names.join(', ') });
	const { line, column, found } = value;
	return found === null
		? t('custom_api_sql_syntax_end', { line, column })
		: t('custom_api_sql_syntax', { line, column, found });
});

provide(
	FORM_FIELD_A11Y,
	computed(() => ({
		inputId: ids.input,
		labelId: ids.label,
		describedBy:
			[props.note && ids.note, props.error && ids.error, hintText.value && ids.syntax].filter(Boolean).join(' ') ||
			undefined,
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
			:id="ids.syntax"
			aria-live="polite"
			class="mb-0 flex items-center gap-1 text-theme-xs text-warning-700 dark:text-warning-400"
			:class="hintText ? 'mt-1.5' : ''"
		>
			<template v-if="hintText">
				<BoIcon name="warning" size="sm" />
				{{ hintText }}
			</template>
		</p>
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
