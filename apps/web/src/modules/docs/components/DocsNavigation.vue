<script setup lang="ts">
// Backoffice (spec 033, FR-003, Q-50): the left menu of the documentation, in the sidebar `navigation` slot. Parts are
// labels, a titled group collapses, a page is a `menu-dropdown-item` link like the Settings sub-menu (layout-patterns
// §12). The group of the open page is always open.
// Owner 2026-12-21 (FR-050 revised): a search box on top, the house pattern of the Content sidebar search. From
// MIN_QUERY characters the results replace the menu (section title, then part / page), each a link to its anchor;
// the index of the docs language loads on the first focus or search.
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute } from 'vue-router';
import BoIcon from '../../../components/BoIcon.vue';
import BoInput from '../../../components/BoInput.vue';
import BoTextOverflow from '../../../components/BoTextOverflow.vue';
import { locate, normalizePath, pageLink } from '../../../docs/nav.ts';
import { MIN_QUERY, searchDocs, type SearchEntry } from '../../../docs/search.ts';
import type { DocsGroup, DocsLang, DocsPage } from '../../../docs/types.ts';
import { fold } from '../../../utils/fold.ts';
import { loadSearchIndex } from '../search-index.ts';
import { useDocsLang } from '../use-docs-lang.ts';

const route = useRoute();
const { t } = useI18n();
const { lang, nav: docsNav } = useDocsLang();

const query = ref('');
const searching = computed(() => fold(query.value).trim().length >= MIN_QUERY);
const index = shallowRef<{ lang: DocsLang; entries: SearchEntry[] } | null>(null);
const indexState = ref<'loading' | 'failed' | null>(null);

async function loadIndex() {
	const wanted = lang.value;
	if (index.value?.lang === wanted) return;

	indexState.value = 'loading';

	try {
		const entries = await loadSearchIndex(wanted);
		if (lang.value !== wanted) return;
		index.value = { lang: wanted, entries };
		indexState.value = null;
	} catch {
		if (lang.value === wanted) indexState.value = 'failed';
	}
}

watch([searching, lang], ([on]) => void (on && loadIndex()));

const results = computed(() =>
	searching.value && index.value?.lang === lang.value ? searchDocs(index.value.entries, query.value) : [],
);

const searchStatus = computed(() => {
	if (!searching.value) return '';
	if (indexState.value === 'failed') return t('docs_search_failed');
	if (indexState.value === 'loading') return t('loading');
	return results.value.length ? '' : t('no_results');
});

const resultLink = (result: SearchEntry) => `${pageLink(result.page)}${result.anchor ? `#${result.anchor}` : ''}`;

function resultContext(result: SearchEntry) {
	const { section } = locate(result.page.path, docsNav.value);
	// A section names its page; a page names only its part.
	const parts = [section ? t(section.titleKey) : null, result.anchor ? result.page.title : null];
	return parts.filter(Boolean).join(' / ');
}

const isActive = (page: DocsPage) => normalizePath(route.params['path'] as string | string[] | undefined) === page.path;

const collapsed = ref(new Set<string>());
const groupKey = (section: string, group: DocsGroup) => `${section}/${group.title ?? ''}`;

const isOpen = (section: string, group: DocsGroup) =>
	!group.title || !collapsed.value.has(groupKey(section, group)) || group.pages.some(isActive);

function toggle(section: string, group: DocsGroup) {
	const key = groupKey(section, group);
	const next = new Set(collapsed.value);

	if (next.has(key)) next.delete(key);
	else next.add(key);

	collapsed.value = next;
}

const FOCUS =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:focus-visible:outline-brand-400';
const ROW = 'menu-dropdown-item min-h-9 gap-2 py-1 text-sm no-underline';
const RESULT = 'menu-dropdown-item min-h-9 flex-col items-stretch gap-0 py-1.5 text-sm no-underline';
const PART = 'mb-1 px-3 text-theme-xs font-medium uppercase text-gray-500 dark:text-gray-400';
const GROUP =
	'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border-0 bg-transparent px-3 py-1 text-start text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5';
</script>

<template>
	<nav class="flex flex-col gap-4" :aria-label="$t('documentation')" data-docs-navigation>
		<!-- z-2 and the background: the menu scrolls under the box, as in the Content sidebar. -->
		<div role="search" class="sticky top-0 z-2 bg-white pb-2 dark:bg-gray-900" @focusin="loadIndex">
			<BoInput
				v-model="query"
				type="search"
				class="h-9!"
				:placeholder="$t('docs_search')"
				:aria-label="$t('docs_search')"
				data-docs-search
			/>
		</div>

		<p role="status" class="sr-only">{{ searchStatus }}</p>

		<template v-if="searching">
			<p v-if="searchStatus" aria-hidden="true" class="m-0 px-3 py-2 text-theme-sm text-gray-500 dark:text-gray-400">
				{{ searchStatus }}
			</p>
			<ul
				v-else
				class="m-0 flex list-none flex-col gap-1 p-0"
				:aria-label="$t('docs_search_results')"
				:lang="lang"
				data-docs-search-results
			>
				<li v-for="result in results" :key="`${resultLink(result)}|${result.title}`">
					<RouterLink :to="resultLink(result)" :class="[RESULT, FOCUS, 'menu-dropdown-item-inactive']">
						<BoTextOverflow :text="result.title" />
						<span class="block truncate text-theme-xs font-normal text-gray-500 dark:text-gray-400">
							{{ resultContext(result) }}
						</span>
					</RouterLink>
				</li>
			</ul>
		</template>

		<template v-else>
			<ul class="m-0 flex list-none flex-col gap-1 p-0">
				<li>
					<RouterLink
						:to="pageLink(docsNav.intro)"
						:class="[ROW, FOCUS, isActive(docsNav.intro) ? 'menu-dropdown-item-active' : 'menu-dropdown-item-inactive']"
						:aria-current="isActive(docsNav.intro) ? 'page' : undefined"
					>
						<BoIcon name="menu_book" size="sm" class="shrink-0" />
						<BoTextOverflow :text="docsNav.intro.title" />
					</RouterLink>
				</li>
			</ul>

			<template v-for="section in docsNav.sections" :key="section.id">
				<section v-if="section.groups.some((group) => group.pages.length)" :data-docs-section="section.id">
					<p :class="PART">{{ $t(section.titleKey) }}</p>

					<template v-for="group in section.groups" :key="group.title ?? ''">
						<button
							v-if="group.title"
							type="button"
							:class="[GROUP, FOCUS]"
							:aria-expanded="isOpen(section.id, group)"
							@click="toggle(section.id, group)"
						>
							<span class="truncate">{{ group.title }}</span>
							<BoIcon :name="isOpen(section.id, group) ? 'expand_less' : 'expand_more'" size="sm" class="shrink-0" />
						</button>

						<ul v-show="isOpen(section.id, group)" class="m-0 flex list-none flex-col gap-1 p-0" :lang="lang">
							<li v-for="page in group.pages" :key="page.path">
								<RouterLink
									:to="pageLink(page)"
									:class="[ROW, FOCUS, isActive(page) ? 'menu-dropdown-item-active' : 'menu-dropdown-item-inactive']"
									:aria-current="isActive(page) ? 'page' : undefined"
								>
									<BoTextOverflow :text="page.title" />
								</RouterLink>
							</li>
						</ul>
					</template>
				</section>
			</template>
		</template>
	</nav>
</template>
