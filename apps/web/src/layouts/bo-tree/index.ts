// Backoffice (spec 043, D-239, recipe Q-61; no DR counterpart): the items of a collection as a tree over a many-to-one
// field that points to the collection itself. Levels load on demand, 100 items at a time; one aggregate per loaded page
// gives the number of children of its items. A search or a user filter shows the matches as a flat, paginated list.
// A move is one PATCH of an array (the parent, and the sort numbers of the target level), so it is written whole or not
// at all; /utils/sort is not used (it renumbers the whole collection when a number is used twice, research R4.3).
import { getEndpoint, getFieldsFromTemplate, mergeFilters } from '@directus/utils';
import type { Filter } from '@directus/types';
import { throttle } from 'lodash-es';
import { computed, defineAsyncComponent, ref, toRefs, watch, type WritableComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { requestEndpoint, sdk } from '../../api/sdk.ts';
import { useCollection } from '../../composables/use-collection.ts';
import { useItems } from '../../composables/use-items.ts';
import { useLayoutClickHandler } from '../../composables/use-layout-click-handler.ts';
import { useCollectionPermissions } from '../../composables/use-permissions/index.ts';
import { isFieldAllowed } from '../../composables/use-permissions/utils/is-field-allowed.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useServerStore } from '../../stores/server.ts';
import { useUserStore } from '../../stores/user.ts';
import { adjustFieldsForDisplays } from '../../utils/adjust-fields-for-displays.ts';
import { formatItemsCountPaginated } from '../../utils/format-items-count.ts';
import { renderPlainStringTemplate } from '../../utils/render-string-template.ts';
import { saveAsCSV } from '../../utils/save-as-csv.ts';
import { syncRefProperty } from '../../utils/sync-ref-property.ts';
import { defineLayout, type LayoutContext, type LayoutProps } from '../types.ts';
import type { Item, LayoutOptions, LayoutQuery, LevelKey, MoveInto, PrimaryKey, TreeLevel } from './types.ts';

const PAGE = 100;
const ROOT: LevelKey = '';

const levelKey = (parent: PrimaryKey | null): LevelKey => (parent === null ? ROOT : String(parent));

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
	id: 'bo-tree',
	name: '$t:layout-bo-tree',
	icon: 'account_tree',
	component: defineAsyncComponent(() => import('./Tree.vue')),
	slots: {
		options: defineAsyncComponent(() => import('./TreeOptions.vue')),
		sidebar: () => undefined,
		actions: defineAsyncComponent(() => import('./TreeActions.vue')),
	},
	headerShadow: false,
	setup(props, { emit }) {
		const { t, n } = useI18n();
		const relationsStore = useRelationsStore();
		const permissionsStore = usePermissionsStore();
		const userStore = useUserStore();
		const serverStore = useServerStore();

		const selection = useSync(props, 'selection', emit);
		const layoutOptions = useSync(props, 'layoutOptions', emit);
		const layoutQuery = useSync(props, 'layoutQuery', emit);

		const { collection, filter, filterSystem, filterUser, search } = toRefs(props);
		const { info, primaryKeyField, fields: fieldsInCollection, sortField: manualSortField } = useCollection(collection);
		const { onClick } = useLayoutClickHandler({ props, selection, primaryKeyField });

		const flat = computed(() => !!search.value || !!(filterUser.value && Object.keys(filterUser.value).length > 0));

		const { parentFields, parentField, template, subtitle, sortField, sortDirection } = useOptions();
		const { sort, fields, page, limit } = useQuery();
		const { canMove, canReorderAny } = useMovePermissions();

		// The flat list: nothing is requested while the tree is shown (no collection).
		const flatCollection = computed(() => (flat.value ? collection.value : null));

		const {
			items,
			loading: flatLoading,
			error: flatError,
			totalPages,
			itemCount: flatCount,
			totalCount: flatTotal,
			getItems,
			getItemCount,
			getTotalCount,
			clearCountCache,
		} = useItems(flatCollection, { sort, limit, page, fields, filter, search, filterSystem });

		const levels = ref<Record<LevelKey, TreeLevel>>({});
		/** Number of children per item key, known before the item is opened; ROOT holds the number of root items. */
		const counts = ref<Record<LevelKey, number>>({});
		const open = ref<Record<LevelKey, boolean>>({});
		const saving = ref(false);
		const treeLoading = ref(false);
		const treeError = ref<any>(null);
		const treeCount = ref<number | null>(null);

		/** Answers of requests sent before the last reload are dropped. */
		let generation = 0;

		const pageSize = computed(() => {
			const max = serverStore.info.queryLimit?.max;
			return max && max > 0 ? Math.min(PAGE, max) : PAGE;
		});

		const loadTree = throttle(() => reload(), 500);

		watch([collection, parentField], () => {
			levels.value = {};
			counts.value = {};
			open.value = {};
			treeCount.value = null;
		});

		watch(flat, (isFlat) => {
			if (isFlat) page.value = 1;
		});

		// As text: the options and filter objects are new ones after each write of the preset.
		watch(
			() => JSON.stringify([collection.value, flat.value, parentField.value, filter.value, sort.value, fields.value]),
			() => loadTree(),
			{ immediate: true },
		);

		const loading = computed(() => (flat.value ? flatLoading.value : treeLoading.value));
		const error = computed(() => (flat.value ? flatError.value : treeError.value));
		const itemCount = computed(() => (flat.value ? flatCount.value : treeCount.value));

		const showingCount = computed(() => {
			if (!itemCount.value) return;
			if (!flat.value) return t('item_count', { count: n(itemCount.value) }, itemCount.value);

			return formatItemsCountPaginated({
				currentItems: itemCount.value,
				currentPage: page.value,
				perPage: limit.value,
				isFiltered: !!filterUser.value,
				...(flatTotal.value === null ? {} : { totalItems: flatTotal.value }),
				i18n: { t, n },
			});
		});

		return {
			info,
			primaryKeyField,
			fieldsInCollection,
			manualSortField,
			parentFields,
			parentField,
			template,
			subtitle,
			sortField,
			sortDirection,
			flat,
			items,
			page,
			limit,
			totalPages,
			loading,
			error,
			itemCount,
			showingCount,
			levels,
			counts,
			open,
			saving,
			canMove,
			pkOf,
			labelOf,
			levelItems,
			remaining,
			canReorder,
			toggle,
			expand,
			loadMore,
			move,
			moveInto,
			reorder,
			parentOf,
			onClick,
			toPage: (value: number) => (page.value = value),
			refresh,
			download,
			resetPresetAndRefresh,
		};

		function useOptions() {
			const parentFields = computed(() =>
				relationsStore.relations
					.filter(
						(relation) => relation.collection === collection.value && relation.related_collection === collection.value,
					)
					.flatMap((relation) => fieldsInCollection.value.filter((field) => field.field === relation.field)),
			);

			const parentField = computed<string | undefined>({
				get() {
					const saved = layoutOptions.value?.parentField;
					if (parentFields.value.some(({ field }) => field === saved)) return saved;
					return parentFields.value.length === 1 ? parentFields.value[0]!.field : undefined;
				},
				set: (value) => setOption('parentField', value),
			});

			const template = computed<string>({
				get: () =>
					textOption('template') ??
					info.value?.meta?.display_template ??
					(primaryKeyField.value ? `{{ ${primaryKeyField.value.field} }}` : ''),
				set: (value) => setOption('template', value || undefined),
			});

			const subtitle = computed<string | undefined>({
				get: () => textOption('subtitle'),
				set: (value) => setOption('subtitle', value || undefined),
			});

			const sortField = computed<string | undefined>({
				get() {
					const saved = layoutOptions.value?.sortField;
					if (fieldsInCollection.value.some(({ field }) => field === saved)) return saved;
					return primaryKeyField.value?.field;
				},
				set: (value) => setOption('sortField', value),
			});

			const sortDirection = computed<'asc' | 'desc'>({
				get: () => (layoutOptions.value?.sortDirection === 'desc' ? 'desc' : 'asc'),
				set: (value) => setOption('sortDirection', value),
			});

			return { parentFields, parentField, template, subtitle, sortField, sortDirection };
		}

		function textOption(key: 'template' | 'subtitle'): string | undefined {
			const value = layoutOptions.value?.[key];
			return typeof value === 'string' && value ? value : undefined;
		}

		function setOption<K extends keyof LayoutOptions>(key: K, value: LayoutOptions[K] | undefined) {
			layoutOptions.value = { ...layoutOptions.value, [key]: value } as LayoutOptions;
		}

		function useQuery() {
			const sort = computed<string[]>(() => {
				if (manualSortField.value) return [manualSortField.value];
				if (!sortField.value) return [];
				return [`${sortDirection.value === 'desc' ? '-' : ''}${sortField.value}`];
			});

			const fields = computed<string[]>(() => {
				if (!collection.value || !primaryKeyField.value) return [];

				const shown = [template.value, subtitle.value ?? ''].flatMap((value) => getFieldsFromTemplate(value));

				return [
					...new Set(
						[
							primaryKeyField.value.field,
							...adjustFieldsForDisplays(shown, collection.value),
							parentField.value,
							manualSortField.value,
						].filter((field): field is string => !!field),
					),
				];
			});

			return {
				sort,
				fields,
				page: syncRefProperty(layoutQuery, 'page', 1) as WritableComputedRef<number>,
				limit: syncRefProperty(layoutQuery, 'limit', 25) as WritableComputedRef<number>,
			};
		}

		function useMovePermissions() {
			const { sortAllowed } = useCollectionPermissions(collection);
			const editable = computed(() => !flat.value && !props.selectMode && !props.readonly);

			const canMove = computed(() => {
				if (!editable.value || !collection.value || !parentField.value) return false;
				const field = parentFields.value.find(({ field }) => field === parentField.value);
				if (field?.meta?.readonly) return false;
				if (userStore.isAdmin) return true;
				const permission = permissionsStore.getPermission(collection.value, 'update');
				return !!permission && isFieldAllowed(permission, parentField.value);
			});

			const canReorderAny = computed(() => editable.value && !!manualSortField.value && sortAllowed.value);

			return { canMove, canReorderAny };
		}

		function pkOf(item: Item): PrimaryKey {
			return item[primaryKeyField.value!.field];
		}

		function labelOf(item: Item): string {
			return renderPlainStringTemplate(template.value, item) || String(pkOf(item));
		}

		function levelItems(parent: PrimaryKey | null): Item[] {
			return levels.value[levelKey(parent)]?.items ?? [];
		}

		/** Items of a level that are not loaded yet. */
		function remaining(parent: PrimaryKey | null): number {
			const key = levelKey(parent);
			return Math.max(0, (counts.value[key] ?? 0) - (levels.value[key]?.items.length ?? 0));
		}

		/** The order of a level can only be saved when every item of it is known. */
		function canReorder(parent: PrimaryKey | null): boolean {
			return canReorderAny.value && counts.value[levelKey(parent)] !== undefined && remaining(parent) === 0;
		}

		/** Parent of a loaded item; undefined when the item is not in the tree. */
		function parentKeyOf(id: PrimaryKey): LevelKey | undefined {
			return Object.keys(levels.value).find((key) =>
				levels.value[key]!.items.some((item) => String(pkOf(item)) === String(id)),
			);
		}

		function parentOf(id: PrimaryKey): Item | null {
			const key = parentKeyOf(id);
			if (!key) return null;
			const level = parentKeyOf(key);
			return (
				(level === undefined ? undefined : levels.value[level]!.items.find((item) => String(pkOf(item)) === key)) ??
				null
			);
		}

		/** `target` is `id` or one of its loaded descendants. */
		function isInside(target: PrimaryKey, id: PrimaryKey): boolean {
			const seen = new Set<string>();

			for (let key: LevelKey | undefined = String(target); key && !seen.has(key); key = parentKeyOf(key)) {
				if (key === String(id)) return true;
				seen.add(key);
			}

			return false;
		}

		function request<T>(params: Record<string, unknown>): Promise<T> {
			return sdk.request<T>(requestEndpoint(getEndpoint(collection.value!), { params }));
		}

		function withFilter(condition: Record<string, unknown>): Filter {
			return mergeFilters(filter.value ?? null, condition as Filter) as Filter;
		}

		async function fetchCount(where: Filter | null): Promise<number> {
			const pk = primaryKeyField.value!.field;

			const [row] = await request<{ countDistinct: Record<string, string> }[]>({
				aggregate: { countDistinct: pk },
				...(where ? { filter: where } : {}),
			});

			return Number(row!.countDistinct[pk]);
		}

		async function fetchChildCounts(ids: PrimaryKey[]): Promise<Record<LevelKey, number>> {
			const found: Record<LevelKey, number> = Object.fromEntries(ids.map((id) => [String(id), 0]));
			if (ids.length === 0) return found;

			const pk = primaryKeyField.value!.field;
			const parent = parentField.value!;

			const rows = await request<Record<string, any>[]>({
				aggregate: { count: pk },
				groupBy: [parent],
				filter: withFilter({ [parent]: { _in: ids } }),
				limit: ids.length,
			});

			for (const row of rows) found[String(row[parent])] = Number(row['count'][pk]);
			return found;
		}

		/** One page of a level with the child counts of its items; `total` is set when the page tells the level's size. */
		async function fetchPage(parent: PrimaryKey | null, number: number) {
			const parentName = parentField.value!;
			const size = pageSize.value;
			const where = withFilter({ [parentName]: parent === null ? { _null: true } : { _eq: parent } });

			const found = await request<Item[]>({
				filter: where,
				fields: fields.value.join(','),
				sort: sort.value,
				limit: size,
				page: number,
			});

			const [childCounts, total] = await Promise.all([
				fetchChildCounts(found.map(pkOf)),
				found.length < size ? (number - 1) * size + found.length : fetchCount(where),
			]);

			return { found, childCounts, total };
		}

		/** Loads the root and the open levels again, as many pages as were shown, and swaps them in at once. */
		async function reload() {
			const current = ++generation;
			if (flat.value || !collection.value || !primaryKeyField.value || !parentField.value) return;

			treeError.value = null;
			treeLoading.value = !levels.value[ROOT];

			const nextLevels: Record<LevelKey, TreeLevel> = {};
			const nextCounts: Record<LevelKey, number> = {};

			const loadLevel = async (parent: PrimaryKey | null): Promise<void> => {
				const key = levelKey(parent);
				const pages = Math.max(1, Math.ceil(levelItems(parent).length / pageSize.value));

				const results = await Promise.all(Array.from({ length: pages }, (_, index) => fetchPage(parent, index + 1)));

				const loaded = results.flatMap(({ found }) => found);
				nextLevels[key] = { items: loaded, loading: false };
				nextCounts[key] = Math.max(...results.map(({ total }) => total));
				for (const { childCounts } of results) Object.assign(nextCounts, childCounts);

				await Promise.all(
					loaded
						.map(pkOf)
						.filter((id) => open.value[String(id)] && nextCounts[String(id)]! > 0)
						.map(loadLevel),
				);
			};

			try {
				const [count] = await Promise.all([fetchCount(filter.value ?? null), loadLevel(null)]);
				if (current !== generation) return;
				levels.value = nextLevels;
				counts.value = nextCounts;
				treeCount.value = count;
			} catch (err) {
				if (current === generation) treeError.value = err;
			} finally {
				if (current === generation) treeLoading.value = false;
			}
		}

		/** Loads the next page of a level and returns the number of new items. A failed request is thrown. */
		async function loadMore(parent: PrimaryKey | null): Promise<number> {
			const key = levelKey(parent);
			if (levels.value[key]?.loading) return 0;

			const current = generation;
			levels.value[key] = { items: levelItems(parent), loading: true };

			try {
				// Moves change the number of loaded items: the page is taken from it, and known items are skipped.
				const { found, childCounts, total } = await fetchPage(
					parent,
					Math.floor(levelItems(parent).length / pageSize.value) + 1,
				);

				if (current !== generation) return 0;

				const known = new Set(levelItems(parent).map((item) => String(pkOf(item))));
				const added = found.filter((item) => !known.has(String(pkOf(item))));

				levels.value[key] = { items: [...levelItems(parent), ...added], loading: false };
				Object.assign(counts.value, childCounts, { [key]: total });
				return added.length;
			} catch (err) {
				if (current === generation) {
					if (levelItems(parent).length > 0) levels.value[key] = { items: levelItems(parent), loading: false };
					else delete levels.value[key];
				}

				throw err;
			}
		}

		/** Opens an item and returns the number of items loaded for it (0 when they were loaded before). */
		async function expand(id: PrimaryKey): Promise<number> {
			const key = levelKey(id);
			open.value[key] = true;
			if (levels.value[key]) return 0;

			try {
				return await loadMore(id);
			} catch (err) {
				open.value[key] = false;
				throw err;
			}
		}

		async function toggle(id: PrimaryKey): Promise<number> {
			if (!open.value[levelKey(id)]) return expand(id);
			open.value[levelKey(id)] = false;
			return 0;
		}

		function insert(list: Item[], item: Item, index = list.length): Item[] {
			return [...list.slice(0, index), item, ...list.slice(index)];
		}

		/**
		 * Moves an item under `to` (null = root), at `index` among its other children (default: last). Returns false when
		 * there is nothing to save. A rejected save puts both levels back and is thrown.
		 */
		async function move(id: PrimaryKey, to: PrimaryKey | null, index?: number): Promise<boolean> {
			if (!canMove.value || saving.value) return false;
			if (to !== null && isInside(to, id)) return false;

			const from = parentKeyOf(id);
			if (from === undefined || from === levelKey(to)) return false;

			const item = levels.value[from]!.items.find((row) => String(pkOf(row)) === String(id))!;
			return save(item, from, to, insert(levelItems(to), item, canReorder(to) ? index : undefined));
		}

		/** Saves a new order of the children of `parent`. */
		async function reorder(parent: PrimaryKey | null, next: Item[]): Promise<boolean> {
			if (!canReorder(parent) || saving.value) return false;
			return save(null, levelKey(parent), parent, next);
		}

		async function save(moved: Item | null, from: LevelKey, to: PrimaryKey | null, next: Item[]): Promise<boolean> {
			const pk = primaryKeyField.value!.field;
			const parent = parentField.value!;
			const target = levelKey(to);
			const current = generation;

			const numbered = canReorder(to) ? manualSortField.value : null;
			// A target whose children were never loaded, or that is not in the tree: only the parent is written.
			const inTree = counts.value[target] !== undefined;
			const known = inTree && (remaining(to) === 0 || !!levels.value[target]);

			const rows: Item[] = [];

			const placed = next.map((item, index) => {
				const change: Item = {};
				if (item === moved) change[parent] = to;
				if (numbered && item[numbered] !== index + 1) change[numbered] = index + 1;
				if (Object.keys(change).length === 0) return item;
				rows.push({ [pk]: pkOf(item), ...change });
				return { ...item, ...change };
			});

			if (rows.length === 0) return false;

			const before = {
				levels: { [from]: levels.value[from], [target]: levels.value[target] },
				counts: { [from]: counts.value[from], [target]: counts.value[target] },
				open: { [from]: open.value[from], [target]: open.value[target] },
			};

			if (moved) {
				levels.value[from] = {
					...levels.value[from]!,
					items: levels.value[from]!.items.filter((item) => item !== moved),
				};
				counts.value[from] = (counts.value[from] ?? 1) - 1;
				if (inTree) counts.value[target] = counts.value[target]! + 1;
			}

			if (known) {
				levels.value[target] = { items: placed, loading: levels.value[target]?.loading ?? false };
				if (moved && to !== null) open.value[target] = true;
			}

			saving.value = true;

			try {
				await sdk.request(requestEndpoint(getEndpoint(collection.value!), { method: 'PATCH', body: rows }));
			} catch (err) {
				// A reload in between already shows what the server has.
				if (current === generation) {
					restore(levels.value, before.levels);
					restore(counts.value, before.counts);
					restore(open.value, before.open);
				}

				throw err;
			} finally {
				saving.value = false;
			}

			// The reload may have read the levels before the write; a template that shows the parent needs its new values.
			if (current !== generation || fields.value.some((field) => field.startsWith(`${parent}.`))) await reload();
			else if (moved) await recount(inTree ? [from, target] : [from]);

			return true;
		}

		function restore<T>(state: Record<LevelKey, T>, values: Record<LevelKey, T | undefined>) {
			for (const [key, value] of Object.entries(values)) {
				if (value === undefined) delete state[key];
				else state[key] = value;
			}
		}

		/** The child counts of the old and new parent; the counts set by the move stay when the request fails. */
		async function recount(keys: LevelKey[]) {
			const current = generation;

			try {
				const found = await fetchChildCounts(keys.filter((key) => key !== ROOT));
				if (current === generation) Object.assign(counts.value, found);
			} catch {
				// The move is saved; the next reload counts again.
			}
		}

		/** "Move into…": the target may not be in the tree, so its parents are read up to the root first (FR-019). */
		async function moveInto(id: PrimaryKey, to: PrimaryKey): Promise<MoveInto> {
			if (!canMove.value || saving.value || parentKeyOf(id) === levelKey(to)) return 'unchanged';

			saving.value = true;

			try {
				if (!(await isOutside(to, id))) return 'refused';
			} finally {
				saving.value = false;
			}

			return (await move(id, to)) ? 'moved' : 'unchanged';
		}

		async function isOutside(target: PrimaryKey, id: PrimaryKey): Promise<boolean> {
			const pk = primaryKeyField.value!.field;
			const parent = parentField.value!;
			const seen = new Set<string>();

			for (let next: PrimaryKey | null = target; next !== null; ) {
				if (String(next) === String(id) || seen.has(String(next))) return false;
				seen.add(String(next));

				try {
					const row: Item = await sdk.request<Item>(
						requestEndpoint(`${getEndpoint(collection.value!)}/${encodeURIComponent(next)}`, {
							params: { fields: `${pk},${parent}` },
						}),
					);

					next = row[parent] ?? null;
				} catch {
					return false;
				}
			}

			return true;
		}

		async function refresh() {
			clearCountCache();
			if (flat.value) await Promise.all([getItems(), getItemCount(), getTotalCount()]);
			else await reload();
		}

		async function resetPresetAndRefresh() {
			await props?.resetPreset?.();
			await refresh();
		}

		/** The items on screen, in tree order. */
		function shownItems(parent: PrimaryKey | null = null): Item[] {
			return levelItems(parent).flatMap((item) => [
				item,
				...(open.value[String(pkOf(item))] ? shownItems(pkOf(item)) : []),
			]);
		}

		function download() {
			if (!collection.value) return;
			const shown = [template.value, subtitle.value ?? ''].flatMap((value) => getFieldsFromTemplate(value));
			saveAsCSV(collection.value, [...new Set(shown)], flat.value ? items.value : shownItems());
		}
	},
});
