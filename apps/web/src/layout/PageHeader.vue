<!-- Ported from directus/app/src/views/private/private-view/components/private-view-header-bar.vue -->
<script setup lang="ts">
// Backoffice: the page header of the TailAdmin content area (layout-patterns §5, component-specs Breadcrumb): icon,
// h1 title and actions, then the toggle of the right detail panel (L-4, a popover since 2026-10-20: DetailPanel.vue). Feature 014: the DR `headline` row above
// the title (its breadcrumb is not shown, D-101 of 016; the version menu moved to the title row, owner 2026-10-22), the icon color of the collection and the `title-outer:append` slot as
// `title-append`, and the back button of the item page (`back`, DR `show-back`); labelled buttons instead of clickable icons with tooltips (FR-027); the panel toggle shows when
// the page has details (the `sidebar` slot). The sidebar toggle is in AppHeader.
// D-243: below 640px a header with a search field, a labelled button or more than two controls has two lines: the title
// with the detail toggle at its end, then the actions over the width of the content (style block below). Others stay on
// one line and the title truncates. From 640px actions that do not fit after the title go to a second line.
import { type RouteLocationRaw, useRouter } from 'vue-router';
import BoButton from '../components/BoButton.vue';
import BoIcon from '../components/BoIcon.vue';
import DetailPanel from './DetailPanel.vue';

defineProps<{
	title?: string | undefined;
	icon?: string | undefined;
	/** Data color of the icon (collection color, Q-C of 013), as an inline style. */
	iconColor?: string | null | undefined;
	/**
	 * Parent pages (DR v-breadcrumb in the `headline` slot). Not shown (D-101, owner 2026-10-17); the pages keep
	 * passing it, so the breadcrumb can come back in one place.
	 */
	breadcrumb?: { name: string; to: RouteLocationRaw }[] | undefined;
	/** Back button before the title (DR `show-back`): a route, or `true` for the browser history. */
	back?: RouteLocationRaw | true | undefined;
}>();

const router = useRouter();
</script>

<template>
	<div data-page-header class="flex flex-wrap items-center justify-between gap-3 max-md:gap-y-1">
		<div class="flex min-w-0 flex-col justify-center gap-1 max-xl:min-h-11 max-md:max-w-full">
			<!-- D-101: no breadcrumb above the title (owner, 2026-10-17); the headline row is left for the extension `headline` slot. -->
			<div v-if="$slots['headline-append']" class="flex flex-wrap items-center gap-2">
				<!-- The DR headline (extension views); the item page version menu is in `title-append` since 2026-10-22. -->
				<slot name="headline-append" />
			</div>
			<div class="flex min-w-0 items-center gap-3 max-md:gap-2">
				<BoButton
					v-if="back"
					variant="ghost"
					icon="arrow_back"
					:aria-label="$t('back')"
					v-bind="back === true ? {} : { to: back }"
					@click="back === true && router.back()"
				/>
				<BoIcon
					v-if="icon"
					:name="icon"
					class="shrink-0"
					:class="iconColor ? '' : 'text-gray-500 dark:text-gray-400'"
					:style="iconColor ? { color: iconColor } : undefined"
				/>
				<!-- Spec 020 (Q-45): the DR title slots of extension views; `heading` replaces the h1 (DR `title`). -->
				<slot v-if="!back && !icon" name="title-outer:prepend" />
				<slot name="heading">
					<slot name="title:prepend" />
					<!-- tabindex -1: a page moves the focus here when the control that had it is gone (spec 038, Q-56). -->
					<h1
						tabindex="-1"
						class="m-0 min-w-0 truncate text-xl font-semibold text-gray-800 focus:outline-none dark:text-white/90"
					>
						<slot name="title">{{ title }}</slot>
					</h1>
					<slot name="title:append" />
				</slot>
				<slot name="title-append" />
			</div>
		</div>

		<div
			data-header-end
			class="flex shrink-0 items-center gap-3 max-xl:ms-auto max-md:max-w-full max-md:shrink max-md:flex-wrap max-md:justify-end max-md:gap-2 max-md:has-[.search-input:is(.active,.has-content)]:w-full"
		>
			<div data-header-actions class="contents">
				<slot name="actions:prepend" />
				<slot name="actions" />
				<slot name="actions:append" />
			</div>

			<DetailPanel v-if="$slots['sidebar']"><slot name="sidebar" /></DetailPanel>
		</div>
	</div>
</template>

<style>
@media (width < 40rem) {
	[data-page-header] > :first-child {
		flex: 1 1 0;
	}

	[data-page-header]:has(
		[data-header-actions] .search-input,
		[data-header-actions] > :is(a, button):not([aria-label]),
		:is([data-header-actions], [data-header-actions] > .contents) > :nth-child(3),
		[data-header-actions]:not(:last-child) > :nth-child(2),
		[data-header-actions]:not(:last-child) > .contents > :nth-child(2)
	) {
		row-gap: 0.5rem;

		[data-header-end] {
			display: contents;
		}

		/* From under the ☰ button (40px and its 4px gap) to the end of the content, 4px inside the header row. */
		[data-header-actions] {
			order: 1;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: flex-end;
			gap: 0.5rem;
			width: calc(100% + 2.25rem);
			margin-inline: -2.5rem 0.25rem;
			padding-bottom: 0.25rem;
		}

		.search-input {
			flex: 1 1 0;
			min-width: 8rem;
			max-width: none;

			input {
				flex: 1 1 0;
				padding-inline: 0.25rem;
			}
		}

		/* No search field: the last button (Save, Edit) takes the free width and shows its name. A page may wrap its
		   buttons in a `contents` box, or the save button and its menu in a flex box. */
		[data-header-actions]:not(:has(.search-input)) {
			> :last-child,
			> .contents > :last-child,
			> :not(.contents):last-child > :is(a, button):first-child {
				flex: 1 1 0;
			}

			> :is(a, button):last-child[aria-label]::after,
			> .contents > :is(a, button):last-child[aria-label]::after,
			> :not(.contents):last-child > :is(a, button):first-child[aria-label]::after {
				content: attr(aria-label);
			}
		}
	}
}
</style>
