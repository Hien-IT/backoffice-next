<script setup lang="ts">
// Backoffice (spec 043, recipe Q-61): parent field, title, second line, then the order (only without a manual sort field).
import type { Field } from '@directus/types';
import BoInput from '../../components/BoInput.vue';
import BoSelect from '../../components/BoSelect.vue';

defineOptions({ inheritAttrs: false });

defineProps<{
	parentFields: Field[];
	parentField?: string | undefined;
	template?: string | undefined;
	subtitle?: string | undefined;
	fieldsInCollection: Field[];
	manualSortField?: string | null;
	sortField?: string | undefined;
	sortDirection: 'asc' | 'desc';
}>();

const emit = defineEmits<{
	'update:parentField': [value: string];
	'update:template': [value: string];
	'update:subtitle': [value: string];
	'update:sortField': [value: string];
	'update:sortDirection': [value: 'asc' | 'desc'];
}>();
</script>

<template>
	<div class="space-y-5">
		<p
			v-if="parentFields.length === 0"
			class="rounded-xl border border-dashed border-gray-300 px-4 py-3 text-theme-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
		>
			{{ $t('tree_no_parent_field') }}
		</p>
		<BoSelect
			v-else
			:label="$t('tree_parent_field')"
			:model-value="parentField ?? null"
			:items="parentFields.map((field) => ({ text: field.name, value: field.field }))"
			@update:model-value="emit('update:parentField', $event)"
		/>

		<BoInput
			:label="$t('display_template')"
			:model-value="template ?? ''"
			@update:model-value="emit('update:template', $event)"
		/>

		<BoInput
			:label="$t('tree_subtitle')"
			:model-value="subtitle ?? ''"
			@update:model-value="emit('update:subtitle', $event)"
		/>

		<template v-if="!manualSortField">
			<BoSelect
				:label="$t('tree_sort_by')"
				:model-value="sortField ?? null"
				:items="
					fieldsInCollection
						.filter((field) => field.type !== 'alias')
						.map((field) => ({ text: field.name, value: field.field }))
				"
				@update:model-value="emit('update:sortField', $event)"
			/>

			<BoSelect
				:label="$t('tree_sort_direction')"
				:model-value="sortDirection"
				:items="[
					{ text: $t('sort_asc'), value: 'asc' },
					{ text: $t('sort_desc'), value: 'desc' },
				]"
				@update:model-value="emit('update:sortDirection', $event as 'asc' | 'desc')"
			/>
		</template>
	</div>
</template>
