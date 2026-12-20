<script setup lang="ts">
// Backoffice (spec 042, contracts/web.md "Form" and "A11y", recipe Q-60 question 4): the 1 to 10 steps of a POST or
// PATCH endpoint on BoSortableList (drag handle, Move up / Move down and Remove in the row menu). Each row is a BoDetail
// opened by default and a group named "Step n: name" with Step Name, the SQL editor, the range of affected rows (only
// while the statement is empty or writes) and the output columns. Add focuses the new Step Name.
import { nextTick, ref, toRaw, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../../components/BoButton.vue';
import BoDetail from '../../../../../components/BoDetail.vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoSortableList from '../../../../../components/BoSortableList.vue';
import BoTagsInput from '../../../../../components/BoTagsInput.vue';
import { MAX_STEPS, newStep, showsRange, type Step } from '../custom-api.ts';
import SqlEditor from './SqlEditor.vue';

const props = defineProps<{
	modelValue: Step[];
	/** Error text per server field path (`steps.1.sql`). */
	errors?: Record<string, string>;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: Step[]] }>();

const { t } = useI18n();
const uid = useId();

// Rows keep their key (and open state) when a step is edited (a new object) or moved (the same object). Keyed by the
// raw object: the parent's reactive form hands back a proxy of the step this list emitted.
const keys = new WeakMap<Step, number>();
let nextKey = 0;
const keyOf = (step: Step) => {
	const raw = toRaw(step);
	if (!keys.has(raw)) keys.set(raw, nextKey++);
	return keys.get(raw)!;
};
const closed = ref(new Set<number>());

const error = (index: number, key: string) => props.errors?.[`steps.${index}.${key}`] ?? '';
const label = (step: Step, index: number) => t('custom_api_step_group', { n: index + 1, name: step.name || '—' });
const nameId = (step: Step) => `${uid}-step-${keyOf(step)}-name`;

function update(index: number, patch: Partial<Step>) {
	const next = props.modelValue.slice();
	const old = next[index]!;
	next[index] = { ...old, ...patch };
	keys.set(toRaw(next[index]!), keyOf(old));
	emit('update:modelValue', next);
}

const toNumber = (value: string) => (value.trim() === '' ? null : Number(value));

async function add() {
	const step = newStep();
	emit('update:modelValue', [...props.modelValue, step]);
	await nextTick();
	document.getElementById(nameId(step))?.focus();
}

async function remove(index: number) {
	const next = props.modelValue.filter((_, i) => i !== index);
	emit('update:modelValue', next);
	await nextTick();
	const target = next[Math.min(index, next.length - 1)];
	document.getElementById(target ? nameId(target) : `${uid}-add`)?.focus();
}

function setOpen(step: Step, open: boolean) {
	const set = new Set(closed.value);
	if (open) set.delete(keyOf(step));
	else set.add(keyOf(step));
	closed.value = set;
}
// The row stays top-aligned while a step is open, so the handle (18 px) and the menu button (32 px) are moved down onto
// the centre line of the 41 px BoDetail header (owner 2026-12-21: the handle sat 11 px above the step title).
const ROW_CLASS = 'items-start! py-3! [&>.drag-handle]:mt-2.75 [&_.row-menu]:mt-1';
</script>

<template>
	<div class="flex flex-col gap-4">
		<BoSortableList
			v-if="modelValue.length > 0"
			:model-value="modelValue"
			:item-key="keyOf"
			:item-label="label"
			:row-class="() => ROW_CLASS"
			:row-actions="
				(step: Step, index: number) => [
					{
						text: t('custom_api_step_remove', { name: step.name || index + 1 }),
						icon: 'delete',
						onSelect: () => remove(index),
					},
				]
			"
			list-class="flex flex-col gap-3"
			@update:model-value="emit('update:modelValue', $event)"
		>
			<template #item="{ element, index }">
				<div role="group" :aria-label="label(element, index)" class="step">
					<BoDetail
						:model-value="!closed.has(keyOf(element))"
						:title="label(element, index)"
						@update:model-value="setOpen(element, $event)"
					>
						<div class="flex flex-col gap-4 pb-1">
							<BoInput
								:id="nameId(element)"
								class="font-mono md:max-w-sm"
								:label="$t('custom_api_step_name')"
								:model-value="element.name"
								:error="error(index, 'name')"
								autocomplete="off"
								@update:model-value="update(index, { name: $event })"
							/>
							<SqlEditor
								:label="$t('custom_api_sql')"
								:model-value="element.sql"
								:error="error(index, 'sql')"
								@update:model-value="update(index, { sql: $event })"
							/>
							<div v-if="showsRange(element.sql)" class="grid gap-4 md:grid-cols-2">
								<BoInput
									type="number"
									:label="$t('custom_api_step_min_rows')"
									:model-value="element.min_rows"
									:error="error(index, 'min_rows')"
									@update:model-value="update(index, { min_rows: toNumber($event) })"
								/>
								<div>
									<BoInput
										type="number"
										:label="$t('custom_api_step_max_rows')"
										:model-value="element.max_rows"
										:error="error(index, 'max_rows')"
										:aria-describedby="`${uid}-step-${keyOf(element)}-max-note`"
										@update:model-value="update(index, { max_rows: toNumber($event) })"
									/>
									<p
										:id="`${uid}-step-${keyOf(element)}-max-note`"
										class="mt-1 mb-0 text-theme-xs text-gray-500 dark:text-gray-400"
									>
										{{ $t('custom_api_step_max_rows_note') }}
									</p>
								</div>
							</div>
							<BoTagsInput
								:label="$t('custom_api_step_outputs')"
								:hint="$t('custom_api_step_outputs_note')"
								:model-value="element.outputs"
								:error="error(index, 'outputs')"
								@update:model-value="update(index, { outputs: $event ?? [] })"
							/>
						</div>
					</BoDetail>
				</div>
			</template>
		</BoSortableList>

		<div>
			<BoButton
				:id="`${uid}-add`"
				variant="secondary"
				size="sm"
				icon="add"
				:disabled="modelValue.length >= MAX_STEPS"
				@click="add"
			>
				{{ $t('custom_api_step_add') }}
			</BoButton>
		</div>
	</div>
</template>
