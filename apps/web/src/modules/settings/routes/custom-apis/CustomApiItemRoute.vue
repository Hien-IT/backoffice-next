<script setup lang="ts">
// Backoffice (spec 042, D-237, contracts/web.md "Form", recipe Q-60): create and edit a Custom API. Cards stacked:
// Endpoint, Parameters, SQL Statement or Steps, Access Policies, and the Test Run for GET. Save POST/PATCH with the part
// of the chosen method (question 13: the SQL and the steps stay on the page while it is open), server validation errors
// under their control and a summary notice at the top that gets the focus; delete asks first. 503: only the reason.
// Hidden when the probe says no (DR or flag off 404, non-admin 403): the Settings not-found page.
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { requestEndpoint, sdk } from '../../../../api/sdk.ts';
import BoButton from '../../../../components/BoButton.vue';
import BoDialog from '../../../../components/BoDialog.vue';
import BoIcon from '../../../../components/BoIcon.vue';
import BoInfo from '../../../../components/BoInfo.vue';
import BoInput from '../../../../components/BoInput.vue';
import BoMultiSelect from '../../../../components/BoMultiSelect.vue';
import BoNotice from '../../../../components/BoNotice.vue';
import BoSelect from '../../../../components/BoSelect.vue';
import { useCustomApis } from '../../../../composables/use-custom-apis.ts';
import { useEditsGuard } from '../../../../composables/use-edits-guard.ts';
import { notify, showUnexpectedError } from '../../../../composables/use-notices.ts';
import { useShortcut } from '../../../../composables/use-shortcut.ts';
import { translateAPIError, type APIError } from '../../../../lang/index.ts';
import PrivateView from '../../../../layout/PrivateView.vue';
import { fetchAll } from '../../../../utils/fetch-all.ts';
import { translateString } from '../../../../utils/translate-object-values.ts';
import ContentNotFound from '../../../content/routes/ContentNotFound.vue';
import SettingsNavigation from '../../components/SettingsNavigation.vue';
import ParamList from './components/ParamList.vue';
import SqlEditor from './components/SqlEditor.vue';
import StepList from './components/StepList.vue';
import TestRunPanel from './components/TestRunPanel.vue';
import { type Endpoint, errorKey, type Method, METHODS, newEndpoint, newStep, payloadFor } from './custom-api.ts';

const props = defineProps<{ primaryKey: string }>();

const ENDPOINT = '/backoffice/custom-apis';
const LIST = '/settings/custom-apis';

type ApiError = { message?: string; extensions?: Record<string, any> };

const { t, te } = useI18n();
const router = useRouter();
const uid = useId();
const { available, unsupported, ready } = useCustomApis();

const isNew = computed(() => props.primaryKey === '+');

const probed = ref(false);
const loading = ref(false);
const original = ref<Endpoint | null>(null);
const form = ref<Endpoint>(newEndpoint());
const policies = ref<{ id: string; name: string }[]>([]);
const saving = ref(false);
const serverErrors = ref<Record<string, string>>({});
const summary = ref<string | null>(null);
const summaryEl = useTemplateRef<HTMLElement>('summaryEl');

const baseline = computed(() => JSON.stringify(payloadFor(original.value ?? newEndpoint())));
const hasEdits = computed(() => JSON.stringify(payloadFor(form.value)) !== baseline.value);

ready.then(async (ok) => {
	probed.value = true;
	if (!ok || unsupported.value) return;
	loading.value = true;

	try {
		const [list, item] = await Promise.all([
			fetchAll<{ id: string; name: string }>('/policies', { params: { fields: ['id', 'name'], sort: ['name'] } }),
			isNew.value ? null : sdk.request<Endpoint>(requestEndpoint(`${ENDPOINT}/${props.primaryKey}`)),
		]);

		policies.value = list;

		if (item) {
			// Plan point 22: ids of deleted policies are dropped when the form loads, the next save writes a clean list.
			const known = new Set(list.map((p) => p.id));
			const clean = { ...item, policies: (item.policies ?? []).filter((id) => known.has(id)) };
			original.value = clean;
			form.value = { ...clean, sql: clean.sql ?? '', steps: clean.steps ?? null };
		}
	} catch (error) {
		showUnexpectedError(error);
	} finally {
		loading.value = false;
	}
});

const title = computed(() => {
	if (isNew.value) return t('custom_api_create');
	if (loading.value) return t('loading');
	return original.value?.name || t('settings_custom_apis');
});

function set<K extends keyof Endpoint>(key: K, value: Endpoint[K]) {
	form.value = { ...form.value, [key]: value };
}

function setMethod(method: Method) {
	// Question 13: the steps a POST or PATCH needs start with one empty step; the SQL and the steps stay while open.
	const steps = method !== 'GET' && (form.value.steps ?? []).length === 0 ? [newStep()] : form.value.steps;
	form.value = { ...form.value, method, steps };
}

const toNumber = (value: string) => (value.trim() === '' ? (null as unknown as number) : Number(value));

// Question 13: a body parameter left when the method is GET is marked under its Location.
const clientErrors = computed<Record<string, string>>(() =>
	form.value.method !== 'GET'
		? {}
		: Object.fromEntries(
				form.value.params.flatMap((param, i) =>
					param.in === 'body' ? [[`params.${i}.in`, t('custom_api_error_param_rule')]] : [],
				),
			),
);
const errors = computed<Record<string, string>>(() => ({ ...serverErrors.value, ...clientErrors.value }));
const err = (key: string) => errors.value[key] ?? '';

const methodItems = METHODS.map((value) => ({ text: value, value }));
const statusItems = computed(() => [
	{ text: t('custom_api_status_active'), value: 'active' },
	{ text: t('custom_api_status_inactive'), value: 'inactive' },
]);
// The Public policy is named $t:public_label.
const policyItems = computed(() => policies.value.map((p) => ({ text: translateString(p.name), value: p.id })));

function textOf(error: ApiError): string {
	const ext = error.extensions ?? {};
	if (ext['code'] === 'RECORD_NOT_UNIQUE') return t('custom_api_error_path_unique');
	const key = errorKey(ext['type'], te);
	return key ? t(key, { invalid: ext['invalid'] ?? '' }) : t('custom_api_error_unknown', { type: ext['type'] ?? '' });
}

/** Server validation errors → their controls (field path), the rest in the summary. */
function setServerErrors(list: ApiError[]) {
	const byField: Record<string, string> = {};

	for (const error of list) {
		const field = error.extensions?.['code'] === 'RECORD_NOT_UNIQUE' ? 'path' : error.extensions?.['field'];
		if (typeof field === 'string' && !byField[field]) byField[field] = textOf(error);
	}

	serverErrors.value = byField;
}

async function showSummary(text: string) {
	summary.value = text;
	await nextTick();
	summaryEl.value?.focus();
}

useShortcut('meta+s', () => {
	if (hasEdits.value) save();
});

const { confirmLeave, leaveTo } = useEditsGuard(hasEdits);

async function save() {
	saving.value = true;
	summary.value = null;
	serverErrors.value = {};

	try {
		const body = payloadFor(form.value);
		await sdk.request(
			isNew.value
				? requestEndpoint(ENDPOINT, { method: 'POST', body })
				: requestEndpoint(`${ENDPOINT}/${props.primaryKey}`, { method: 'PATCH', body }),
		);

		notify({ title: t(isNew.value ? 'item_create_success' : 'item_update_success', 1) });
		original.value = form.value;
		router.push(LIST);
	} catch (error) {
		const list = ((error as { errors?: ApiError[] })?.errors ?? []) as ApiError[];
		const validation = list.filter((e) => ['FAILED_VALIDATION', 'RECORD_NOT_UNIQUE'].includes(e.extensions?.['code']));
		setServerErrors(validation);

		if (validation.length > 0) showSummary(t('custom_api_save_failed'));
		else showSummary(list[0]?.extensions?.['reason'] ?? translateAPIError(error as never));
	} finally {
		saving.value = false;
	}
}

function onTestValidation(list: ApiError[]) {
	setServerErrors(list);
}

const confirmDelete = ref(false);
const deleting = ref(false);
const deleteError = ref<APIError | null>(null);

async function deleteAndQuit() {
	if (deleting.value) return;
	deleting.value = true;
	deleteError.value = null;

	try {
		await sdk.request(requestEndpoint(`${ENDPOINT}/${props.primaryKey}`, { method: 'DELETE' }));
		notify({ title: t('item_delete_success', 1) });
		original.value = form.value;
		confirmDelete.value = false;
		router.replace(LIST);
	} catch (error) {
		deleteError.value = error as APIError;
	} finally {
		deleting.value = false;
	}
}

function discardAndLeave() {
	if (!leaveTo.value) return;
	form.value = original.value ?? newEndpoint();
	confirmLeave.value = false;
	router.push(leaveTo.value);
}

const id = (key: string) => `${uid}-${key}`;
const CARD = 'rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]';
const CARD_TITLE = 'm-0 px-6 py-5 text-base font-medium text-gray-800 dark:text-white/90';
const CARD_BODY = 'border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800';
const NOTE = 'mt-1 mb-0 text-theme-xs text-gray-500 dark:text-gray-400';
const ERROR_LINE = 'mt-1.5 mb-0 flex items-center gap-1 text-theme-xs text-error-600 dark:text-error-400';
</script>

<template>
	<ContentNotFound v-if="probed && !available" module="settings" />

	<PrivateView v-else :title="title" :back="LIST" :breadcrumb="[{ name: $t('settings_custom_apis'), to: LIST }]">
		<template #navigation>
			<SettingsNavigation />
		</template>

		<template v-if="!unsupported" #actions>
			<BoButton
				v-if="!isNew"
				variant="secondary"
				icon="delete"
				class="action-delete hover:bg-error-600 hover:text-white"
				:aria-label="$t('delete_label')"
				:title="$t('delete_label')"
				:disabled="original === null"
				@click="confirmDelete = true"
			/>

			<BoButton
				icon="check"
				:aria-label="$t('save')"
				:title="$t('save')"
				:disabled="!hasEdits"
				:loading="saving"
				@click="save"
			/>
		</template>

		<div class="custom-api max-w-5xl">
			<BoInfo v-if="unsupported" icon="block" :title="$t('custom_api_unsupported')" />

			<p v-else-if="loading" role="status" class="text-sm text-gray-500 dark:text-gray-400">{{ $t('loading') }}</p>

			<div v-else class="flex flex-col gap-6">
				<div
					v-if="summary"
					ref="summaryEl"
					tabindex="-1"
					class="summary rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error-600"
				>
					<BoNotice type="danger">{{ summary }}</BoNotice>
				</div>

				<section :class="CARD" :aria-labelledby="id('endpoint')">
					<h2 :id="id('endpoint')" :class="CARD_TITLE">{{ $t('custom_api_section_endpoint') }}</h2>
					<div :class="CARD_BODY" class="grid gap-5 md:grid-cols-2">
						<BoInput
							:id="id('name')"
							:label="$t('custom_api_name')"
							:model-value="form.name"
							:error="err('name')"
							autocomplete="off"
							@update:model-value="set('name', $event)"
						/>
						<div>
							<BoSelect
								:id="id('method')"
								:label="$t('custom_api_method')"
								:items="methodItems"
								:model-value="form.method"
								:described-by="err('method') ? id('method-error') : undefined"
								@update:model-value="setMethod($event as Method)"
							/>
							<p v-if="err('method')" :id="id('method-error')" role="alert" :class="ERROR_LINE">
								<BoIcon name="error" size="sm" />
								{{ err('method') }}
							</p>
						</div>
						<div>
							<BoInput
								:id="id('path')"
								class="font-mono"
								:label="$t('custom_api_path')"
								placeholder="/orders/:id"
								:model-value="form.path"
								:error="err('path')"
								:aria-describedby="id('path-note')"
								autocomplete="off"
								@update:model-value="set('path', $event)"
							/>
							<p :id="id('path-note')" :class="NOTE">{{ $t('custom_api_path_note') }}</p>
						</div>
						<BoSelect
							:id="id('status')"
							:label="$t('custom_api_status')"
							:items="statusItems"
							:model-value="form.status"
							@update:model-value="set('status', $event as Endpoint['status'])"
						/>
						<div>
							<BoInput
								:id="id('row_limit')"
								type="number"
								:label="$t('custom_api_row_limit')"
								:model-value="form.row_limit"
								:error="err('row_limit')"
								:aria-describedby="id('row-limit-note')"
								@update:model-value="set('row_limit', toNumber($event))"
							/>
							<p :id="id('row-limit-note')" :class="NOTE">{{ $t('custom_api_row_limit_note') }}</p>
						</div>
						<BoInput
							:id="id('timeout')"
							type="number"
							:label="$t('custom_api_timeout')"
							:model-value="form.timeout"
							:error="err('timeout')"
							@update:model-value="set('timeout', toNumber($event))"
						/>
					</div>
				</section>

				<section :class="CARD" :aria-labelledby="id('params')">
					<h2 :id="id('params')" :class="CARD_TITLE">{{ $t('custom_api_params') }}</h2>
					<div :class="CARD_BODY">
						<ParamList
							:model-value="form.params"
							:method="form.method"
							:errors="errors"
							@update:model-value="set('params', $event)"
						/>
					</div>
				</section>

				<section :class="CARD" :aria-labelledby="id('sql')">
					<h2 :id="id('sql')" :class="CARD_TITLE">
						{{ form.method === 'GET' ? $t('custom_api_sql') : $t('custom_api_steps') }}
					</h2>
					<div :class="CARD_BODY" class="flex flex-col gap-4">
						<BoNotice type="warning">{{ $t('custom_api_raw_sql_warning') }}</BoNotice>
						<SqlEditor
							v-if="form.method === 'GET'"
							:label="$t('custom_api_sql')"
							:note="$t('custom_api_sql_note')"
							:model-value="form.sql"
							:error="err('sql')"
							@update:model-value="set('sql', $event)"
						/>
						<template v-else>
							<StepList :model-value="form.steps ?? []" :errors="errors" @update:model-value="set('steps', $event)" />
							<p v-if="err('steps')" role="alert" :class="ERROR_LINE">
								<BoIcon name="error" size="sm" />
								{{ err('steps') }}
							</p>
						</template>
					</div>
				</section>

				<section :class="CARD" :aria-labelledby="id('policies')">
					<h2 :id="id('policies')" :class="CARD_TITLE">{{ $t('custom_api_policies') }}</h2>
					<div :class="CARD_BODY">
						<BoMultiSelect
							:id="id('policies-select')"
							:label="$t('custom_api_policies')"
							:hint="$t('custom_api_policies_note')"
							:items="policyItems"
							:model-value="form.policies"
							:error="err('policies')"
							@update:model-value="set('policies', ($event ?? []) as string[])"
						/>
					</div>
				</section>

				<section v-if="form.method === 'GET'" :class="CARD" :aria-labelledby="id('test')">
					<h2 :id="id('test')" :class="CARD_TITLE">{{ $t('custom_api_test') }}</h2>
					<div :class="CARD_BODY">
						<TestRunPanel
							:sql="form.sql"
							:params="form.params"
							:timeout="form.timeout"
							@validation="onTestValidation"
						/>
					</div>
				</section>
			</div>
		</div>

		<BoDialog v-model:open="confirmDelete" :title="$t('custom_api_delete_confirm')">
			<BoNotice v-if="deleteError" type="danger">{{ translateAPIError(deleteError) }}</BoNotice>

			<template #actions>
				<BoButton variant="secondary" @click="confirmDelete = false">{{ $t('cancel') }}</BoButton>
				<BoButton variant="danger" :loading="deleting" @click="deleteAndQuit">{{ $t('delete_label') }}</BoButton>
			</template>
		</BoDialog>

		<BoDialog v-model:open="confirmLeave" :title="$t('unsaved_changes')" :description="$t('unsaved_changes_copy')">
			<template #actions>
				<!-- Backoffice: the non-discarding button first, it gets the initial focus (D-76). -->
				<BoButton @click="confirmLeave = false">{{ $t('keep_editing') }}</BoButton>
				<BoButton variant="secondary" @click="discardAndLeave">{{ $t('discard_changes') }}</BoButton>
			</template>
		</BoDialog>
	</PrivateView>
</template>
