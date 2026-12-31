<script setup lang="ts">
// Backoffice (owner 2026-10-22, D-157): the module bar as a grid of tiles in the project color block of the sidebar
// (AppSidebar, layout-patterns §2), after the owner's mock-up (2026-10-22): an icon per module with its name under it.
// The active module has aria-current and the white tile; the others take the text and tile colors picked from the
// project color (D-163). The module_bar links (Add Link) and the app extension modules (D-144) share one tile with a
// menu (owner 2026-10-22, D-162), in module_bar order; links to other sites open a new tab from it. D-200 (owner
// 2026-10-31): `compact` shows icon-only tiles on one row that share the card width (the owner saw the More tile
// wrap alone at 240 px), the names stay as accessible names and titles.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import BoIcon from '../components/BoIcon.vue';
import BoMenu, { type BoMenuItem } from '../components/BoMenu.vue';
import { type ModuleBarItem, useModuleBar } from './composables/use-module-bar.ts';

const { compact = false } = defineProps<{ compact?: boolean }>();

const { t } = useI18n();
const { mainModules, moreModules, isActive } = useModuleBar();

const moreActive = computed(() => moreModules.value.some(isActive));
const moreItems = computed<BoMenuItem[]>(() =>
	moreModules.value.map((modulePart) => ({
		text: modulePart.name,
		icon: modulePart.icon,
		to: modulePart.to,
		href: modulePart.href,
		active: isActive(modulePart),
	})),
);

const ITEM =
	'flex w-full min-w-0 flex-col items-center justify-center rounded-xl text-theme-xs font-medium no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--project-foreground) dark:focus-visible:outline-white';

// D-276: up to two lines ("Danh mục tài khoản" does not fit in one); every name keeps the height of two, so the icons of a
// row stay level.
const NAME = 'line-clamp-2 min-h-8 w-full text-center leading-4 break-words';

function itemClass(active: boolean) {
	return [
		ITEM,
		compact ? 'py-2' : 'gap-1 px-1 py-1.5',
		active
			? 'bg-white text-gray-800 shadow-theme-sm ring-2 ring-white/60 dark:bg-white/20 dark:text-white dark:shadow-none dark:ring-1 dark:ring-white/30'
			: 'bg-(--project-tile) text-(--project-foreground) hover:bg-(--project-tile-hover) dark:bg-white/5 dark:text-white dark:hover:bg-white/10',
	];
}

function linkProps(modulePart: ModuleBarItem) {
	return modulePart.to !== undefined
		? { to: modulePart.to }
		: { href: modulePart.href, target: '_blank', rel: 'noopener noreferrer' };
}
</script>

<template>
	<nav :aria-label="t('modules')" data-testid="module-bar">
		<ul class="m-0 grid list-none p-0" :class="compact ? 'auto-cols-fr grid-flow-col gap-1' : 'grid-cols-3 gap-2'">
			<li v-for="modulePart in mainModules" :key="modulePart.id">
				<component
					:is="modulePart.to !== undefined ? RouterLink : 'a'"
					v-bind="linkProps(modulePart)"
					:aria-current="isActive(modulePart) ? 'page' : undefined"
					:title="modulePart.name"
					:class="itemClass(isActive(modulePart))"
				>
					<BoIcon :name="modulePart.icon" />
					<span :class="compact ? 'sr-only' : NAME">{{ modulePart.name }}</span>
				</component>
			</li>

			<li v-if="moreModules.length > 0" data-module-group="more">
				<BoMenu :items="moreItems" side="bottom" align="start">
					<template #trigger>
						<button type="button" :title="t('links_and_extensions')" :class="itemClass(moreActive)">
							<BoIcon name="apps" />
							<!-- Name "More: Links and extensions": it starts with the visible label (WCAG 2.5.3). -->
							<span :class="compact ? 'sr-only' : NAME">{{ t('more_modules') }}</span>
							<span class="sr-only">: {{ t('links_and_extensions') }}</span>
						</button>
					</template>
				</BoMenu>
			</li>
		</ul>
	</nav>
</template>
