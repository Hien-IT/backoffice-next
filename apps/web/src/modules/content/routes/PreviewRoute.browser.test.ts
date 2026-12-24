// The preview window has no layout around it: the page itself must give the frame its height.
import { page } from '@vitest/browser/context';
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, expect, test } from 'vitest';
import { useCollectionsStore } from '../../../stores/collections.ts';
import '../../../styles/index.css';
import { mountLayout } from '../../../test-utils/layout.ts';
import PreviewRoute from './PreviewRoute.vue';

enableAutoUnmount(afterEach);

test.each([1280, 768, 360])('the preview fills the window under the toolbar at %i px', async (width) => {
	await page.viewport(width, 800);

	const { wrapper } = await mountLayout(PreviewRoute, {
		props: { collection: 'articles', primaryKey: '1' },
		beforeMount: (pinia) => {
			useCollectionsStore(pinia).collections = [
				{ collection: 'articles', meta: { preview_url: 'about:blank' } },
			] as unknown as ReturnType<typeof useCollectionsStore>['collections'];
		},
	});

	const frame = wrapper.get('iframe').element.getBoundingClientRect();

	// 44 px: the toolbar (h-11).
	expect(frame.top).toBe(44);
	expect(frame.bottom).toBe(800);
	expect(frame.right).toBe(width);
	expect(document.documentElement.scrollHeight).toBe(800);
});
