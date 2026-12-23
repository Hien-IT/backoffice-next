<script setup lang="ts">
// Backoffice (spec 043, recipe Q-62): the item count and, next to it, how many items have no start date (FR-026).
// Always in the DOM (`role="status"`) like the tabular layout.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ inheritAttrs: false });

const { showingCount, withoutStart = 0 } = defineProps<{
	showingCount?: string | undefined;
	withoutStart?: number;
}>();

const { t, n } = useI18n();

const text = computed(() =>
	[showingCount, withoutStart > 0 && t('timeline_without_start', { count: n(withoutStart) }, withoutStart)]
		.filter(Boolean)
		.join(' · '),
);
</script>

<template>
	<span role="status" aria-live="polite" class="text-theme-sm text-gray-500 max-sm:sr-only dark:text-gray-400">
		{{ text }}
	</span>
</template>
