<!-- Ported from DR: app/src/panels/pie-chart/panel-pie-chart.vue -->
<script setup lang="ts">
// Backoffice (spec 018 FR-047..FR-050, recipe Q-35): ApexCharts loaded lazily (loadApexCharts) with an unmount/race
// guard; DR theme variables replaced by the chart theme tokens (THEME; default color cssVar('--color-brand-500'),
// D-108); animations follow prefers-reduced-motion; the chart is aria-hidden with an sr-only ChartTable of the labels and
// raw values (FR-106); the global tooltip styles live in styles/apexcharts.css. Series (×100 only with decimals) and
// conditional fill are DR' unchanged. D-276: a value the field has a choice for shows the text and the color of that
// choice, as in a table (a panel with its own color keeps the shades of it); without a saved legend setting the legend shows when it
// has room, and a legend at the bottom stays inside the tile (DR: cut off).
import type ApexCharts from 'apexcharts';
import Color from 'color';
import { isNil, maxBy, snakeCase, truncate } from 'lodash-es';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFieldsStore } from '../../stores/fields.ts';
import { useThemeConfiguration } from '../../theme/use-theme-configuration.ts';
import { cssVar } from '../../utils/css-var.ts';
import ChartTable from '../shared/ChartTable.vue';
import { loadApexCharts, THEME, prefersReducedMotion } from '../shared/apex-charts.ts';
import { monoThemeGenerator } from '../shared/color-generator.ts';

type PanelFunction = 'count' | 'countDistinct' | 'avg' | 'avgDistinct' | 'sum' | 'sumDistinct' | 'min' | 'max';

type StringConditionalFillOperators =
	| '='
	| '!='
	| '>'
	| '>='
	| '<'
	| '<='
	| 'contains'
	| 'ncontains'
	| 'starts_with'
	| 'nstarts_with'
	| 'istarts_with'
	| 'nistarts_with'
	| 'ends_with'
	| 'nends_with'
	| 'iends_with'
	| 'niends_with';

type ConditionalFillFormat = {
	operator: StringConditionalFillOperators;
	color: string;
	value: number | string;
};

const props = withDefaults(
	defineProps<{
		showHeader?: boolean;
		collection: string;
		column: string;
		data?: Record<string, any>[];
		donut?: boolean;
		decimals?: number;
		function?: PanelFunction;
		legend?: 'none' | 'right' | 'bottom' | undefined;
		showLabels?: boolean;
		color?: string | null;
		height: number;
		width: number;
		conditionalFill?: ConditionalFillFormat[] | null;
		gridSize: number;
	}>(),
	{
		showHeader: false,
		data: () => [],
		donut: false,
		decimals: 0,
		function: 'count',
		legend: undefined,
		showLabels: false,
		color: cssVar('--color-brand-500'),
		conditionalFill: () => [],
	},
);

const { t, n } = useI18n();
const { darkMode } = useThemeConfiguration();

const fieldsStore = useFieldsStore();

const chartEl = ref<HTMLElement>();
const chart = ref<ApexCharts>();
const tableRows = ref<(string | number | null)[][]>([]);
let unmounted = false;

const tableColumns = computed(() => [
	fieldsStore.getField(props.collection, props.column)?.name ?? props.column,
	t(snakeCase(props.function)),
]);

const isNumberColumn = computed(() => {
	if (!props.collection || !props.column) return false;
	const field = fieldsStore.getField(props.collection, props.column);
	if (!field?.type) return false;
	return ['integer', 'bigInteger', 'float', 'decimal'].includes(field.type);
});

/** Up to this many slices have a gap between them and, in a tile of 14 cells or more, a legend by default (D-276). */
const FEW_SLICES = 8;

const legend = computed(
	() =>
		props.legend ?? (props.data.length <= FEW_SLICES && Math.min(props.width, props.height) >= 14 ? 'bottom' : 'none'),
);

type Choice = {
	value: string | number;
	text?: string;
	color?: string | null;
	foreground?: string | null;
	background?: string | null;
};

/** The choices of the display, then those of the interface (the order of the labels display). */
const choices = computed<Choice[]>(() => {
	const meta = fieldsStore.getField(props.collection, props.column)?.meta;
	return [...(meta?.display_options?.['choices'] ?? []), ...(meta?.options?.['choices'] ?? [])];
});

function choiceText(value: string | number): string | undefined {
	return choices.value.find((choice) => choice.value === value && choice.text)?.text;
}

/** The more colorful one of the label colors: a label is white on green, or green on a pale green. */
function choiceColor(value: string | number): string | undefined {
	const colors = choices.value
		.filter((choice) => choice.value === value)
		.flatMap(({ background, foreground, color }) => [background, foreground, color])
		.flatMap((color) => {
			try {
				return color ? [Color(color.startsWith('var(--') ? cssVar(color.slice(4, -1)) : color)] : [];
			} catch {
				return []; // not a color the library reads
			}
		});

	const chroma = (color: (typeof colors)[number]) => {
		const [, a, b] = color.lab().array() as [number, number, number];
		return Math.hypot(a, b);
	};

	return maxBy(colors, chroma)?.hex();
}

watch(
	[
		() => props.data,
		() => props.color,
		() => props.donut,
		() => props.decimals,
		() => props.legend,
		() => props.showHeader,
		() => props.showLabels,
		() => props.conditionalFill,
		() => props.height,
		() => props.width,
		choices,
		darkMode,
	],
	() => {
		// Backoffice: setupChart destroys the previous chart after the lazy load
		setupChart();
	},
	{ deep: true },
);

onMounted(fetchData);

onUnmounted(() => {
	unmounted = true;
	chart.value?.destroy();
});

async function fetchData() {
	setupChart();
}

async function setupChart() {
	const labels: (string | number)[] = props.data.map((item) => {
		const value = item['group'][props.column];
		const label = choiceText(value) ?? value;

		if (props.decimals === 0 || isNaN(Number(label))) {
			// Backoffice (D-276): a character for each cell of the width; DR: the first 8
			return legend.value === 'right'
				? truncate(String(label), { length: Math.max(8, props.width), omission: '…' })
				: String(label);
		}

		const translatedLabel = String(Number(label).toFixed(props.decimals));
		return legend.value === 'right' ? translatedLabel.substring(0, 5) : translatedLabel;
	});

	const series: number[] = props.data.map((item) => {
		const value = item[props.function][props.column];
		const currentValue = Number(value * 100);
		if (props.decimals === 0 || isNaN(currentValue)) return value;
		return Number(currentValue.toFixed(props.decimals));
	});

	tableRows.value = props.data.map((item, index) => [labels[index] ?? null, item[props.function][props.column]]);

	const total = series.reduce((acc, val) => acc + val, 0);

	const defaultColor = cssVar('--color-brand-500');
	const ownColor = !!props.color && props.color !== defaultColor;
	const shades = monoThemeGenerator(props.color || defaultColor, labels.length, darkMode.value);

	const colors = shades.map((shade, index) => {
		const rawValue = props.data[index]?.['group']?.[props.column];
		const baseColor = (!ownColor && choiceColor(rawValue)) || shade;
		return formatColor(baseColor, isNumberColumn.value ? series[index] : rawValue);
	});

	const size = props.height < props.width ? props.height * props.gridSize : props.width * props.gridSize;

	let left = props.gridSize;
	let right = props.gridSize;
	let top = props.showHeader ? props.gridSize / 2 : 0;
	let bottom = props.showHeader ? props.gridSize * 4 : props.gridSize * 3;
	let offsetY = props.showHeader ? props.gridSize * -0.75 : 0;

	const legendBelow = legend.value === 'bottom';

	if (legend.value === 'right') {
		left = 0;
		right = -right;
	} else if (legendBelow) {
		top = 0;
		bottom = 0;
		offsetY = 0;
	}

	const ApexChartsClass = await loadApexCharts();
	if (unmounted) return;
	chart.value?.destroy();

	chart.value = new ApexChartsClass(chartEl.value, {
		chart: {
			// Backoffice: DR sets the unknown key `animation` (so ApexCharts animates); reduced motion turns it off
			animations: {
				enabled: !prefersReducedMotion(),
			},
			type: props.donut ? 'donut' : 'pie',
			height: legendBelow ? '100%' : size,
			fontFamily: THEME.fontFamily,
			foreColor: THEME.foregroundSubdued,
			selection: {
				enabled: false,
			},
		},
		states: {
			active: { filter: { type: 'none', value: 0 } },
		},
		series,
		labels,
		colors,
		grid: {
			borderColor: THEME.borderColorSubdued,
			padding: {
				top,
				bottom,
				left,
				right,
			},
		},
		stroke: {
			// Backoffice (D-276): a gap in the color of the tile, so two slices of near colors stay apart
			show: labels.length <= FEW_SLICES,
			width: 2,
			colors: [THEME.background],
		},
		plotOptions: {
			pie: {
				offsetY: legendBelow ? 0 : props.showHeader ? -15 : 20,
				dataLabels: {
					enabled: false,
				},
			},
		},
		tooltip: {
			followCursor: false,
			fillSeriesColor: false,
			theme: 'light',
			marker: {
				show: false,
			},
			x: {
				formatter: (value: number) => n(value / 100),
			},
			y: {
				title: {
					formatter: (seriesName: string) => `${seriesName}: `,
				},
				formatter: function (outOfOneHundred: number) {
					return `${getPercentage((outOfOneHundred / total) * 100)}% (${n(outOfOneHundred / 100)})`;
				},
			},
		},
		dataLabels: {
			enabled: props.showLabels,
			style: {
				fontSize: '0.5625rem',
			},
			formatter: function (val: number) {
				return `${getPercentage(val)}%`;
			},
		},
		legend: {
			show: legend.value !== 'none',
			position: legend.value !== 'none' ? legend.value : undefined,
			customLegendItems: labels,
			offsetX: legend.value === 'right' ? -25 : 0,
			offsetY,
			itemMargin: { horizontal: 6, vertical: 0 },
			markers: {
				// Backoffice: `width` and `height` of DR are unknown to ApexCharts 4
				size: 4,
				strokeWidth: 0,
				offsetX: -4,
			},
		},
	});

	chart.value.render();
}

function getPercentage(value: number) {
	return typeof props.decimals === 'number' && props.decimals >= 0
		? n(Number(value.toFixed(props.decimals)))
		: n(value);
}

function formatColor(color: string | number, value?: string | number) {
	if (isNil(value) || !props.conditionalFill?.length) return color;
	let formattedColor = color;

	for (const format of props.conditionalFill) {
		const shouldChangeColor = checkMatchingConditionalFill(value, format);
		if (shouldChangeColor) formattedColor = format.color;
	}

	return formattedColor;
}

function checkMatchingConditionalFill(value: string | number, format: ConditionalFillFormat): boolean {
	let baseValue: string | number = value;
	let compareValue: string | number = format.value;
	const operator = format.operator || '>=';
	const isNumericComparison = ['>', '>=', '<', '<='].includes(operator);

	if (isNumericComparison) {
		if (isNaN(Number(value)) || isNaN(Number(format.value))) return false;

		baseValue = Number(value);
		compareValue = Number(format.value);

		switch (operator) {
			case '>':
				return baseValue > compareValue;
			case '>=':
				return baseValue >= compareValue;
			case '<':
				return baseValue < compareValue;
			case '<=':
				return baseValue <= compareValue;
		}
	}

	switch (operator) {
		case '=':
			return baseValue === compareValue;
		case '!=':
			return baseValue !== compareValue;
		case 'contains':
			return typeof baseValue === 'string' && typeof compareValue === 'string'
				? baseValue.includes(compareValue)
				: false;
		case 'ncontains':
			return typeof baseValue === 'string' && typeof compareValue === 'string'
				? !baseValue.includes(compareValue)
				: false;
		default:
			return false;
	}
}
</script>

<template>
	<div class="h-full w-full">
		<div ref="chartEl" aria-hidden="true" />
		<ChartTable :columns="tableColumns" :rows="tableRows" />
	</div>
</template>
