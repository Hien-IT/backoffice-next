<script setup lang="ts">
// Backoffice (spec 042, contracts/web.md "Form" and "A11y", recipe Q-60 question 3): the parameters of an endpoint.
// Each parameter is a bordered block named "Parameter n: name" (role group) with Name, Location and Type on the first
// row and the controls that fit its type on the second; a value that no longer fits is cleared when the location or
// the type changes. Add focuses the new Name, remove focuses the next block (else the previous one, else Add).
import { computed, nextTick, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../../components/BoButton.vue';
import BoIcon from '../../../../../components/BoIcon.vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoSelect from '../../../../../components/BoSelect.vue';
import BoSwitch from '../../../../../components/BoSwitch.vue';
import { cleanParam, locationsFor, type Method, newParam, type Param, paramControls, typesFor } from '../custom-api.ts';

const props = defineProps<{
	modelValue: Param[];
	method: Method;
	/** Error text per server field path (`params.0.name`). */
	errors?: Record<string, string>;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: Param[]] }>();

const { t } = useI18n();
const uid = useId();
const id = (index: number, key: string) => `${uid}-param-${index}-${key}`;
const error = (index: number, key: string) => props.errors?.[`params.${index}.${key}`] ?? '';

const locationItems = computed(() => locationsFor(props.method).map((value) => ({ text: value, value })));

function update(index: number, patch: Partial<Param>) {
	const next = props.modelValue.slice();
	next[index] = cleanParam({ ...next[index]!, ...patch });
	emit('update:modelValue', next);
}

const toNumber = (value: string) => (value.trim() === '' ? null : Number(value));

function defaultInput(param: Param, value: string): unknown {
	if (value === '') return null;
	if (param.type === 'integer' || param.type === 'number') return Number.isNaN(Number(value)) ? value : Number(value);
	return value;
}

async function focus(elementId: string) {
	await nextTick();
	document.getElementById(elementId)?.focus();
}

function add() {
	emit('update:modelValue', [...props.modelValue, newParam()]);
	focus(id(props.modelValue.length, 'name'));
}

function remove(index: number) {
	emit(
		'update:modelValue',
		props.modelValue.filter((_, i) => i !== index),
	);
	const left = props.modelValue.length - 1;
	focus(left === 0 ? `${uid}-add` : id(Math.min(index, left - 1), 'name'));
}

const ERROR_LINE = 'mt-1.5 flex items-center gap-1 text-theme-xs text-error-600 dark:text-error-400';
</script>

<template>
	<div class="flex flex-col gap-4">
		<p v-if="modelValue.length === 0" class="m-0 text-sm text-gray-500 dark:text-gray-400">
			{{ $t('custom_api_params_none') }}
		</p>

		<div
			v-for="(param, index) in modelValue"
			:key="index"
			role="group"
			:aria-label="t('custom_api_param_group', { n: index + 1, name: param.name || '—' })"
			class="param relative rounded-xl border border-gray-200 p-4 dark:border-gray-800"
		>
			<BoButton
				variant="ghost"
				size="sm"
				square
				icon="delete"
				class="absolute end-3 top-3"
				:aria-label="t('custom_api_param_remove', { name: param.name || index + 1 })"
				:title="t('custom_api_param_remove', { name: param.name || index + 1 })"
				@click="remove(index)"
			/>

			<div class="grid gap-4 pe-10 md:grid-cols-3">
				<BoInput
					:id="id(index, 'name')"
					class="font-mono"
					:label="$t('custom_api_name')"
					:model-value="param.name"
					:error="error(index, 'name')"
					autocomplete="off"
					@update:model-value="update(index, { name: $event })"
				/>
				<div>
					<BoSelect
						:id="id(index, 'in')"
						:label="$t('custom_api_param_in')"
						:items="locationItems"
						:model-value="param.in"
						:described-by="error(index, 'in') ? id(index, 'in-error') : undefined"
						@update:model-value="update(index, { in: $event as Param['in'] })"
					/>
					<p v-if="error(index, 'in')" :id="id(index, 'in-error')" role="alert" :class="ERROR_LINE">
						<BoIcon name="error" size="sm" />
						{{ error(index, 'in') }}
					</p>
				</div>
				<div>
					<BoSelect
						:id="id(index, 'type')"
						:label="$t('custom_api_param_type')"
						:items="typesFor(param.in).map((value) => ({ text: value, value }))"
						:model-value="param.type"
						:described-by="error(index, 'type') ? id(index, 'type-error') : undefined"
						@update:model-value="update(index, { type: $event as Param['type'] })"
					/>
					<p v-if="error(index, 'type')" :id="id(index, 'type-error')" role="alert" :class="ERROR_LINE">
						<BoIcon name="error" size="sm" />
						{{ error(index, 'type') }}
					</p>
				</div>
			</div>

			<!-- pe-10 like row one, so the columns line up beside the remove button. -->
			<div class="mt-4 grid gap-4 pe-10 md:grid-cols-3">
				<BoSwitch
					v-if="paramControls(param).array"
					:id="id(index, 'array')"
					class="md:pt-9"
					:label="$t('custom_api_param_array')"
					:model-value="param.array"
					:error="error(index, 'array')"
					@update:model-value="update(index, { array: !!$event })"
				/>
				<BoInput
					v-if="paramControls(param).maxItems"
					:id="id(index, 'max_items')"
					type="number"
					:label="$t('custom_api_param_max_items')"
					:model-value="param.max_items"
					:error="error(index, 'max_items')"
					@update:model-value="update(index, { max_items: toNumber($event) })"
				/>
				<!-- md:pt-9: the switch has no label above it, so its track sits on the line of the inputs beside it. -->
				<BoSwitch
					v-if="paramControls(param).required"
					:id="id(index, 'required')"
					class="md:pt-9"
					:label="$t('custom_api_param_required')"
					:model-value="param.required"
					:error="error(index, 'required')"
					@update:model-value="update(index, { required: !!$event })"
				/>
				<!-- shortcut: no default value for a list parameter (an array default needs a list editor), add one if asked. -->
				<template v-if="paramControls(param).default && !param.array">
					<div v-if="param.type === 'boolean'">
						<BoSelect
							:id="id(index, 'default')"
							:label="$t('custom_api_param_default')"
							:items="[
								{ text: 'true', value: 'true' },
								{ text: 'false', value: 'false' },
							]"
							show-deselect
							:model-value="param.default === null ? null : String(param.default)"
							:described-by="error(index, 'default') ? id(index, 'default-error') : undefined"
							@update:model-value="update(index, { default: $event === 'true' })"
							@deselect="update(index, { default: null })"
						/>
						<p v-if="error(index, 'default')" :id="id(index, 'default-error')" role="alert" :class="ERROR_LINE">
							<BoIcon name="error" size="sm" />
							{{ error(index, 'default') }}
						</p>
					</div>
					<BoInput
						v-else
						:id="id(index, 'default')"
						:type="param.type === 'integer' || param.type === 'number' ? 'number' : 'text'"
						:label="$t('custom_api_param_default')"
						:model-value="param.default === null || param.default === undefined ? '' : String(param.default)"
						:error="error(index, 'default')"
						@update:model-value="update(index, { default: defaultInput(param, $event) })"
					/>
				</template>
				<template v-if="paramControls(param).range">
					<BoInput
						:id="id(index, 'min')"
						type="number"
						:label="$t('custom_api_param_min')"
						:model-value="param.min"
						:error="error(index, 'min')"
						@update:model-value="update(index, { min: toNumber($event) })"
					/>
					<BoInput
						:id="id(index, 'max')"
						type="number"
						:label="$t('custom_api_param_max')"
						:model-value="param.max"
						:error="error(index, 'max')"
						@update:model-value="update(index, { max: toNumber($event) })"
					/>
				</template>
				<BoInput
					v-if="paramControls(param).maxLength"
					:id="id(index, 'max_length')"
					type="number"
					:label="$t('custom_api_param_max_length')"
					:model-value="param.max_length"
					:error="error(index, 'max_length')"
					@update:model-value="update(index, { max_length: toNumber($event) })"
				/>
			</div>
		</div>

		<div>
			<BoButton :id="`${uid}-add`" variant="secondary" size="sm" icon="add" @click="add">
				{{ $t('custom_api_param_add') }}
			</BoButton>
		</div>
	</div>
</template>
