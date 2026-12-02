<script setup lang="ts">
// Backoffice (spec 032, contracts/web.md "Form kết nối", FR-002, FR-008, FR-034): URL and static admin token of the
// source, the groups to compare. The token field is a password field the browser is asked not to keep; nothing here is
// stored (the parent owns the refs and clears them). D-214.2: the source is either called by URL or read from an export
// file of it, picked with a button (the file input itself is hidden, as in the 031 upload dialog).
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../../components/BoButton.vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoRadio from '../../../../../components/BoRadio.vue';
import type { GroupKey } from '../types.ts';
import SyncGroupPicker from './SyncGroupPicker.vue';

const url = defineModel<string>('url', { required: true });
const token = defineModel<string>('token', { required: true });
const groups = defineModel<GroupKey[]>('groups', { required: true });
const mode = defineModel<'url' | 'file'>('mode', { required: true });

const props = defineProps<{ busy: boolean; fileName?: string | undefined }>();
const emit = defineEmits<{ compare: []; pick: [file: File | undefined] }>();

const { t } = useI18n();
const input = ref<HTMLInputElement>();

function onInput(event: Event) {
	const target = event.target as HTMLInputElement;
	emit('pick', target.files?.[0]);
	target.value = '';
}

const urlInvalid = computed(() => url.value.trim() !== '' && !/^https?:\/\/\S+$/i.test(url.value.trim()));
const valid = computed(
	() =>
		groups.value.length > 0 &&
		(mode.value === 'file' ? !!props.fileName : !urlInvalid.value && url.value.trim() !== '' && token.value !== ''),
);
</script>

<template>
	<form class="flex flex-col gap-5" :aria-busy="busy || undefined" @submit.prevent="valid && emit('compare')">
		<BoRadio
			:model-value="mode"
			:label="t('sync_source')"
			:items="[
				{ text: t('sync_source_by_url'), value: 'url' },
				{ text: t('sync_source_by_file'), value: 'file' },
			]"
			:columns="2"
			:disabled="busy"
			@update:model-value="mode = $event as 'url' | 'file'"
		/>

		<div v-if="mode === 'file'" class="flex flex-wrap items-center gap-3">
			<BoButton variant="secondary" icon="folder_open" :disabled="busy" @click="input?.click()">
				{{ t('sync_file_browse') }}
			</BoButton>
			<input
				ref="input"
				class="sr-only"
				type="file"
				tabindex="-1"
				aria-hidden="true"
				accept=".json,application/json"
				:disabled="busy"
				data-testid="sync-file-input"
				@change="onInput"
			/>
			<p
				v-if="fileName"
				class="text-theme-sm m-0 font-medium wrap-anywhere text-gray-800 dark:text-white/90"
				data-testid="sync-file-name"
			>
				{{ fileName }}
			</p>
			<p v-else class="m-0 text-sm text-gray-500 dark:text-gray-400">{{ t('sync_file_hint') }}</p>
		</div>

		<div v-else class="grid gap-4 md:grid-cols-2">
			<BoInput
				v-model="url"
				type="url"
				inputmode="url"
				autocomplete="off"
				:label="t('sync_source_url')"
				placeholder="https://stg.example.com"
				:invalid="urlInvalid"
				v-bind="urlInvalid ? { error: t('sync_error_url') } : {}"
				:disabled="busy"
			/>
			<BoInput v-model="token" type="password" autocomplete="off" :label="t('sync_source_token')" :disabled="busy" />
		</div>

		<SyncGroupPicker v-model="groups" :legend="t('sync_groups')" :disabled="busy" />

		<div>
			<BoButton type="submit" icon="compare_arrows" :loading="busy" :disabled="!valid">
				{{ t('sync_compare') }}
			</BoButton>
		</div>
	</form>
</template>
