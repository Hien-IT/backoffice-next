<script setup lang="ts">
// Backoffice (spec 042, contracts/web.md "Khung chạy thử", recipe Q-60 question 8): the test run of a GET endpoint.
// One input per declared parameter; Run sends the statement and parameters being edited (not saved) with the timeout
// of the form to POST /backoffice/custom-apis/test. Results: a status line (role status), then Table and JSON tabs in
// keyboard-reachable scroll regions; a database error is a danger notice with the code and the message block of Q-59.
// Save-time errors go back to the form (`validation`), as when saving. Nothing is kept: leaving the page drops it.
import { computed, nextTick, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { requestEndpoint, sdk } from '../../../../../api/sdk.ts';
import BoButton from '../../../../../components/BoButton.vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoNotice from '../../../../../components/BoNotice.vue';
import BoTabs from '../../../../../components/BoTabs.vue';
import { VALIDATION_TYPES } from '../../../../../constants.ts';
import { translateAPIError } from '../../../../../lang/index.ts';
import { cleanParam, type Param } from '../custom-api.ts';

const props = defineProps<{ sql: string | null; params: Param[]; timeout: number }>();
const emit = defineEmits<{ validation: [errors: { extensions?: Record<string, any> }[]] }>();

type ApiError = { message?: string; extensions?: Record<string, any> };

const { t } = useI18n();
const uid = useId();

const values = ref<Record<string, string>>({});
const running = ref(false);
const result = ref<{ rows: Record<string, unknown>[]; duration_ms: number } | null>(null);
const database = ref<{ message: string; code: string | null } | null>(null);
const failure = ref<string | null>(null);
const tab = ref('table');
const runButton = ref<{ $el: HTMLElement } | null>(null);

const named = computed(() => props.params.filter((param) => param.name !== ''));
const columns = computed(() => Object.keys(result.value?.rows[0] ?? {}));

const status = computed(() => {
	if (running.value) return t('loading');
	if (!result.value) return '';
	if (result.value.rows.length === 0) return t('custom_api_test_no_rows');
	return t('custom_api_test_result', { rows: result.value.rows.length, ms: result.value.duration_ms });
});

function payloadValues() {
	const out: Record<string, unknown> = {};

	for (const param of named.value) {
		const value = values.value[param.name] ?? '';
		if (value === '') continue;
		// shortcut: a list value is split at commas, so an item holding a comma cannot be tested here; one input per item if asked.
		out[param.name] = param.array
			? value
					.split(',')
					.map((v) => v.trim())
					.filter(Boolean)
			: value;
	}

	return out;
}

async function run() {
	// contracts/web.md: focus stays after a test run, but the loading BoButton is disabled meanwhile and drops it to body.
	const hadFocus = runButton.value?.$el === document.activeElement;
	running.value = true;
	result.value = null;
	database.value = null;
	failure.value = null;

	try {
		result.value = await sdk.request(
			requestEndpoint('/backoffice/custom-apis/test', {
				method: 'POST',
				body: {
					sql: props.sql ?? '',
					params: props.params.map(cleanParam),
					values: payloadValues(),
					timeout: props.timeout,
				},
			}),
		);
		emit('validation', []);
	} catch (error) {
		const errors = ((error as { errors?: ApiError[] })?.errors ?? []) as ApiError[];
		const validation = errors.filter((err) => VALIDATION_TYPES.includes(err.extensions?.['code']));
		const dbError = errors.find((err) => err.extensions?.['database_code'] !== undefined);
		emit('validation', validation);

		if (dbError)
			database.value = { message: dbError.message ?? '', code: dbError.extensions?.['database_code'] ?? null };
		else if (validation.length > 0) failure.value = t('custom_api_test_invalid');
		else failure.value = errors[0]?.extensions?.['reason'] ?? translateAPIError(error as never);
	} finally {
		running.value = false;

		if (hadFocus && (document.activeElement === document.body || document.activeElement === null)) {
			await nextTick();
			runButton.value?.$el.focus();
		}
	}
}

function cell(value: unknown): { text: string; isNull: boolean } {
	if (value === null || value === undefined) return { text: 'NULL', isNull: true };
	if (typeof value === 'object') return { text: JSON.stringify(value), isNull: false };
	return { text: String(value), isNull: false };
}

const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
const SCROLLER = `max-w-full overflow-x-auto rounded-xl border border-gray-200 custom-scrollbar dark:border-gray-800 ${FOCUS}`;
const TH = 'px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400';
</script>

<template>
	<div class="test-run flex flex-col gap-4">
		<p class="m-0 text-sm text-gray-500 dark:text-gray-400">{{ $t('custom_api_test_note') }}</p>

		<div v-if="named.length > 0" class="grid gap-4 md:grid-cols-3">
			<BoInput
				v-for="param in named"
				:key="param.name"
				:model-value="values[param.name] ?? ''"
				class="font-mono"
				:label="param.name"
				autocomplete="off"
				@update:model-value="values[param.name] = $event"
			/>
		</div>

		<div class="flex flex-wrap items-center gap-3">
			<BoButton ref="runButton" variant="secondary" icon="play_arrow" :loading="running" @click="run">
				{{ $t('custom_api_test_run') }}
			</BoButton>
			<p :id="`${uid}-status`" role="status" class="m-0 text-sm text-gray-500 dark:text-gray-400">{{ status }}</p>
		</div>

		<BoNotice v-if="database" type="danger" role="alert" class="test-error">
			<p class="m-0 font-medium">{{ $t('custom_api_test_error') }}</p>
			<p v-if="database.code" class="m-0 mt-1">{{ $t('custom_api_test_code', { code: database.code }) }}</p>
			<pre
				tabindex="0"
				:aria-label="$t('type_change_database_message')"
				:class="FOCUS"
				class="mt-2 mb-0 max-h-32 overflow-auto rounded font-mono text-theme-xs whitespace-pre-wrap wrap-anywhere"
				>{{ database.message }}</pre
			>
		</BoNotice>

		<BoNotice v-else-if="failure" type="danger" role="alert">{{ failure }}</BoNotice>

		<BoTabs
			v-if="result && result.rows.length > 0"
			v-model="tab"
			:items="[
				{ value: 'table', label: $t('custom_api_test_table') },
				{ value: 'json', label: $t('custom_api_test_json') },
			]"
		>
			<template #content="{ item }">
				<div
					v-if="item.value === 'table'"
					tabindex="0"
					role="region"
					:aria-label="$t('custom_api_test_results_region')"
					:class="SCROLLER"
				>
					<table class="min-w-full">
						<thead class="border-b border-gray-100 dark:border-gray-800">
							<tr>
								<th v-for="column in columns" :key="column" scope="col" :class="TH">{{ column }}</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-gray-100 dark:divide-gray-800">
							<tr v-for="(row, index) in result.rows" :key="index">
								<td
									v-for="column in columns"
									:key="column"
									class="px-4 py-3 text-theme-sm whitespace-nowrap text-gray-800 dark:text-white/90"
								>
									<span
										class="block max-w-80 truncate"
										:class="{ 'text-gray-500 dark:text-gray-400': cell(row[column]).isNull }"
										:title="cell(row[column]).text"
									>
										{{ cell(row[column]).text }}
									</span>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
				<pre
					v-else
					tabindex="0"
					role="region"
					:aria-label="$t('custom_api_test_results_region')"
					:class="SCROLLER"
					class="m-0 p-4 font-mono text-theme-xs text-gray-800 dark:text-white/90"
					>{{ JSON.stringify(result.rows, null, 2) }}</pre
				>
			</template>
		</BoTabs>
	</div>
</template>
