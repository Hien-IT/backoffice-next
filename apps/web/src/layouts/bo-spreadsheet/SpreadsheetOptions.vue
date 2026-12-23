<script setup lang="ts">
// Backoffice (spec 043, recipe Q-63): the options of the tabular layout without the smallest row height.
import BoSelect from '../../components/BoSelect.vue';

defineOptions({ inheritAttrs: false });

defineProps<{ tableSpacing: 'compact' | 'cozy' | 'comfortable' }>();

const emit = defineEmits<{ 'update:tableSpacing': [value: 'cozy' | 'comfortable'] }>();
</script>

<template>
	<BoSelect
		:label="$t('layouts.tabular.spacing')"
		:model-value="tableSpacing === 'comfortable' ? 'comfortable' : 'cozy'"
		:items="[
			{ text: $t('layouts.tabular.cozy'), value: 'cozy' },
			{ text: $t('layouts.tabular.comfortable'), value: 'comfortable' },
		]"
		@update:model-value="emit('update:tableSpacing', $event as 'cozy' | 'comfortable')"
	/>
</template>
