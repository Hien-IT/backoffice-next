// Spec 033 T021 (FR-003, Q-50).
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { fold } from '../../../docs/search.ts';
import type { DocsNav } from '../../../docs/types.ts';
import { i18n } from '../../../lang/index.ts';
import DocsNavigation from './DocsNavigation.vue';

// A small table of contents with a titled group, the same for both languages.
vi.mock('../../../docs/nav.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('../../../docs/nav.ts')>();
	const page = (path: string, title: string) => ({ path, title, lead: 'x', kind: 'markdown' as const, source: 'x' });
	const docsNav: DocsNav = {
		intro: page('', 'Bắt đầu'),
		sections: [
			{
				id: 'guides',
				titleKey: 'docs_guides',
				groups: [
					{ title: 'Module', pages: [page('guides/content', 'Content'), page('guides/files', 'Files')] },
					{ title: 'Tính năng riêng', pages: [page('guides/passkey', 'Passkey')] },
				],
			},
			{ id: 'api', titleKey: 'docs_api', groups: [] },
			{
				id: 'configuration',
				titleKey: 'docs_configuration',
				groups: [{ pages: [page('configuration/general', 'Chung')] }],
			},
		],
	};
	return { ...actual, docsNav, docsNavs: { vi: docsNav, en: docsNav } };
});

const { loadSearchIndex } = vi.hoisted(() => ({ loadSearchIndex: vi.fn() }));
vi.mock('../search-index.ts', () => ({ loadSearchIndex }));

enableAutoUnmount(afterEach);
afterEach(() => {
	i18n.global.locale.value = 'en-US';
	loadSearchIndex.mockReset();
});

async function navigation(path: string) {
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [
			{ path: '/docs/:path(.*)*', component: { render: () => null } },
			{ path: '/:p(.*)*', component: { render: () => null } },
		],
	});
	await router.push(path);
	return mount(DocsNavigation, { global: { plugins: [i18n, router] } });
}

const links = (wrapper: Awaited<ReturnType<typeof navigation>>) =>
	wrapper.findAll('a').map((a) => a.attributes('href'));

describe('DocsNavigation', () => {
	test('a named navigation with the introduction, the parts that have pages, and their pages', async () => {
		const wrapper = await navigation('/docs');

		expect(wrapper.find('nav').attributes('aria-label')).toBe('Documentation');
		expect(wrapper.findAll('section').map((section) => section.attributes('data-docs-section'))).toEqual([
			'guides',
			'configuration',
		]);
		expect(wrapper.findAll('section > p').map((p) => p.text())).toEqual(['Guides', 'Configuration']);
		expect(links(wrapper)).toEqual([
			'/docs',
			'/docs/guides/content',
			'/docs/guides/files',
			'/docs/guides/passkey',
			'/docs/configuration/general',
		]);
	});

	test('the open page is the current one', async () => {
		const wrapper = await navigation('/docs/guides/files');
		const current = wrapper.findAll('a').filter((a) => a.attributes('aria-current') === 'page');

		expect(current.map((a) => a.attributes('href'))).toEqual(['/docs/guides/files']);
		expect(current[0]!.classes()).toContain('menu-dropdown-item-active');
		expect((await navigation('/docs')).find('a[aria-current="page"]').attributes('href')).toBe('/docs');
	});

	test('a titled group collapses and opens; the group of the open page stays open', async () => {
		const wrapper = await navigation('/docs/guides/files');
		const [module, feature] = wrapper.findAll('button');

		expect(module!.text()).toContain('Module');
		expect(module!.attributes('aria-expanded')).toBe('true');
		expect(feature!.attributes('aria-expanded')).toBe('true');

		await feature!.trigger('click');
		expect(feature!.attributes('aria-expanded')).toBe('false');
		expect(wrapper.find('a[href="/docs/guides/passkey"]').element.closest('ul')!.style.display).toBe('none');

		await feature!.trigger('click');
		expect(feature!.attributes('aria-expanded')).toBe('true');

		// The group that holds the open page cannot hide it.
		await module!.trigger('click');
		expect(module!.attributes('aria-expanded')).toBe('true');
	});

	// Owner 2026-12-21 (FR-050 revised).
	describe('search', () => {
		const page = (path: string, title: string) => ({ path, title, lead: 'x', kind: 'markdown' as const, source: 'x' });
		const hit = (path: string, title: string, anchor?: string) => ({
			page: page(path, path === 'guides/files' ? 'Files' : 'Chung'),
			title,
			...(anchor ? { anchor } : {}),
			folded: { title: fold(title), all: fold(title) },
		});

		test('from two characters the results replace the menu, each a link to its section', async () => {
			loadSearchIndex.mockResolvedValue([
				hit('guides/files', 'Tải tệp lên', 'tai-tep-len'),
				hit('configuration/general', 'TEP_PATH'),
			]);
			const wrapper = await navigation('/docs');
			const input = wrapper.find('input[type="search"]');

			expect(wrapper.find('[role="search"]').exists()).toBe(true);
			expect(input.attributes('aria-label')).toBe('Search the documentation');

			await input.setValue('t');
			await flushPromises();
			expect(wrapper.find('[data-docs-search-results]').exists()).toBe(false);
			expect(wrapper.findAll('section')).toHaveLength(2);

			await input.setValue('tep');
			await flushPromises();
			expect(wrapper.findAll('section')).toHaveLength(0);
			expect(links(wrapper)).toEqual(['/docs/guides/files#tai-tep-len', '/docs/configuration/general']);
			expect(wrapper.findAll('[data-docs-search-results] a').map((a) => a.text())).toEqual([
				'Tải tệp lênGuides / Files',
				'TEP_PATHConfiguration',
			]);

			await input.setValue('');
			expect(wrapper.findAll('section')).toHaveLength(2);
		});

		test('says when nothing matches and when the index could not load', async () => {
			loadSearchIndex.mockResolvedValue([hit('guides/files', 'Files')]);
			const wrapper = await navigation('/docs');
			const input = wrapper.find('input[type="search"]');

			await input.setValue('zzz');
			await flushPromises();
			expect(wrapper.find('[role="status"]').text()).toBe('No Results');

			loadSearchIndex.mockRejectedValue(new Error('offline'));
			const failing = await navigation('/docs');
			await failing.find('input[type="search"]').setValue('files');
			await flushPromises();
			expect(failing.find('[role="status"]').text()).toBe('Search could not load. Type again to retry.');
		});

		test('a change of the docs language searches the index of the new language', async () => {
			loadSearchIndex.mockImplementation(async (lang: string) => [
				hit('guides/files', lang === 'vi' ? 'Tải tệp lên' : 'Uploading files', 'anchor'),
			]);
			const wrapper = await navigation('/docs');
			await wrapper.find('input[type="search"]').setValue('upload');
			await flushPromises();
			expect(wrapper.find('[data-docs-search-results]').attributes('lang')).toBe('en');
			expect(wrapper.findAll('[data-docs-search-results] a')).toHaveLength(1);

			i18n.global.locale.value = 'vi-VN';
			await flushPromises();
			expect(loadSearchIndex).toHaveBeenLastCalledWith('vi');
			// "upload" is in the English title only.
			expect(wrapper.find('[data-docs-search-results]').exists()).toBe(false);

			await wrapper.find('input[type="search"]').setValue('tai tep');
			expect(wrapper.find('[data-docs-search-results]').attributes('lang')).toBe('vi');
			expect(wrapper.find('[data-docs-search-results] a').attributes('href')).toBe('/docs/guides/files#anchor');
		});
	});
});
