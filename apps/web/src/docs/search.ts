// Backoffice (spec 033, FR-050 revised by the owner 2026-12-21): full-text search of the documentation. Every page
// gives entries: the page itself (title, lead, text before its first heading), each h2/h3 section of a Markdown page,
// each API operation, each configuration variable. The anchors are the ones the page shows: Markdown through the same
// renderDoc, configuration tables through the same slugger order as DocsRoute. Matching ignores case and Vietnamese
// diacritics ("tai len" finds "tải lên"); every word of the query must match.
import { createSlugger, renderDoc } from './render.ts';
import type { ConfigTable, DocsApiResource, DocsPage } from './types.ts';

export interface SearchEntry {
	page: DocsPage;
	/** Id of the heading on the page; none: the top of the page. */
	anchor?: string;
	title: string;
	/** Folded title, and folded title plus text: what the query is matched against. */
	folded: { title: string; all: string };
}

/** Shorter queries show the menu, not results. */
export const MIN_QUERY = 2;

export const fold = (text: string): string =>
	text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

const entry = (page: DocsPage, title: string, text: string, anchor?: string): SearchEntry => ({
	page,
	title,
	...(anchor ? { anchor } : {}),
	folded: { title: fold(title), all: fold(`${title} ${text}`) },
});

// Images do not matter for the text; renderDoc refuses an unknown one, so every name gets a placeholder URL.
const ANY_IMAGE = new Proxy({}, { get: () => '#' }) as Record<string, string>;

export function markdownEntries(page: DocsPage, markdown: string): SearchEntry[] {
	const template = document.createElement('template');
	template.innerHTML = renderDoc(markdown, { images: ANY_IMAGE }).html;
	for (const node of template.content.querySelectorAll('.docs-anchor, .docs-copy')) node.remove();

	const entries: SearchEntry[] = [];
	let section: { title: string; anchor?: string; text: string[] } = { title: page.title, text: [page.lead] };

	for (const node of template.content.children) {
		if (node.matches('h2, h3')) {
			entries.push(entry(page, section.title, section.text.join(' '), section.anchor));
			section = { title: node.textContent?.trim() ?? '', anchor: node.id, text: [] };
		} else {
			section.text.push(node.textContent ?? '');
		}
	}

	entries.push(entry(page, section.title, section.text.join(' '), section.anchor));
	return entries;
}

export function apiEntries(page: DocsPage, resource: DocsApiResource): SearchEntry[] {
	return [
		entry(page, page.title, `${page.lead} ${resource.description}`),
		...resource.operations.map((operation) =>
			entry(
				page,
				operation.summary,
				`${operation.method} ${operation.path} ${operation.description}`,
				operation.anchor,
			),
		),
	];
}

export function configEntries(page: DocsPage, tables: ConfigTable[]): SearchEntry[] {
	const slug = createSlugger();
	const entries = [entry(page, page.title, page.lead)];

	for (const table of tables) {
		const anchor = table.title ? slug(table.title) : undefined;
		if (table.title) entries.push(entry(page, table.title, table.note ?? '', anchor));

		for (const row of table.rows) {
			const members = (row.members ?? []).flatMap((member) => [member.name, member.description]);
			entries.push(entry(page, row.name, [row.description, row.note ?? '', ...members].join(' '), anchor));
		}
	}

	return entries;
}

/** Entries that match every word: the whole query in the title first, then every word in the title, then the text. */
export function searchDocs(entries: SearchEntry[], query: string, limit = 50): SearchEntry[] {
	const whole = fold(query).trim();
	const words = whole.split(/\s+/).filter(Boolean);
	if (whole.length < MIN_QUERY) return [];

	const rank = ({ folded }: SearchEntry) => {
		if (folded.title.includes(whole)) return 0;
		if (words.every((word) => folded.title.includes(word))) return 1;
		return words.every((word) => folded.all.includes(word)) ? 2 : -1;
	};

	return entries
		.map((item, index) => ({ item, index, rank: rank(item) }))
		.filter((result) => result.rank >= 0)
		.sort((a, b) => a.rank - b.rank || a.index - b.index)
		.slice(0, limit)
		.map((result) => result.item);
}
