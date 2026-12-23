// Backoffice (spec 043, D-239, recipe Q-62; no DR counterpart): the items of a collection as bars on a time axis, or as
// a table of the same items (the keyboard and screen reader path, FR-030). Read only. Only the items that touch the
// shown period are requested, 500 at most; a line tells how many items have no start date.
import type { Field, Filter, Item } from '@directus/types';
import { getEndpoint, getFieldsFromTemplate, mergeFilters } from '@directus/utils';
import { addDays, format, formatISO, isValid, parseISO, subMilliseconds } from 'date-fns';
import { uniq } from 'lodash-es';
import { computed, defineAsyncComponent, ref, toRefs, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { requestEndpoint, sdk } from '../../api/sdk.ts';
import { useCollection } from '../../composables/use-collection.ts';
import { useItems } from '../../composables/use-items.ts';
import { useLayoutClickHandler } from '../../composables/use-layout-click-handler.ts';
import { useServerStore } from '../../stores/server.ts';
import { adjustFieldsForDisplays } from '../../utils/adjust-fields-for-displays.ts';
import { formatItemsCountRelative } from '../../utils/format-items-count.ts';
import { renderDisplayStringTemplate } from '../../utils/render-string-template.ts';
import { saveAsCSV } from '../../utils/save-as-csv.ts';
import { getEventStyling } from '../calendar/index.ts';
import { defineLayout } from '../types.ts';
import { getPeriod, getTicks, shiftPeriod } from './period.ts';
import { SCALES, type LayoutOptions, type Scale, type TimelineRow, type View } from './types.ts';

const LIMIT = 500;

export default defineLayout<LayoutOptions>({
	id: 'bo-timeline',
	name: '$t:layout-bo-timeline',
	icon: 'view_timeline',
	component: defineAsyncComponent(() => import('./Timeline.vue')),
	slots: {
		options: defineAsyncComponent(() => import('./TimelineOptions.vue')),
		sidebar: () => undefined,
		actions: defineAsyncComponent(() => import('./TimelineActions.vue')),
	},
	headerShadow: false,
	setup(props, { emit }) {
		const { t, n } = useI18n();
		const { info: serverInfo } = useServerStore();

		const selection = computed({
			get: () => props.selection,
			set: (value) => emit('update:selection', value),
		});

		const { collection, filter, filterSystem, search } = toRefs(props);
		const { info, primaryKeyField, fields: fieldsInCollection } = useCollection(collection);
		const { onClick } = useLayoutClickHandler({ props, selection, primaryKeyField });

		const dateFields = computed(() =>
			fieldsInCollection.value.filter(({ type }) => ['timestamp', 'dateTime', 'date'].includes(type)),
		);

		const colorFields = computed(() =>
			fieldsInCollection.value.filter(({ meta }) => meta?.interface === 'select-color'),
		);

		const startDateFieldInfo = computed(() => findField(dateFields.value, 'startDateField'));
		const endDateFieldInfo = computed(() => findField(dateFields.value, 'endDateField'));
		const colorFieldInfo = computed(() => findField(colorFields.value, 'colorField'));

		const startDateField = fieldOption('startDateField', startDateFieldInfo);
		const endDateField = fieldOption('endDateField', endDateFieldInfo);
		const colorField = fieldOption('colorField', colorFieldInfo);

		const template = computed<string | undefined>({
			get: () => (typeof props.layoutOptions?.template === 'string' && props.layoutOptions.template) || undefined,
			set: (value) => setOptions({ template: value || undefined }),
		});

		const view = computed<View>({
			get: () => (props.layoutOptions?.view === 'table' ? 'table' : 'chart'),
			set: (value) => setOptions({ view: value }),
		});

		const scale = computed<Scale>({
			get: () => SCALES.find((scale) => scale === props.layoutOptions?.scale) ?? 'month',
			set(value) {
				// One write: a second one in the same tick would start from the old options. A period with today in it stays
				// at today.
				const now = new Date();
				const { start, end } = period.value;
				const hasToday = start <= now && now < end;
				setOptions({
					scale: value,
					viewStart: hasToday ? undefined : formatISO(getPeriod(value, formatISO(start)).start),
				});
			},
		});

		const period = computed(() => getPeriod(scale.value, props.layoutOptions?.viewStart));
		const ticks = computed(() => getTicks(scale.value, period.value));

		// Items that start in the period, or started before it and end in or after it. The dates are compared as in the
		// calendar layout; an end of type `date` includes its day. The last moment of the period keeps its milliseconds
		// (`formatISO` drops them), so nothing falls between two periods.
		const periodFilter = computed(() => {
			if (!startDateField.value) return null;

			const start = formatISO(period.value.start);
			const end = format(subMilliseconds(period.value.end, 1), "yyyy-MM-dd'T'HH:mm:ss.SSSxxx");
			const startsHere = { [startDateField.value]: { _between: [start, end] } };
			if (!endDateField.value) return startsHere as Filter;

			const endsLater = endDateFieldInfo.value?.type === 'date' ? '_gte' : '_gt';

			return {
				_or: [
					startsHere,
					{ _and: [{ [startDateField.value]: { _lt: start } }, { [endDateField.value]: { [endsLater]: start } }] },
				],
			} as Filter;
		});

		const fields = computed(() => {
			if (!primaryKeyField.value) return [];

			const fields = [
				primaryKeyField.value.field,
				...(template.value ? getFieldsFromTemplate(template.value) : []),
				startDateField.value,
				endDateField.value,
				colorField.value,
			].filter((field): field is string => !!field);

			return uniq([...fields, ...adjustFieldsForDisplays(fields, collection.value!)]);
		});

		const limit = computed(() => {
			const max = serverInfo.queryLimit?.max;
			return max && max > 0 ? Math.min(LIMIT, max) : LIMIT;
		});

		// Nothing is requested before a start date field is chosen (no collection).
		const { items, loading, error, itemCount, totalCount, getItems, getItemCount, getTotalCount, clearCountCache } =
			useItems(
				computed(() => (startDateField.value ? collection.value : null)),
				{
					sort: computed(
						() => [startDateField.value, primaryKeyField.value?.field].filter((field) => !!field) as string[],
					),
					page: ref(1),
					limit,
					fields,
					filter: computed(() => mergeFilters(filter.value, periodFilter.value)),
					search,
					filterSystem,
				},
			);

		const withoutStart = ref(0);
		let generation = 0;

		// As text: the filter objects are new ones after each write of the preset.
		watch(
			() => JSON.stringify([collection.value, startDateField.value, filter.value, search.value]),
			() => void countWithoutStart(),
			{ immediate: true },
		);

		const rows = computed(() => items.value.map(toRow).filter((row): row is TimelineRow => row !== null));

		const showingCount = computed(() => {
			if (totalCount.value === null || itemCount.value === null || !startDateField.value) return;

			return formatItemsCountRelative({
				totalItems: totalCount.value,
				currentItems: itemCount.value,
				isFiltered: !!props.filterUser,
				i18n: { t, n },
			});
		});

		return {
			info,
			fieldsInCollection,
			dateFields,
			colorFields,
			startDateField,
			endDateField,
			colorField,
			startDateFieldInfo,
			endDateFieldInfo,
			colorFieldInfo,
			template,
			scale,
			view,
			period,
			ticks,
			items,
			rows,
			loading,
			error,
			limit,
			itemCount,
			totalCount,
			withoutStart,
			showingCount,
			onClick,
			shift: (direction: -1 | 1) =>
				setOptions({ viewStart: formatISO(shiftPeriod(scale.value, period.value, direction)) }),
			showToday: () => setOptions({ viewStart: undefined }),
			refresh,
			download,
			resetPresetAndRefresh,
		};

		function setOptions(options: { [K in keyof LayoutOptions]: LayoutOptions[K] | undefined }) {
			emit('update:layoutOptions', { ...props.layoutOptions, ...options } as LayoutOptions);
		}

		/** A saved field that is gone (or of another type) counts as not chosen. */
		function findField(fields: Field[], key: 'startDateField' | 'endDateField' | 'colorField') {
			return fields.find(({ field }) => field === props.layoutOptions?.[key]);
		}

		function fieldOption(key: 'startDateField' | 'endDateField' | 'colorField', field: { value: Field | undefined }) {
			return computed<string | undefined>({
				get: () => field.value?.field,
				set: (value) => setOptions({ [key]: value }),
			});
		}

		function toRow(item: Item): TimelineRow | null {
			const start = toDate(startDateField.value && item[startDateField.value]);
			if (!start) return null;

			let end = toDate(endDateField.value && item[endDateField.value]);
			if (end && endDateFieldInfo.value?.type === 'date') end = addDays(end, 1);
			if (end && end <= start) end = null;

			// While the next period loads, the items of the last one are still here.
			if (start >= period.value.end || (end ?? start) < period.value.start) return null;

			const id = item[primaryKeyField.value!.field];

			const title = renderDisplayStringTemplate(
				collection.value!,
				template.value ?? `{{ ${primaryKeyField.value!.field} }}`,
				item,
			);

			return { id, item, title: title || String(id), start, end, color: getEventStyling(item, colorField.value).color };
		}

		/** A `date` value is midnight in the time zone of the browser, as in the calendar layout. */
		function toDate(value: unknown): Date | null {
			const date = typeof value === 'string' ? parseISO(value) : null;
			return date && isValid(date) ? date : null;
		}

		async function countWithoutStart() {
			const current = ++generation;
			withoutStart.value = 0;
			if (!collection.value || !startDateField.value || !primaryKeyField.value) return;

			const pk = primaryKeyField.value.field;

			try {
				const [row] = await sdk.request<{ countDistinct: Record<string, string> }[]>(
					requestEndpoint(getEndpoint(collection.value), {
						params: {
							aggregate: { countDistinct: pk },
							filter: mergeFilters(filter.value, { [startDateField.value]: { _null: true } } as Filter),
							...(search.value ? { search: search.value } : {}),
						},
					}),
				);

				if (current === generation) withoutStart.value = Number(row!.countDistinct[pk]);
			} catch {
				// The items request fails for the same reason and shows its error.
			}
		}

		function refresh() {
			if (!startDateField.value) return;
			clearCountCache();
			void getItems();
			void getItemCount();
			void getTotalCount();
			void countWithoutStart();
		}

		async function resetPresetAndRefresh() {
			await props.resetPreset?.();
			refresh();
		}

		function download() {
			if (!collection.value || !startDateField.value) return;
			saveAsCSV(collection.value, fields.value, items.value);
		}
	},
});
