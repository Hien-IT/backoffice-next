import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { i18n } from '../../lang/index.ts';
import { useSidebarStore } from '../../layout/stores/sidebar.ts';
import BoSelect from '../BoSelect.vue';
import LayoutSidebarDetail from './LayoutSidebarDetail.vue';

vi.mock('../../layouts/index.ts', () => {
	const layouts = [
		{ id: 'cards', name: '$t:layouts.cards.cards', icon: 'grid_4' },
		{ id: 'tabular', name: '$t:layouts.tabular.tabular', icon: 'table_rows' },
	];

	const tree = { id: 'bo-tree', name: '$t:layout-bo-tree', icon: 'account_tree' };
	const timeline = { id: 'bo-timeline', name: '$t:layout-bo-timeline', icon: 'view_timeline' };
	const spreadsheet = { id: 'bo-spreadsheet', name: '$t:layout-bo-spreadsheet', icon: 'table_view' };
	const getLayouts = (collection?: string) => (collection ? [spreadsheet, timeline, tree, ...layouts] : layouts);

	return {
		getLayouts,
		getLayout: (id: string, collection?: string) => getLayouts(collection).find((l) => l.id === id),
	};
});

enableAutoUnmount(afterEach);

beforeEach(() => {
	setActivePinia(createPinia());
	useSidebarStore().activeAccordionItem = 'layout';
});

function setup(modelValue: string | null, collection?: string) {
	return mount(LayoutSidebarDetail, {
		props: { modelValue, collection },
		slots: { default: '<p data-options>options</p>' },
		global: { plugins: [i18n] },
	});
}

test('lists the registered layouts with name and icon, and the layout options slot', () => {
	const wrapper = setup('cards');
	const select = wrapper.findComponent(BoSelect);

	expect(wrapper.text()).toContain('Layout Options');
	expect(select.props('label')).toBe('Layout');
	expect(select.props('items')).toEqual([
		{ text: 'Cards', value: 'cards', icon: 'grid_4' },
		{ text: 'Table', value: 'tabular', icon: 'table_rows' },
	]);
	expect(select.props('modelValue')).toBe('cards');
	expect(wrapper.find('[data-options]').exists()).toBe(true);
});

test('null or an unknown layout shows tabular; choosing emits the id', async () => {
	expect(setup(null).findComponent(BoSelect).props('modelValue')).toBe('tabular');

	const wrapper = setup('unknown');
	expect(wrapper.findComponent(BoSelect).props('modelValue')).toBe('tabular');

	wrapper.findComponent(BoSelect).vm.$emit('update:modelValue', 'cards');
	expect(wrapper.emitted('update:modelValue')).toEqual([['cards']]);
});

// Spec 043 (D-239.2)
test('the layouts of the given collection', () => {
	const select = setup('bo-tree', 'articles').findComponent(BoSelect);
	expect((select.props('items') as { text: string }[]).map(({ text }) => text)).toEqual([
		'Spreadsheet',
		'Timeline',
		'Tree',
		'Cards',
		'Table',
	]);
	expect(select.props('modelValue')).toBe('bo-tree');
	expect(setup('bo-tree').findComponent(BoSelect).props('modelValue')).toBe('tabular');
});
