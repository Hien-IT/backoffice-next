// Owner 2026-12-11: collapsed (no live preview) the form pane is as high as the form and must not clip a menu that
// opens below the last field (the block editor toolbox); open, both panes scroll on their own.
import { mount } from '@vue/test-utils';
import { expect, test } from 'vitest';
import '../styles/index.css';
import SplitPanel from './SplitPanel.vue';

test.each([
	[true, 'visible'],
	[false, 'auto'],
])('collapsed %s: the start pane overflow is %s', (collapsed, overflow) => {
	const wrapper = mount(SplitPanel, {
		attachTo: document.body,
		props: { size: 50, minSize: 20, maxSize: 80, label: 'Live preview', collapsed },
		slots: { start: '<form data-start />', end: '<section data-end />' },
	});

	expect(getComputedStyle(wrapper.get('.sp-start').element).overflowY).toBe(overflow);
	wrapper.unmount();
});
