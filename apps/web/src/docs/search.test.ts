// Spec 033, FR-050 revised by the owner 2026-12-21: the search index of the documentation, on the real content of
// both languages.
import { describe, expect, test } from 'vitest';
import { configTables } from './configuration/variables.ts';
import { configTablesEn } from './configuration/variables.en.ts';
import { docsNavs, flatPages } from './nav.ts';
import { renderDoc } from './render.ts';
import { apiEntries, configEntries, fold, markdownEntries, searchDocs, type SearchEntry } from './search.ts';
import type { DocsApiResource, DocsLang, DocsPage } from './types.ts';

const LANGS: DocsLang[] = ['vi', 'en'];
const dir = (lang: DocsLang) => (lang === 'en' ? 'en/' : '');

const markdown = import.meta.glob<string>('./content/**/*.md', { query: '?raw', import: 'default', eager: true });
const resources = import.meta.glob<DocsApiResource>(['./api/generated/**/*.json', '!**/index.json'], {
	import: 'default',
	eager: true,
});
const tables = { vi: configTables, en: configTablesEn };

function entriesOf(page: DocsPage, lang: DocsLang): SearchEntry[] {
	if (page.kind === 'markdown') return markdownEntries(page, markdown[`./content/${dir(lang)}${page.source}.md`]!);
	if (page.kind === 'api') return apiEntries(page, resources[`./api/generated/${dir(lang)}${page.source}.json`]!);
	return configEntries(page, tables[lang][page.source] ?? []);
}

const index = Object.fromEntries(
	LANGS.map((lang) => [lang, flatPages(docsNavs[lang]).flatMap((page) => entriesOf(page, lang))]),
) as Record<DocsLang, SearchEntry[]>;

const first = (lang: DocsLang, query: string) => {
	const [hit] = searchDocs(index[lang], query);
	return hit && { path: hit.page.path, anchor: hit.anchor, title: hit.title };
};

describe('docs search', () => {
	test('fold drops case and Vietnamese diacritics', () => {
		expect(fold('Tải extension LÊN, Đóng gói')).toBe('tai extension len, dong goi');
	});

	test.each(LANGS)('every Markdown section links to a heading the page renders (%s)', (lang) => {
		for (const page of flatPages(docsNavs[lang]).filter((item) => item.kind === 'markdown')) {
			const source = markdown[`./content/${dir(lang)}${page.source}.md`]!;
			const ids = renderDoc(source, { images: new Proxy({}, { get: () => '#' }) }).headings.map((h) => h.id);
			const [top, ...sections] = markdownEntries(page, source);

			expect(top!.anchor).toBeUndefined();
			expect(top!.title).toBe(page.title);
			expect(sections.map((entry) => entry.anchor)).toEqual(ids);
		}
	});

	test('finds sections, variables and endpoints, without diacritics', () => {
		expect(first('vi', 'dong goi extension')).toEqual({
			path: 'guides/extension-upload',
			anchor: 'dong-goi-extension',
			title: 'Đóng gói extension',
		});
		expect(first('en', 'packaging an extension')).toMatchObject({
			path: 'guides/extension-upload',
			anchor: 'packaging-an-extension',
		});
		expect(first('vi', 'FILES_MAX_UPLOAD_SIZE')).toMatchObject({
			path: expect.stringMatching(/^configuration\//),
			title: 'FILES_MAX_UPLOAD_SIZE',
		});
		// Words of the text only: the section that holds them.
		expect(searchDocs(index.vi, 'COPYFILE_DISABLE').map((hit) => hit.anchor)).toContain('luu-y-khi-dong-goi');
		// An endpoint by its path.
		expect(
			searchDocs(index.en, '/backoffice/extensions/upload').some((hit) => hit.page.path === 'api/backoffice'),
		).toBe(true);
	});

	test('the whole query in a title ranks first, then every word in a title, then the text; short queries find nothing', () => {
		const page: DocsPage = { path: 'p', title: 'P', lead: '', kind: 'markdown', source: 'p' };
		const make = (title: string, text: string): SearchEntry => ({
			page,
			title,
			folded: { title: fold(title), all: fold(`${title} ${text}`) },
		});
		const entries = [make('Other', 'upload file here'), make('File of upload', ''), make('Upload file', '')];

		expect(searchDocs(entries, 'upload file').map((entry) => entry.title)).toEqual([
			'Upload file',
			'File of upload',
			'Other',
		]);
		expect(searchDocs(entries, 'u')).toEqual([]);
		expect(searchDocs(entries, 'missing')).toEqual([]);
		expect(searchDocs(entries, 'upload', 1)).toHaveLength(1);
	});
});
