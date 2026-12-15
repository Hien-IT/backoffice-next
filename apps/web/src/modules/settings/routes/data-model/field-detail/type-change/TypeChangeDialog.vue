<script setup lang="ts">
// Spec 041 (D-234, FR-019..FR-023, FR-026, recipe Q-59 question 3): the confirm dialog of a type or length change.
// Cancel first (focused on open), then the danger button; Esc closes the dialog only and the focus goes back to the save
// button of the drawer (BoDialog). Nothing is counted or asked of the API before the save (FR-022).
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../../../../../components/BoButton.vue';
import BoDialog from '../../../../../../components/BoDialog.vue';
import BoIcon from '../../../../../../components/BoIcon.vue';
import BoNotice from '../../../../../../components/BoNotice.vue';
import type { PendingTypeChange } from './payload.ts';

const open = defineModel<boolean>('open', { default: false });

const props = defineProps<{
	/** The key of the field. */
	field: string;
	pending: PendingTypeChange;
	saving?: boolean;
}>();

const emit = defineEmits<{ confirm: [] }>();

const { t } = useI18n();

const lengthOnly = computed(() => props.pending.from === props.pending.to);
const typeName = (type: string) => t(type === 'dateTime' ? 'datetime' : type);
const lengthChanged = computed(() => props.pending.lengthFrom !== props.pending.lengthTo);

const sides = computed(() => [
	{ name: typeName(props.pending.from), length: props.pending.from === 'string' ? props.pending.lengthFrom : null },
	{ name: typeName(props.pending.to), length: props.pending.to === 'string' ? props.pending.lengthTo : null },
]);

// FR-020; decision of wave 2: a group 3 pair from string or text can be refused like a group 2 pair (spec "Nhóm 3").
const refusable = computed(
	() => props.pending.group === 2 || (props.pending.group === 3 && ['string', 'text'].includes(props.pending.from)),
);

const defaultText = computed(() => {
	const value = props.pending.defaultDropped;
	return typeof value === 'string' ? value : JSON.stringify(value);
});

const dropped = computed(
	() =>
		props.pending.defaultDropped !== undefined ||
		props.pending.metaDropped.length > 0 ||
		props.pending.indexesDropped.length > 0,
);
</script>

<template>
	<BoDialog v-model:open="open" :title="t(lengthOnly ? 'type_change_length_title' : 'type_change_title', { field })">
		<template #description>
			<p class="mb-3 flex flex-wrap items-center gap-2 text-gray-800 dark:text-white/90" data-testid="type-change-line">
				<template v-for="(side, index) in sides" :key="index">
					<span v-if="index === 1" class="flex items-center">
						<BoIcon name="arrow_forward" size="sm" class="text-gray-500 dark:text-gray-400" />
						<span class="sr-only">{{ $t('type_change_to') }}</span>
					</span>
					<code class="rounded-md bg-gray-100 px-1.5 py-0.5 text-theme-sm dark:bg-white/5">{{ side.name }}</code>
					<span v-if="side.length !== null && lengthChanged" class="text-gray-500 dark:text-gray-400">
						{{ $t('type_change_length_value', { length: side.length }) }}
					</span>
				</template>
			</p>
			<p>{{ $t('type_change_structure') }}</p>
		</template>

		<div class="flex flex-col gap-4">
			<p v-if="refusable" class="text-sm text-gray-500 dark:text-gray-400">{{ $t('type_change_group2') }}</p>

			<BoNotice v-if="pending.loss" type="warning" data-testid="type-change-loss">
				{{ $t(`type_change_loss_${pending.loss}`) }}
			</BoNotice>

			<BoNotice v-if="dropped" type="danger" data-testid="type-change-dropped">
				<div class="flex flex-col gap-2">
					<p v-if="pending.defaultDropped !== undefined" class="wrap-anywhere">
						{{ $t('type_change_default_dropped', { value: defaultText }) }}
					</p>
					<p v-if="pending.metaDropped.includes('interface')">{{ $t('type_change_interface_dropped') }}</p>
					<p v-if="pending.metaDropped.includes('display')">{{ $t('type_change_display_dropped') }}</p>
					<template v-if="pending.indexesDropped.length > 0">
						<p>{{ $t('type_change_indexes_dropped') }}</p>
						<ul class="flex flex-col gap-1">
							<li v-for="name in pending.indexesDropped" :key="name">
								<code class="block text-theme-sm wrap-anywhere text-gray-800 dark:text-white/90">{{ name }}</code>
							</li>
						</ul>
					</template>
				</div>
			</BoNotice>
		</div>

		<template #actions>
			<BoButton variant="secondary" @click="open = false">{{ $t('cancel') }}</BoButton>
			<BoButton variant="danger" :loading="saving" @click="emit('confirm')">
				{{ $t(lengthOnly ? 'type_change_length_confirm' : 'type_change_confirm') }}
			</BoButton>
		</template>
	</BoDialog>
</template>
