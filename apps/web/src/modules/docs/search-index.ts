// Backoffice (spec 033, FR-050 revised by the owner 2026-12-21): the search index of one docs language, built once on
// the first search from the same lazy chunks the pages load (DocsRoute), then kept for the session. A failed load is
// forgotten, so the next search tries again.
import { flatPages, docsNavs } from '../../docs/nav.ts';
import { apiEntries, configEntries, markdownEntries, type SearchEntry } from '../../docs/search.ts';
import type { ConfigTable, DocsApiResource, DocsLang } from '../../docs/types.ts';

const markdownFiles = import.meta.glob<string>('../../docs/content/**/*.md', { query: '?raw', import: 'default' });
const apiFiles = import.meta.glob<DocsApiResource>(['../../docs/api/generated/**/*.json', '!**/index.json'], {
	import: 'default',
});

const indexes = new Map<DocsLang, Promise<SearchEntry[]>>();

async function build(lang: DocsLang): Promise<SearchEntry[]> {
	const dir = lang === 'en' ? 'en/' : '';
	const tables: Record<string, ConfigTable[]> =
		lang === 'en'
			? (await import('../../docs/configuration/variables.en.ts')).configTablesEn
			: (await import('../../docs/configuration/variables.ts')).configTables;

	const load = <T>(files: Record<string, () => Promise<T>>, file: string) => {
		const loader = files[file];
		if (!loader) throw new Error(`docs search: no file "${file}"`);
		return loader();
	};

	const parts = await Promise.all(
		flatPages(docsNavs[lang]).map(async (page) => {
			if (page.kind === 'markdown') {
				return markdownEntries(page, await load(markdownFiles, `../../docs/content/${dir}${page.source}.md`));
			}
			if (page.kind === 'api') {
				return apiEntries(page, await load(apiFiles, `../../docs/api/generated/${dir}${page.source}.json`));
			}
			return configEntries(page, tables[page.source] ?? []);
		}),
	);

	return parts.flat();
}

export function loadSearchIndex(lang: DocsLang): Promise<SearchEntry[]> {
	let index = indexes.get(lang);

	if (!index) {
		index = build(lang);
		indexes.set(lang, index);
		index.catch(() => indexes.delete(lang));
	}

	return index;
}
