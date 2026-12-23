import { mount } from '@vue/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { BO_LAYOUTS, getInternalLayouts, getLayout, getLayouts, registerLayouts } from './index.ts';
import type { LayoutConfig } from './types.ts';

const Broken = defineComponent({
	setup() {
		throw new Error('boom');
	},
});

const Echo = defineComponent({
	props: { collection: String },
	emits: ['update:selection'],
	setup:
		(props, { emit, slots }) =>
		() =>
			h('button', { onClick: () => emit('update:selection', [1]) }, [props.collection, slots['default']?.()]),
});

describe('registerLayouts (spec 020, FR-064, FR-067)', () => {
	test('internal layouts are kept as is; extension layouts are guarded and pass props, events and slots', async () => {
		const ext = {
			id: 'ext',
			name: 'Ext',
			icon: 'box',
			component: Echo,
			slots: { options: Broken, sidebar: Echo, actions: Echo },
			setup: () => ({}),
		};
		registerLayouts([...getInternalLayouts(), ext as unknown as LayoutConfig]);

		expect(getLayout('tabular')).toBe(getInternalLayouts().find((l) => l.id === 'tabular'));

		const onUpdate = vi.fn();
		const wrapper = mount(getLayout('ext')!.component, {
			props: { collection: 'articles', 'onUpdate:selection': onUpdate },
			slots: { default: () => 'inner' },
		});
		expect(wrapper.text()).toBe('articlesinner');
		await wrapper.find('button').trigger('click');
		expect(onUpdate).toHaveBeenCalledWith([1]);

		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const broken = mount(getLayout('ext')!.slots.options);
		await nextTick();
		expect(broken.text()).toContain('Unexpected Error');
		warn.mockRestore();

		registerLayouts(getInternalLayouts());
		expect(getLayout('ext')).toBeUndefined();
	});
});

describe('Backoffice layouts (spec 043, D-239, D-239.2)', () => {
	const ids = (collection?: string | null) => getLayouts(collection).map(({ id }) => id);

	test('listed for a user collection only', () => {
		expect(ids('articles')).toEqual(expect.arrayContaining(['bo-spreadsheet', 'bo-timeline', 'bo-tree']));
		expect(getLayout('bo-timeline', 'articles')?.icon).toBe('view_timeline');
		expect(getLayout('bo-spreadsheet', 'articles')?.icon).toBe('table_view');
		expect(getLayout('bo-tree', 'articles')?.icon).toBe('account_tree');

		for (const collection of [undefined, null, 'directus_users', 'directus_files']) {
			expect(ids(collection)).toEqual(['calendar', 'cards', 'kanban', 'map', 'tabular']);
			expect(getLayout('bo-tree', collection)).toBeUndefined();
		}
	});

	test('an extension cannot take their ids', () => {
		const taken = BO_LAYOUTS.map((id) => ({ id, name: 'Taken', icon: 'box', component: Echo, slots: {} }));
		registerLayouts([...getInternalLayouts(), ...(taken as unknown as LayoutConfig[])]);
		expect(getLayouts('articles').some(({ name }) => name === 'Taken')).toBe(false);
		expect(getLayout('bo-tree', 'articles')).toBe(getInternalLayouts().find(({ id }) => id === 'bo-tree'));
		registerLayouts(getInternalLayouts());
	});
});
