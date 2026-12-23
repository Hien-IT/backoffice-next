<script setup lang="ts">
// Backoffice (spec 043): the item count of the tree, always in the DOM (`role="status"`) like the tabular layout.
defineOptions({ inheritAttrs: false });

defineProps<{ showingCount?: string | undefined }>();
</script>

<template>
	<span
		role="status"
		aria-live="polite"
		class="whitespace-nowrap text-theme-sm text-gray-500 max-sm:sr-only dark:text-gray-400"
	>
		{{ showingCount }}
	</span>
</template>
