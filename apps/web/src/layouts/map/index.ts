// Ported from directus/app/src/layouts/map/index.ts
// Backoffice: no `useAiToolsStore().onSystemToolResult` refresh (D-70, no AI tools); `useSync` of @directus/composables
// is a local writable computed (same get/emit); the components are async so MapLibre, Mapbox Draw and the geocoder stay
// out of the entry chunk (the registry imports every layout index eagerly, SC-012).
import type { Field, Filter, GeometryOptions, PrimaryKey } from '@directus/types';
import { getFieldsFromTemplate, mergeFilters } from '@directus/utils';
import type { BBox, FeatureCollection } from 'geojson';
import { cloneDeep, merge } from 'lodash-es';
import { computed, defineAsyncComponent, ref, toRefs, unref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useCollection } from '../../composables/use-collection.ts';
import { useItems } from '../../composables/use-items.ts';
import { formatItemsCountPaginated, formatItemsCountRelative } from '../../utils/format-items-count.ts';
import { getGeometryFormatForType, toGeoJSON } from '../../utils/geometry/index.ts';
import { getItemRoute } from '../../utils/get-item-route.ts';
import { saveAsCSV } from '../../utils/save-as-csv.ts';
import { syncRefProperty } from '../../utils/sync-ref-property.ts';
import { defineLayout, type LayoutContext, type LayoutProps } from '../types.ts';
import { getMapStyle } from './style.ts';
import type { LayoutOptions, LayoutQuery } from './types.ts';

function useSync<K extends 'selection' | 'layoutOptions' | 'layoutQuery'>(
	props: LayoutProps<LayoutOptions, LayoutQuery>,
	key: K,
	emit: LayoutContext['emit'],
) {
	return computed<LayoutProps<LayoutOptions, LayoutQuery>[K]>({
		get: () => props[key],
		set: (value) => emit(`update:${key}`, value),
	});
}

export default defineLayout<LayoutOptions, LayoutQuery>({
	id: 'map',
	name: '$t:layouts.map.map',
	icon: 'map',
	smallHeader: true,
	sidebarShadow: true,
	component: defineAsyncComponent(() => import('./MapLayout.vue')),
	slots: {
		options: defineAsyncComponent(() => import('./MapOptions.vue')),
		sidebar: () => undefined,
		actions: defineAsyncComponent(() => import('./MapActions.vue')),
	},
	setup(props, { emit }) {
		const router = useRouter();
		const { t, n } = useI18n();

		const selection = useSync(props, 'selection', emit);
		const layoutOptions = useSync(props, 'layoutOptions', emit);
		const layoutQuery = useSync(props, 'layoutQuery', emit);

		const { collection, filterSystem, search } = toRefs(props);

		const { info, primaryKeyField, fields: fieldsInCollection } = useCollection(collection);

		const page = syncRefProperty(layoutQuery, 'page', 1);
		const limit = syncRefProperty(layoutQuery, 'limit', 1000);
		const defaultSort = computed(() => (primaryKeyField.value ? [primaryKeyField.value?.field] : []));
		const sort = syncRefProperty(layoutQuery, 'sort', defaultSort);

		const displayTemplate = syncRefProperty(layoutOptions, 'displayTemplate', undefined);
		const cameraOptions = syncRefProperty(layoutOptions, 'cameraOptions', undefined);
		const clusterData = syncRefProperty(layoutOptions, 'clusterData', false);
		const geometryField = syncRefProperty(layoutOptions, 'geometryField', undefined);

		const geometryFieldData = computed(() => {
			return fieldsInCollection.value.find((f: Field) => f.field == geometryField.value);
		});

		const geometryFields = computed(() => {
			return (fieldsInCollection.value as Field[]).filter(
				({ type, meta }) => type.startsWith('geometry') || meta?.interface == 'map',
			);
		});

		watch(
			geometryFields,
			(fields) => {
				if (!geometryField.value && fields[0]) {
					geometryField.value = fields[0].field;
				}
			},
			{ immediate: true },
		);

		const geometryOptions = computed<GeometryOptions | undefined>(() => {
			const field = geometryFieldData.value;

			if (!field) {
				return;
			}

			const geometryField = field.field;
			const geometryFormat = getGeometryFormatForType(field.type);
			const geometryType = field.type.split('.')[1] ?? field.meta?.options?.['geometryType'];

			if (!geometryFormat) {
				return;
			}

			return { geometryField, geometryFormat, geometryType } as GeometryOptions;
		});

		const isGeometryFieldNative = computed(() => geometryOptions.value?.geometryFormat === 'native');

		const template = computed(() => {
			return displayTemplate.value || info.value?.meta?.display_template || `{{ ${primaryKeyField.value?.field} }}`;
		});

		const queryFields = computed(() => {
			return [geometryField.value, ...getFieldsFromTemplate(template.value)]
				.concat(primaryKeyField.value?.field)
				.filter((e) => !!e) as string[];
		});

		const locationFilter = computed<Filter | null>(() => {
			if (!isGeometryFieldNative.value || !cameraOptions.value || !geometryField.value) {
				return null;
			}

			const bbox = cameraOptions.value.bbox;

			const bboxPolygon = [
				[bbox[0], bbox[1]],
				[bbox[2], bbox[1]],
				[bbox[2], bbox[3]],
				[bbox[0], bbox[3]],
				[bbox[0], bbox[1]],
			];

			return {
				[geometryField.value]: {
					_intersects_bbox: {
						type: 'Polygon',
						coordinates: [bboxPolygon],
					},
				},
			} as Filter;
		});

		const filterWithLocation = computed(() => mergeFilters(props.filter, locationFilter.value));

		const shouldUpdateCamera = ref(false);

		function fitDataBounds() {
			shouldUpdateCamera.value = true;

			if (isGeometryFieldNative.value) {
				return;
			}

			if (geojson.value?.features.length) {
				geojsonBounds.value = cloneDeep(geojson.value.bbox);
			}
		}

		watch(cameraOptions, () => {
			shouldUpdateCamera.value = false;
			// Backoffice (D-244): the fit is done or the user moved the map; a map mounted later keeps the camera.
			geojsonBounds.value = undefined;
		});

		const { items, loading, error, totalPages, itemCount, totalCount, getItems, getTotalCount, getItemCount } =
			useItems(collection, {
				sort,
				limit,
				page,
				search,
				filter: filterWithLocation,
				fields: queryFields,
				filterSystem,
			});

		const geojson = ref<FeatureCollection>({ type: 'FeatureCollection', features: [] });
		const geojsonBounds = ref<BBox>();
		const geojsonError = ref<string | null>(null);
		const geojsonLoading = ref(false);

		watch([search, collection, limit, sort], onQueryChange);
		watch(items, updateGeojson);

		watch(geometryField, () => (shouldUpdateCamera.value = true));

		function onQueryChange() {
			shouldUpdateCamera.value = true;
			geojsonLoading.value = false;
		}

		function updateGeojson() {
			if (geometryOptions.value) {
				try {
					geojson.value = { type: 'FeatureCollection', features: [] };
					geojsonLoading.value = true;
					geojsonError.value = null;
					geojson.value = toGeoJSON(items.value, geometryOptions.value);
					geojsonLoading.value = false;

					if (!cameraOptions.value || shouldUpdateCamera.value) {
						geojsonBounds.value = geojson.value.bbox;
					}
				} catch (error: any) {
					geojsonLoading.value = false;
					// Backoffice: the message of the parser error (DR keeps the Error object and prints it).
					geojsonError.value = error?.message ?? String(error);
					geojson.value = { type: 'FeatureCollection', features: [] };
				}
			} else {
				geojson.value = { type: 'FeatureCollection', features: [] };
			}
		}

		const directusSource = ref<Record<string, unknown>>({
			type: 'geojson',
			data: {
				type: 'FeatureCollection',
				features: [],
			},
		});

		watch(clusterData, updateSource, { immediate: true });

		function updateSource() {
			directusSource.value = merge({}, directusSource.value, {
				cluster: clusterData.value,
			});
		}

		function setSelection(ids: PrimaryKey[]) {
			selection.value = Array.from(new Set(ids));
		}

		function pushSelection(ids: PrimaryKey[]) {
			selection.value = Array.from(new Set(selection.value.concat(ids)));
		}

		function handleSelect({ ids, replace }: { ids: PrimaryKey[]; replace: boolean }) {
			if (replace) setSelection(ids);
			else pushSelection(ids);
		}

		function handleClick({ id, replace }: { id: PrimaryKey; replace: boolean }) {
			if (props.selectMode) {
				handleSelect({ ids: [id], replace });
			} else {
				router.push(getItemRoute(unref(collection), id));
			}
		}

		const featureId = computed(() => {
			return props.readonly ? null : (primaryKeyField.value?.field ?? null);
		});

		const showingCount = computed(() => {
			if (totalCount.value === null || itemCount.value === null) return;

			// Return total count if no geometry field is selected
			if (!geometryOptions.value) return t('item_count', { count: n(totalCount.value) }, totalCount.value);

			if (totalPages.value > 1)
				return formatItemsCountPaginated({
					currentItems: itemCount.value,
					currentPage: page.value,
					perPage: limit.value,
					isFiltered: !!props.filterUser,
					totalItems: totalCount.value,
					i18n: { t, n },
				});

			return formatItemsCountRelative({
				totalItems: totalCount.value,
				currentItems: itemCount.value,
				isFiltered: !!props.filterUser,
				i18n: { t, n },
			});
		});

		type ItemPopup = { item?: any; position?: { x: number; y: number } };
		const itemPopup = ref<ItemPopup>({ item: null });

		function updateItemPopup(update: Partial<ItemPopup>) {
			if ('item' in update) {
				const field = primaryKeyField.value?.field;
				update.item = !field ? null : (items.value.find((i) => i[field] === update.item) ?? null);
			}

			itemPopup.value = merge({}, itemPopup.value, update);
		}

		return {
			collection,
			geojson,
			directusSource,
			directusLayers: getMapStyle(),
			featureId,
			geojsonBounds,
			geojsonLoading,
			geojsonError,
			geometryOptions,
			handleClick,
			handleSelect,
			geometryField,
			displayTemplate,
			isGeometryFieldNative,
			cameraOptions,
			clusterData,
			items,
			loading,
			error,
			totalPages,
			page,
			toPage,
			totalCount,
			itemCount,
			fieldsInCollection,
			limit,
			primaryKeyField,
			sort,
			info,
			showingCount,
			refresh,
			resetPresetAndRefresh,
			geometryFields,
			fitDataBounds,
			template,
			itemPopup,
			updateItemPopup,
			download,
		};

		async function resetPresetAndRefresh() {
			await props?.resetPreset?.();
			refresh();
		}

		function refresh() {
			getItems();
			getTotalCount();
			getItemCount();
		}

		function download() {
			if (!collection.value) return;
			saveAsCSV(collection.value, queryFields.value, items.value);
		}

		function toPage(newPage: number) {
			page.value = newPage;
		}
	},
});
