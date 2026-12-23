<script setup lang="ts">
// Backoffice (spec 043, recipe Q-62): title, start and end date field, color field, time scale. "Deselect" as in the
// calendar options.
import type { Field } from '@directus/types';
import { useI18n } from 'vue-i18n';
import BoInput from '../../components/BoInput.vue';
import BoSelect from '../../components/BoSelect.vue';
import { SCALES, type Scale } from './types.ts';

defineOptions({ inheritAttrs: false });

defineProps<{
	dateFields: Field[];
	colorFields: Field[];
	template?: string | undefined;
	startDateField?: string | undefined;
	endDateField?: string | undefined;
	colorField?: string | undefined;
	scale: Scale;
}>();

const emit = defineEmits<{
	'update:template': [value: string];
	'update:startDateField': [value: string];
	'update:endDateField': [value: string | undefined];
	'update:colorField': [value: string | undefined];
	'update:scale': [value: Scale];
}>();

const { t } = useI18n();

const DESELECT = '__deselect__';

const choices = (fields: Field[]) => fields.map((field) => ({ text: field.name, value: field.field }));

const optional = (fields: Field[], selected: string | undefined) =>
	selected ? [{ text: t('deselect'), value: DESELECT }, ...choices(fields)] : choices(fields);

const fromSelect = (value: string) => (value === DESELECT ? undefined : value);
</script>

<template>
	<div class="space-y-5">
		<p
			v-if="dateFields.length === 0"
			class="rounded-xl border border-dashed border-gray-300 px-4 py-3 text-theme-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
		>
			{{ $t('timeline_no_date_field') }}
		</p>
		<template v-else>
			<BoInput
				:label="$t('display_template')"
				:model-value="template ?? ''"
				@update:model-value="emit('update:template', $event)"
			/>

			<BoSelect
				:label="$t('layouts.calendar.start_date_field')"
				:model-value="startDateField ?? null"
				:items="choices(dateFields)"
				@update:model-value="emit('update:startDateField', $event)"
			/>

			<BoSelect
				:label="$t('layouts.calendar.end_date_field')"
				:placeholder="$t('layouts.calendar.optional')"
				:model-value="endDateField ?? null"
				:items="optional(dateFields, endDateField)"
				@update:model-value="emit('update:endDateField', fromSelect($event))"
			/>

			<BoSelect
				:label="$t('calendar_color_field')"
				:placeholder="$t('layouts.calendar.optional')"
				:model-value="colorField ?? null"
				:items="optional(colorFields, colorField)"
				@update:model-value="emit('update:colorField', fromSelect($event))"
			/>

			<BoSelect
				:label="$t('timeline_scale')"
				:model-value="scale"
				:items="SCALES.map((value) => ({ text: $t(`timeline_scale_${value}`), value }))"
				@update:model-value="emit('update:scale', $event as Scale)"
			/>
		</template>
	</div>
</template>
