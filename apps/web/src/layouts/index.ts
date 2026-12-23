// Ported from directus/app/src/layouts/index.ts
// Backoffice: no global `layout-<id>` components; the screens render `getLayout(id).component` and its slots (research R4).
import { sortBy } from 'lodash-es';
import { type Component, defineComponent, h } from 'vue';
import BoNotice from '../components/BoNotice.vue';
import ErrorBoundary from '../components/render/ErrorBoundary.vue';
import { i18n } from '../lang/index.ts';
import { isSystemCollection } from '../utils/get-item-route.ts';
import type { LayoutConfig } from './types.ts';

const modules = import.meta.glob<LayoutConfig>('./*/index.ts', { import: 'default', eager: true });

const internal: LayoutConfig[] = sortBy(Object.values(modules), 'id');

let layouts = internal;

/** Backoffice (spec 043, D-239, D-239.2): only offered for user collections (Content, its presets, the item drawer). */
export const BO_LAYOUTS = ['bo-tree', 'bo-timeline', 'bo-spreadsheet'];

export function getInternalLayouts(): LayoutConfig[] {
	return [...internal];
}

/** An extension layout part that throws shows the unexpected_error notice instead of breaking the screen (FR-067). */
function guarded(name: string, component: Component): Component {
	return defineComponent({
		name: `${name}-guard`,
		inheritAttrs: false,
		setup(_props, { attrs, slots }) {
			return () =>
				h(
					ErrorBoundary,
					{ name },
					{
						default: () => h(component, attrs, slots),
						fallback: () => h(BoNotice, { type: 'warning' }, () => i18n.global.t('unexpected_error')),
					},
				);
		},
	});
}

/** Spec 020 (FR-064): the internal layouts and those of app extensions; the screens render the layouts directly, so
 * the error boundary of extension layouts is set here. */
export function registerLayouts(list: LayoutConfig[]): void {
	// Backoffice (spec 043): an extension cannot take the id of a Backoffice layout.
	const allowed = list.filter((layout) => internal.includes(layout) || !BO_LAYOUTS.includes(layout.id));

	layouts = sortBy(
		allowed.map((layout) => {
			if (internal.includes(layout)) return layout;
			const slots = Object.fromEntries(
				Object.entries(layout.slots).map(([key, slot]) => [key, slot && guarded(`layout-${layout.id}-${key}`, slot)]),
			) as LayoutConfig['slots'];
			return { ...layout, component: guarded(`layout-${layout.id}`, layout.component), slots };
		}),
		'id',
	);
}

/** The Backoffice layouts are listed only for a user collection (spec 043, D-239.2). */
export function getLayouts(collection?: string | null): LayoutConfig[] {
	if (collection && !isSystemCollection(collection)) return layouts;
	return layouts.filter((layout) => !BO_LAYOUTS.includes(layout.id));
}

export function getLayout(id: string | null | undefined, collection?: string | null): LayoutConfig | undefined {
	return getLayouts(collection).find((layout) => layout.id === id);
}
