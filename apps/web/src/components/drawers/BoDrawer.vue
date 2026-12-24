<!-- Ported from directus/app/src/components/v-drawer.vue -->
<script lang="ts">
import type { InjectionKey } from 'vue';

/** Depth of the enclosing drawer: a nested drawer has a transparent overlay so the page dims once. */
export const BO_DRAWER_DEPTH: InjectionKey<number> = Symbol('bo-drawer-depth');
</script>

<script setup lang="ts">
// Backoffice: layout-patterns §8 Drawer recipe (nháp, 013) on a Reka Dialog instead of v-dialog + v-overlay; the
// header is v-drawer-header.vue folded in. Reka gives the focus trap, scroll lock, aria-hidden siblings and the focus
// return to the element focused before opening; nested drawers are separate DialogRoots and Reka only lets the top
// layer react to Esc and outside clicks. Feature 014: an optional `sidebar` slot (FR-029, layout-patterns §8): a
// 240 px panel on the end side from `xl`, a collapsible section at the top of the body below `xl`; not resizeable. No
// "nudge" animation of a persistent drawer.
import { DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { computed, inject, provide, ref, useSlots, useTemplateRef, watch } from 'vue';
import BoIcon from '../BoIcon.vue';

export type ApplyShortcut = 'meta+enter' | 'meta+s';

export interface Props {
	title: string;
	subtitle?: string | null;
	modelValue?: boolean | undefined;
	persistent?: boolean;
	icon?: string;
	/**
	 * Color of the icon displayed in the drawer header.
	 */
	iconColor?: string | undefined;
	cancelable?: boolean;
	applyShortcut?: ApplyShortcut;
	/**
	 * Feature 015 (recipe Q-16, image editor): full width at every breakpoint and a body without padding or scroll; as a
	 * popup 64rem wide and as high as the window allows.
	 */
	flush?: boolean;
	/** Feature 016 (recipe Q-22, field drawer): as wide as the window up to `max-w-5xl`. */
	wide?: boolean;
	/** Spec 020 (DR v-drawer `sidebarLabel`): name of the sidebar, "Sidebar" when unset. */
	sidebarLabel?: string | undefined;
	/** Owner 2026-12-11 (D-226): a centred dialog as high as its content instead of the end-side panel. */
	popup?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
	subtitle: null,
	modelValue: undefined,
	iconColor: undefined,
	persistent: false,
	icon: 'box',
	cancelable: true,
	applyShortcut: 'meta+enter',
	flush: false,
	wide: false,
	sidebarLabel: undefined,
	popup: false,
});

const emit = defineEmits(['cancel', 'apply', 'update:modelValue']);

const localActive = ref(false);
const sidebarOpen = ref(false);

const scrollContainer = useTemplateRef<HTMLElement>('scroll-container');
provide('main-element', scrollContainer);

const depth = inject(BO_DRAWER_DEPTH, 0);
provide(BO_DRAWER_DEPTH, depth + 1);

const slots = useSlots();

// D-226: each nested level is 3rem narrower and 1rem lower, so the popups below show as a dimmed stack.
const popupStyle = computed(() => {
	if (!props.popup) return undefined;

	const max = props.wide || props.flush ? '64rem' : slots['sidebar'] ? '880px' : '700px';
	const inset = depth * 3;
	const maxHeight = `calc(100dvh - ${2 + depth * 2}rem)`;

	return {
		width: `calc(100% - ${2 + inset}rem)`,
		maxWidth: `calc(${max} - ${inset}rem)`,
		maxHeight,
		// A flush body (image editor) fills the box and has no height of its own.
		height: props.flush ? maxHeight : undefined,
		marginTop: `${depth}rem`,
	};
});

const internalActive = computed({
	get() {
		return props.modelValue === undefined ? localActive.value : props.modelValue;
	},
	set(newActive: boolean) {
		localActive.value = newActive;
		emit('update:modelValue', newActive);
	},
});

// Backoffice: v-dialog emits `esc` and the drawer turns it into `cancel`; the parent closes the drawer (it may ask
// about unsaved changes first, FR-084).
function onEscape(event: KeyboardEvent) {
	event.preventDefault();
	if (props.cancelable) emit('cancel');
}

// v-dialog emitToggle: an overlay click closes unless persistent.
function onPointerDownOutside(event: Event) {
	if (props.persistent) event.preventDefault();
}

// v-dialog useShortcut(applyShortcut) (meta = Cmd on macOS, Ctrl elsewhere, as translateShortcut).
function onKeydown(event: KeyboardEvent) {
	const key = props.applyShortcut === 'meta+s' ? 's' : 'Enter';

	if ((event.metaKey || event.ctrlKey) && event.key === key) {
		event.preventDefault();
		emit('apply');
	}
}

// Backoffice (FR-094, T094): the focus returns to the element focused before opening. Reka's FocusScope records it
// on mount, after a child with autofocus (the BoForm of the list or item drawers) already took the focus, and then
// sent the focus to the body on close. Recorded here when the drawer opens, before its content mounts.
let returnFocus: HTMLElement | null = null;

watch(
	internalActive,
	(open) => {
		if (open) returnFocus = document.activeElement as HTMLElement | null;
	},
	{ flush: 'sync', immediate: true },
);

function onCloseAutoFocus(event: Event) {
	if (returnFocus?.isConnected && returnFocus !== document.body) {
		event.preventDefault();
		returnFocus.focus();
	}

	returnFocus = null;
}

// Recipe: focus goes to the first focusable element of the body, else to the panel itself.
function onOpenAutoFocus(event: Event) {
	event.preventDefault();

	const target = scrollContainer.value?.querySelector<HTMLElement>(
		'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
	);

	(target ?? (scrollContainer.value?.closest('[role="dialog"]') as HTMLElement | null))?.focus();
}

const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
</script>

<template>
	<slot name="activator" v-bind="{ on: () => (internalActive = true) }" />

	<DialogRoot v-model:open="internalActive">
		<DialogPortal>
			<DialogOverlay
				class="bo-drawer-overlay fixed inset-0 z-99999"
				:class="
					depth === 0
						? 'bg-gray-900/50 dark:bg-gray-950/80'
						: popup
							? 'bg-gray-900/40 dark:bg-gray-950/70'
							: 'bg-transparent'
				"
			/>
			<DialogContent
				class="bo-drawer fixed z-99999 flex flex-col bg-white shadow-theme-xl outline-hidden dark:bg-gray-900"
				:class="
					popup
						? 'bo-popup top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl dark:border dark:border-gray-700'
						: [
								'inset-y-0 end-0 w-full dark:border-s dark:border-gray-800',
								wide ? 'max-w-5xl' : flush ? '' : $slots['sidebar'] ? 'xl:w-[880px]' : 'xl:w-[640px]',
							]
				"
				:style="popupStyle"
				:data-depth="depth"
				v-bind="subtitle ? {} : { 'aria-describedby': undefined }"
				@escape-key-down="onEscape"
				@pointer-down-outside="onPointerDownOutside"
				@open-auto-focus="onOpenAutoFocus"
				@close-auto-focus="onCloseAutoFocus"
				@keydown="onKeydown"
			>
				<!-- D-243: on a phone actions that leave the title under 10rem go to a second line, at the end side. -->
				<header
					class="flex items-center gap-3 border-b border-gray-200 px-6 py-4 max-md:flex-wrap max-md:gap-y-2 max-md:px-4 max-md:py-3 dark:border-gray-800"
				>
					<button
						v-if="cancelable"
						type="button"
						:aria-label="$t('cancel')"
						:title="`${$t('cancel')} (Esc)`"
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:bg-white/[0.05] dark:text-gray-400 dark:hover:bg-white/[0.07] dark:hover:text-gray-300"
						:class="FOCUS"
						@click="$emit('cancel')"
					>
						<BoIcon name="close" />
					</button>

					<span
						v-if="icon"
						class="header-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
						:style="iconColor ? { color: iconColor } : undefined"
					>
						<BoIcon :name="icon" size="sm" />
					</span>

					<slot name="title-outer:prepend" />

					<div class="min-w-0 flex-1 max-md:basis-40">
						<slot name="subtitle">
							<DialogDescription v-if="subtitle" class="truncate text-theme-xs text-gray-500 dark:text-gray-400">
								{{ subtitle }}
							</DialogDescription>
						</slot>
						<slot name="title">
							<div class="flex min-w-0 items-center gap-2">
								<slot name="title:prepend" />
								<DialogTitle class="m-0 min-w-0 truncate text-lg font-semibold text-gray-800 dark:text-white/90">
									{{ title }}
								</DialogTitle>
								<slot name="header:append" />
							</div>
						</slot>
					</div>

					<div
						v-if="$slots['actions'] || $slots['actions:prepend'] || $slots['actions:append']"
						class="flex shrink-0 items-center gap-2 max-md:ms-auto max-md:max-w-full max-md:has-[.search-input:is(.active,.has-content)]:w-full"
					>
						<slot name="actions:prepend" />
						<slot name="actions" />
						<slot name="actions:append" />
					</div>
				</header>

				<!-- --bo-sticky-top: a sticky box of the body (the cards layout header) stops at the body padding, so it
				     sticks that far higher; without it the scrolled content shows in the padding above the box. -->
				<div v-if="$slots['sidebar']" class="flex min-h-0 flex-1 flex-col xl:flex-row">
					<main
						ref="scroll-container"
						class="custom-scrollbar order-2 min-h-0 flex-1 overflow-y-auto px-6 py-6 [--bo-sticky-top:-1.5rem] max-md:px-4 xl:order-1"
					>
						<slot />
					</main>
					<!-- Below xl the open sidebar is above the content: at most half the height, scrolling, so main keeps room
					     (DR scrolls it with the content, v-drawer.vue:187-219). -->
					<aside
						:aria-label="sidebarLabel || $t('sidebar')"
						class="order-1 shrink-0 border-b border-gray-200 max-xl:max-h-[50%] max-xl:overflow-y-auto xl:order-2 xl:w-60 xl:overflow-y-auto xl:border-s xl:border-b-0 dark:border-gray-800"
					>
						<button
							type="button"
							class="flex w-full items-center justify-between px-6 py-3 text-theme-sm font-medium text-gray-700 xl:hidden dark:text-gray-400"
							:class="FOCUS"
							:aria-expanded="sidebarOpen"
							@click="sidebarOpen = !sidebarOpen"
						>
							{{ sidebarLabel || $t('sidebar') }}
							<BoIcon name="expand_more" size="sm" :class="{ 'rotate-180': sidebarOpen }" />
						</button>
						<div :class="{ 'max-xl:hidden': !sidebarOpen }"><slot name="sidebar" /></div>
					</aside>
				</div>
				<main
					v-else
					ref="scroll-container"
					class="min-h-0 flex-1"
					:class="
						flush
							? 'flex flex-col overflow-hidden'
							: 'custom-scrollbar overflow-y-auto px-6 py-6 [--bo-sticky-top:-1.5rem] max-md:px-4'
					"
				>
					<slot />
				</main>
			</DialogContent>
		</DialogPortal>
	</DialogRoot>
</template>

<style scoped>
/* DR TransitionDialog (right placement): slide in from the end side; off under reduced motion. */
.bo-drawer[data-state='open'] {
	animation: bo-drawer-in 250ms ease-out;
}

.bo-drawer[data-state='closed'] {
	animation: bo-drawer-out 200ms ease-in;
}

/* Popup: fade and grow from 96 %; `scale`, since the centring uses `translate`. */
.bo-drawer.bo-popup[data-state='open'] {
	animation: bo-popup-in 200ms ease-out;
}

.bo-drawer.bo-popup[data-state='closed'] {
	animation: bo-popup-out 150ms ease-in;
}

@keyframes bo-popup-in {
	from {
		opacity: 0;
		scale: 0.96;
	}
}

@keyframes bo-popup-out {
	to {
		opacity: 0;
		scale: 0.96;
	}
}

.bo-drawer-overlay[data-state='open'] {
	animation: bo-drawer-fade-in 250ms ease-out;
}

.bo-drawer-overlay[data-state='closed'] {
	animation: bo-drawer-fade-out 200ms ease-in;
}

@keyframes bo-drawer-in {
	from {
		translate: var(--bo-drawer-offset, 100%) 0;
	}
}

@keyframes bo-drawer-out {
	to {
		translate: var(--bo-drawer-offset, 100%) 0;
	}
}

@keyframes bo-drawer-fade-in {
	from {
		opacity: 0;
	}
}

@keyframes bo-drawer-fade-out {
	to {
		opacity: 0;
	}
}

.bo-drawer:dir(rtl) {
	--bo-drawer-offset: -100%;
}

@media (prefers-reduced-motion: reduce) {
	.bo-drawer[data-state],
	.bo-drawer.bo-popup[data-state],
	.bo-drawer-overlay[data-state] {
		animation: none;
	}
}
</style>
