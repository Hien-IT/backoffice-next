<script setup lang="ts">
// Backoffice (spec 032, FR-008; D-214.2): the ten sync groups as checkboxes, for the groups to compare of the connect
// form and the groups to export of the export page.
import { useI18n } from 'vue-i18n';
import BoCheckbox from '../../../../../components/BoCheckbox.vue';
import { GROUP_KEYS, type GroupKey } from '../types.ts';

const groups = defineModel<GroupKey[]>({ required: true });
defineProps<{ legend: string; disabled?: boolean | undefined }>();

const { t } = useI18n();

function setGroup(group: GroupKey, on: boolean | null) {
	const next = new Set(groups.value);
	if (on) next.add(group);
	else next.delete(group);
	groups.value = GROUP_KEYS.filter((g) => next.has(g));
}
</script>

<template>
	<fieldset class="m-0 min-w-0 border-0 p-0">
		<legend class="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{{ legend }}</legend>
		<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
			<BoCheckbox
				v-for="group in GROUP_KEYS"
				:key="group"
				:model-value="groups.includes(group)"
				:label="t(`sync_group_${group}`)"
				:disabled="disabled"
				@update:model-value="setGroup(group, $event)"
			/>
		</div>
	</fieldset>
</template>
