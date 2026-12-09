// Backoffice (spec 033, FR-038, amendment 2026-11-18): the language of the documentation content follows the app
// language: Vietnamese for vi-VN, English for every other language. The nav of that language goes with it.
// Owner 2026-12-10: the reader can pick the other language on the page (DocsRoute); the choice stays in this browser
// and then wins over the app language.
import { useLocalStorage } from '@vueuse/core';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { docsLangOf, docsNavs } from '../../docs/nav.ts';
import type { DocsLang } from '../../docs/types.ts';

const chosen = useLocalStorage<DocsLang | null>('backoffice-docs-lang', null);

export function useDocsLang() {
	const { locale } = useI18n();
	// A stored value that is no docs language (edited by hand) counts as no choice.
	const lang = computed(() =>
		chosen.value && chosen.value in docsNavs ? chosen.value : docsLangOf(String(locale.value)),
	);
	const nav = computed(() => docsNavs[lang.value]);
	const setLang = (value: DocsLang) => void (chosen.value = value);

	return { lang, nav, setLang };
}

/** @internal Reset the module state between tests. */
export function _resetDocsLang() {
	chosen.value = null;
}
