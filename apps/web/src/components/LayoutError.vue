<script setup lang="ts">
// The `error` slot of a layout on a collection page: the notice of DR's content collection route (Unexpected Error, the
// error code, Reset Page Preferences). D-227: also on the users, files, activity, presets and translations pages,
// where DR shows a blank page (a stale preset, e.g. sorted by a deleted field, answers 403 to every list request).
import { extractErrorCode } from '../utils/extract-error-code.ts';
import BoButton from './BoButton.vue';
import BoInfo from './BoInfo.vue';

defineProps<{ error: unknown; reset: () => unknown }>();
</script>

<template>
	<BoInfo type="danger" :title="$t('unexpected_error')" icon="error">
		{{ $t('unexpected_error_copy') }}

		<template #append>
			<!-- Backoffice: v-error shows the error code; the full error stays in the console. -->
			<code class="rounded-lg bg-gray-100 px-3 py-1 text-theme-xs text-gray-700 dark:bg-white/5 dark:text-white/80">
				{{ extractErrorCode(error) }}
			</code>

			<BoButton variant="secondary" @click="reset">
				{{ $t('reset_page_preferences') }}
			</BoButton>
		</template>
	</BoInfo>
</template>
