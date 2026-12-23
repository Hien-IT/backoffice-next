<script setup lang="ts">
// Backoffice (spec 043, D-239, recipe Q-62): the toolbar, then the chart or the table. ApexCharts draws only the bars and
// the milestones; the row titles, the time axis (it sticks to the top of the scrolling area) and the "today" line are
// HTML around it. The chart is `aria-hidden`: the table shows the same items to the keyboard and to screen readers
// (FR-030).
import type { Field, Filter, Item, PrimaryKey } from '@directus/types';
import type ApexChartsType from 'apexcharts';
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BoButton from '../../components/BoButton.vue';
import BoIcon from '../../components/BoIcon.vue';
import BoInfo from '../../components/BoInfo.vue';
import BoNotice from '../../components/BoNotice.vue';
import BoTable, { type BoTableColumn } from '../../components/BoTable.vue';
import RenderDisplay from '../../components/render/RenderDisplay.vue';
import { loadApexCharts, THEME } from '../../panels/shared/apex-charts.ts';
import { getDefaultDisplayForType } from '../../utils/get-default-display-for-type.ts';
import { localizedFormat } from '../../utils/localized-format.ts';
import type { ShowSelect } from '../types.ts';
import { SCALES, type Period, type Scale, type Tick, type TimelineRow, type View } from './types.ts';

defineOptions({ name: 'LayoutBoTimeline', inheritAttrs: false });

const props = withDefaults(
	defineProps<{
		collection: string;
		selection?: PrimaryKey[];
		selectMode?: boolean;
		readonly?: boolean;
		showSelect?: ShowSelect;
		info?: { name: string } | null | undefined;
		filterUser?: Filter | null | undefined;
		search?: string | null | undefined;
		dateFields: Field[];
		startDateField?: string | undefined;
		startDateFieldInfo?: Field | undefined;
		endDateFieldInfo?: Field | undefined;
		colorFieldInfo?: Field | undefined;
		scale: Scale;
		view: View;
		period: Period;
		ticks: Tick[];
		rows: TimelineRow[];
		loading: boolean;
		error?: any;
		limit: number;
		itemCount: number | null;
		totalCount: number | null;
		onClick: (options: { item: Item; event: MouseEvent }) => void;
		shift: (direction: -1 | 1) => void;
		showToday: () => void;
		resetPresetAndRefresh: () => Promise<void>;
	}>(),
	{
		selection: () => [],
		selectMode: false,
		readonly: false,
		showSelect: 'multiple',
		info: undefined,
		filterUser: undefined,
		search: undefined,
		startDateField: undefined,
		startDateFieldInfo: undefined,
		endDateFieldInfo: undefined,
		colorFieldInfo: undefined,
		error: null,
	},
);

const emit = defineEmits<{
	'update:selection': [value: PrimaryKey[]];
	'update:scale': [value: Scale];
	'update:view': [value: View];
}>();

const { t, n } = useI18n();

const ROW_HEIGHT = 32;
/** A bar is never narrower than this part of the period (about 4 px), or an hour in a year would not show. */
const MIN_BAR = 1 / 250;

const SEGMENTS = 'flex gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-white/5';
const SEGMENT =
	'h-8 rounded-md px-2.5 text-theme-xs font-medium text-gray-500 hover:text-gray-700 data-[state=on]:bg-white data-[state=on]:text-gray-800 data-[state=on]:shadow-theme-xs dark:text-gray-400 dark:hover:text-gray-300 dark:data-[state=on]:bg-gray-800 dark:data-[state=on]:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';

const span = computed(() => props.period.end.getTime() - props.period.start.getTime());

/** Place on the axis, from 0 to 1. */
const place = (date: Date) => (date.getTime() - props.period.start.getTime()) / span.value;
const percent = (part: number) => `${part * 100}%`;

const periodLabel = computed(
	() =>
		`${localizedFormat(props.period.start, 'PP')} – ${localizedFormat(new Date(props.period.end.getTime() - 1), 'PP')}`,
);

const today = computed(() => {
	const part = place(new Date());
	return part >= 0 && part < 1 ? part : null;
});

const isFiltered = computed(() => !!props.search || !!(props.filterUser && Object.keys(props.filterUser).length > 0));

const selecting = computed(() => props.selectMode || props.selection.length > 0);
const selectedIds = computed(() => new Set(props.selection));

function selectIcon(id: PrimaryKey) {
	const selected = selectedIds.value.has(id);
	if (props.showSelect === 'one') return selected ? 'radio_button_checked' : 'radio_button_unchecked';
	return selected ? 'check_box' : 'check_box_outline_blank';
}

function rowHint({ title, start, end }: TimelineRow) {
	const type = props.startDateFieldInfo?.type;
	const dates = [localizedFormat(start, type === 'date' ? 'PP' : 'PPp')];

	if (end) {
		// `end` of a `date` field is the midnight after its day.
		const isDate = props.endDateFieldInfo?.type === 'date';
		dates.push(localizedFormat(isDate ? new Date(end.getTime() - 1) : end, isDate ? 'PP' : 'PPp'));
	} else {
		dates.push(t('timeline_milestone'));
	}

	return `${title}\n${dates.join(' – ')}`;
}

/* ------------------------------------------------------------------ table */

const dateColumns = computed(() =>
	[props.startDateFieldInfo, props.endDateFieldInfo, props.colorFieldInfo].filter((field): field is Field => !!field),
);

const columns = computed<BoTableColumn[]>(() => [
	{ key: 'title', label: t('title'), width: 320, sortable: false },
	...dateColumns.value.map((field) => ({
		key: `field-${field.field}`,
		label: field.name,
		width: 192,
		sortable: false,
	})),
]);

function displayProps(field: Field) {
	return {
		display: field.meta?.display || getDefaultDisplayForType(field.type),
		options: field.meta?.display_options,
		interface: field.meta?.interface,
		interfaceOptions: field.meta?.options,
		type: field.type,
		collection: field.collection,
		field: field.field,
	};
}

/* ------------------------------------------------------------------ chart */

const chartElement = useTemplateRef<HTMLElement>('chart-element');
const failed = ref(false);

let chart: ApexChartsType | null = null;
let drawing = 0;

onMounted(() => void draw());

onUnmounted(() => {
	drawing++;
	chart?.destroy();
});

// As the chart panels of 018: a new chart for each change (92 ms for 500 bars, research M3).
watch([() => props.rows, () => props.selection, chartElement], () => void draw(), { flush: 'post' });

async function draw() {
	const current = ++drawing;

	try {
		const ApexCharts = await loadApexCharts();
		if (current !== drawing) return;

		chart?.destroy();
		chart = null;
		if (!chartElement.value || props.rows.length === 0) return;

		chart = new ApexCharts(chartElement.value, chartOptions());
		await chart.render();
		failed.value = false;
	} catch {
		if (current === drawing) failed.value = true;
	}
}

function open(row: TimelineRow | undefined, event: MouseEvent) {
	if (row) props.onClick({ item: row.item, event });
}

function chartOptions(): ApexChartsType.ApexOptions {
	const [from, to] = [props.period.start.getTime(), props.period.end.getTime()];
	const rows = props.rows;
	const minimum = span.value * MIN_BAR;

	const data = rows.map((row, index) => {
		const start = Math.max(from, row.start.getTime());
		const end = row.end ? Math.min(to, Math.max(row.end.getTime(), start + minimum)) : start;

		return {
			x: String(index),
			// A bar cut to nothing at the end of the period grows to the left. A milestone has no bar: the point below.
			y: [row.end ? Math.min(start, end - minimum) : start, end],
			fillColor: row.end ? (row.color ?? THEME.primary) : 'transparent',
			strokeColor: row.end && selectedIds.value.has(row.id) ? 'var(--color-brand-300)' : 'transparent',
		};
	});

	const points = rows.flatMap((row, index) =>
		row.end
			? []
			: {
					x: row.start.getTime(),
					// A place in pixels: the category position of the library is not the middle of the row without axis labels.
					y: `${(index + 0.5) * ROW_HEIGHT}px`,
					marker: {
						size: 8,
						shape: 'diamond' as const,
						fillColor: row.color ?? THEME.primary,
						strokeColor: selectedIds.value.has(row.id) ? 'var(--color-brand-300)' : THEME.background,
						strokeWidth: 2,
					},
					click: (_point: unknown, event: MouseEvent) => open(row, event),
				},
	);

	return {
		chart: {
			type: 'rangeBar',
			height: rows.length * ROW_HEIGHT,
			sparkline: { enabled: true },
			toolbar: { show: false },
			zoom: { enabled: false },
			animations: { enabled: false },
			fontFamily: THEME.fontFamily,
			events: {
				dataPointSelection: (event: MouseEvent, _chart, { dataPointIndex }) => open(rows[dataPointIndex], event),
			},
		},
		series: [{ data }],
		plotOptions: { bar: { horizontal: true, barHeight: '60%', borderRadius: 4 } },
		stroke: { show: true, width: 2 },
		states: { active: { filter: { type: 'none' } } },
		// The default size keeps a margin around the bars, so they would not line up with the rows and the axis.
		markers: { size: 0 },
		dataLabels: { enabled: false },
		tooltip: { enabled: false },
		legend: { show: false },
		grid: { show: false, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
		xaxis: { type: 'datetime', min: from, max: to },
		annotations: {
			points: points as unknown as NonNullable<NonNullable<ApexChartsType.ApexOptions['annotations']>['points']>,
		},
	};
}
</script>

<template>
	<div
		data-layout="bo-timeline"
		class="flex min-h-0 flex-col gap-4"
		:class="{ 'h-full': !selectMode }"
		:aria-busy="loading || undefined"
	>
		<BoInfo v-if="dateFields.length === 0" :title="$t('layout-bo-timeline')" icon="view_timeline">
			{{ $t('timeline_no_date_field') }}
		</BoInfo>

		<BoInfo v-else-if="!startDateField" :title="$t('layout-bo-timeline')" icon="view_timeline">
			{{ $t('timeline_choose_start_field') }}
		</BoInfo>

		<slot v-else-if="error" name="error" :error="error" :reset="resetPresetAndRefresh" />

		<template v-else>
			<div class="timeline-toolbar flex flex-wrap items-center gap-3">
				<div class="flex items-center gap-1.5">
					<BoButton
						variant="secondary"
						size="sm"
						class="size-9!"
						icon="chevron_left"
						:aria-label="$t('timeline_previous')"
						:title="$t('timeline_previous')"
						@click="shift(-1)"
					/>
					<BoButton
						variant="secondary"
						size="sm"
						class="size-9!"
						icon="chevron_right"
						:aria-label="$t('timeline_next')"
						:title="$t('timeline_next')"
						@click="shift(1)"
					/>
					<BoButton variant="secondary" size="sm" class="h-9!" @click="showToday">{{ $t('today') }}</BoButton>
				</div>

				<p
					class="timeline-period m-0 grow text-lg font-semibold text-gray-800 dark:text-white/90"
					aria-live="polite"
					aria-atomic="true"
				>
					{{ periodLabel }}
				</p>

				<ToggleGroupRoot
					type="single"
					:class="SEGMENTS"
					:aria-label="$t('timeline_scale')"
					:model-value="scale"
					@update:model-value="(value) => value && emit('update:scale', value as Scale)"
				>
					<ToggleGroupItem v-for="value in SCALES" :key="value" :value="value" :class="SEGMENT">
						{{ $t(`timeline_scale_${value}`) }}
					</ToggleGroupItem>
				</ToggleGroupRoot>

				<ToggleGroupRoot
					type="single"
					:class="SEGMENTS"
					:aria-label="$t('timeline_view')"
					:model-value="view"
					@update:model-value="(value) => value && emit('update:view', value as View)"
				>
					<ToggleGroupItem value="chart" :class="SEGMENT">{{ $t('timeline_view_chart') }}</ToggleGroupItem>
					<ToggleGroupItem value="table" :class="SEGMENT">{{ $t('timeline_view_table') }}</ToggleGroupItem>
				</ToggleGroupRoot>
			</div>

			<BoNotice v-if="(itemCount ?? 0) > limit" type="warning">
				{{ $t('dataset_too_large_currently_showing_n_items', { n: n(limit) }) }}
				{{ $t('timeline_narrow_hint') }}
			</BoNotice>

			<BoNotice v-if="failed && view === 'chart'" type="danger">{{ $t('unexpected_error') }}</BoNotice>

			<div
				v-if="view === 'chart'"
				class="timeline-chart min-h-0 overflow-x-hidden overflow-y-auto rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400"
				:class="{ 'max-h-[60vh]': selectMode }"
				role="region"
				tabindex="0"
				:aria-label="$t('timeline_view_chart')"
			>
				<div class="grid grid-cols-[minmax(8rem,25%)_minmax(0,1fr)]" aria-hidden="true">
					<div
						class="sticky top-0 z-20 h-12 border-e border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
					/>
					<div
						class="timeline-axis sticky top-0 z-20 h-12 overflow-hidden border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
					>
						<span
							v-for="tick in ticks"
							:key="tick.date.getTime()"
							class="absolute bottom-1 truncate ps-1.5 text-theme-xs text-gray-500 dark:text-gray-400"
							:style="{ left: percent(place(tick.date)), maxWidth: percent(1 / ticks.length) }"
						>
							{{ tick.label }}
						</span>
						<span
							v-if="today !== null"
							class="timeline-today absolute top-1 px-1 text-theme-xs font-medium whitespace-nowrap text-error-600 dark:text-error-400"
							:style="today > 0.5 ? { right: percent(1 - today) } : { left: percent(today) }"
						>
							{{ $t('today') }}
						</span>
					</div>

					<div class="border-e border-gray-200 dark:border-gray-800">
						<div
							v-for="row in rows"
							:key="row.id"
							class="timeline-title flex h-8 items-center gap-2 px-3 text-theme-sm text-gray-800 dark:text-white/90"
							:class="readonly ? '' : 'cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03]'"
							:title="rowHint(row)"
							@click="open(row, $event)"
						>
							<BoIcon
								v-if="selecting"
								:name="selectIcon(row.id)"
								size="sm"
								:class="
									selectedIds.has(row.id) ? 'text-brand-500 dark:text-brand-400' : 'text-gray-500 dark:text-gray-400'
								"
							/>
							<span class="truncate">{{ row.title }}</span>
						</div>
					</div>

					<div class="relative">
						<div
							v-for="tick in ticks.slice(1)"
							:key="tick.date.getTime()"
							class="absolute inset-y-0 border-s border-gray-100 dark:border-gray-800"
							:style="{ left: percent(place(tick.date)) }"
						/>
						<div
							ref="chart-element"
							class="timeline-bars relative"
							:class="{ '[&_path]:cursor-pointer': !readonly }"
							:style="{ height: `${rows.length * ROW_HEIGHT}px` }"
						/>
						<!-- The item goes on before or after the period: a mark on the end of its bar. -->
						<template v-for="(row, index) in rows" :key="row.id">
							<BoIcon
								v-if="row.start < period.start"
								name="chevron_left"
								size="sm"
								class="timeline-before pointer-events-none absolute start-0.5 rounded-full bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-300"
								:style="{ top: `${index * ROW_HEIGHT + 6}px` }"
							/>
							<BoIcon
								v-if="row.end && row.end > period.end"
								name="chevron_right"
								size="sm"
								class="timeline-after pointer-events-none absolute end-0.5 rounded-full bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-300"
								:style="{ top: `${index * ROW_HEIGHT + 6}px` }"
							/>
						</template>
						<div
							v-if="today !== null"
							class="pointer-events-none absolute inset-y-0 border-s-2 border-error-500"
							:style="{ left: percent(today) }"
						/>
					</div>
				</div>
			</div>

			<div v-else class="timeline-table min-h-0" :class="{ 'max-h-[60vh] overflow-y-auto': selectMode }">
				<BoTable
					v-if="rows.length > 0"
					:model-value="selection"
					:columns="columns"
					:rows="rows"
					fixed-header
					:show-select="showSelect"
					:clickable="!readonly"
					:caption="info?.name ?? collection"
					@update:model-value="emit('update:selection', $event)"
					@click:row="open($event.item as TimelineRow, $event.event as MouseEvent)"
				>
					<template v-for="field in dateColumns" :key="field.field" #[`item.field-${field.field}`]="{ item }">
						<RenderDisplay v-bind="displayProps(field)" :value="item['item'][field.field]" />
					</template>
				</BoTable>
			</div>

			<template v-if="!loading && itemCount === 0">
				<slot v-if="totalCount === 0" name="no-items" />
				<slot v-else-if="isFiltered" name="no-results" />
				<p v-else class="timeline-empty m-0 text-center text-theme-sm text-gray-500 dark:text-gray-400">
					{{ $t('timeline_empty_period') }}
				</p>
			</template>
		</template>
	</div>
</template>
