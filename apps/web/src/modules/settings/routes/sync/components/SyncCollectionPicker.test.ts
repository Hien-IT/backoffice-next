// Backoffice (spec 032 "Bổ sung 2026-12-25", D-214.3, FR-046, FR-051, recipe Q-65): the collections of an export. Every
// collection by default; with "only the chosen" a list in the order of the Data Model, a search, a count, and the
// collections the ticked ones use offered in one step.
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { i18n } from '../../../../../lang/index.ts';
import { useCollectionsStore } from '../../../../../stores/collections.ts';
import { useFieldsStore } from '../../../../../stores/fields.ts';
import { useRelationsStore } from '../../../../../stores/relations.ts';
import SyncCollectionPicker from './SyncCollectionPicker.vue';

enableAutoUnmount(afterEach);

beforeEach(() => {
	setActivePinia(createPinia());
	const store = useCollectionsStore();
	const collection = (name: string, group: string | null = null, schema: unknown = {}) =>
		store.prepareCollectionForApp({
			collection: name,
			meta: { collection: name, group, icon: 'box' },
			schema,
		} as never);

	store.collections = [
		collection('shop', null, null),
		collection('orders', 'shop'),
		collection('invoices', 'shop'),
		collection('customers'),
		collection('invoices_tags'),
		collection('tags'),
		collection('directus_users'),
		collection('directus_collections'),
		collection('backoffice_indexes'),
		collection('directus_files'),
	];

	const field = (collection: string, name: string, system?: true) =>
		({ collection, field: name, type: 'string', meta: { system }, schema: null }) as never;
	useFieldsStore().fields = [
		field('directus_users', 'email', true),
		field('directus_users', 'nickname'),
		// A field Backoffice adds by a migration: in every environment, so it does not list its collection.
		field('directus_collections', 'bo_show_search'),
		// A column of a Backoffice table: no field row, so it is not in the data model.
		{ collection: 'backoffice_indexes', field: 'name', type: 'string', meta: null, schema: {} } as never,
		// The thumbnail the fields store adds to every `directus_files`: nobody added it, and the data model has no such field.
		field('directus_files', '$thumbnail'),
	];

	const relation = (collection: string, name: string, related: string) =>
		({ collection, field: name, related_collection: related, meta: null, schema: null }) as never;
	useRelationsStore().relations = [
		relation('invoices', 'customer', 'customers'),
		relation('invoices', 'owner', 'directus_users'),
		relation('invoices_tags', 'invoice', 'invoices'),
		relation('invoices_tags', 'tag', 'tags'),
	];
});

const mountPicker = (modelValue: string[] | null = null) =>
	mount(SyncCollectionPicker, {
		props: { modelValue, 'onUpdate:modelValue': (value: string[] | null) => wrapper.setProps({ modelValue: value }) },
		global: { plugins: [i18n] },
	});
let wrapper: ReturnType<typeof mountPicker>;

const boxes = () => wrapper.findAll('li [role="checkbox"]');
const names = () => wrapper.findAll('li').map((li) => li.text());
const radio = (index: number) => wrapper.findAll('[role="radio"]')[index]!;

test('every collection by default: no list; "only the chosen" starts with nothing ticked', async () => {
	wrapper = mountPicker();
	expect(radio(0).attributes('aria-checked')).toBe('true');
	expect(wrapper.find('[role="group"]').exists()).toBe(false);

	await radio(1).trigger('click');
	expect(wrapper.props('modelValue')).toEqual([]);
	// The Data Model order (a folder over its collections), then the system collection an admin added a field to.
	expect(names()).toEqual([
		'customers',
		'invoices_tags',
		'shop',
		'invoices',
		'orders',
		'tags',
		'directus_users custom fields',
	]);
	expect(wrapper.get('[data-testid="sync-picked"]').text()).toBe('0 of 7 chosen');
	expect(wrapper.text()).not.toContain('directus_collections');
	expect(wrapper.text()).not.toContain('backoffice_indexes');
	expect(wrapper.text()).not.toContain('directus_files');
});

test('ticks go to the model in list order; the search filters by name; back to every collection keeps the ticks', async () => {
	wrapper = mountPicker([]);
	await boxes()[4]!.trigger('click');
	await boxes()[0]!.trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'orders']);
	expect(wrapper.get('[data-testid="sync-picked"]').text()).toBe('2 of 7 chosen');

	await wrapper.get('input[type="search"]').setValue('INVO');
	expect(names()).toEqual(['invoices_tags', 'invoices']);
	await wrapper.get('input[type="search"]').setValue('nothing');
	expect(names()).toEqual(['No Results']);

	await radio(0).trigger('click');
	expect(wrapper.props('modelValue')).toBeNull();
	await radio(1).trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'orders']);
});

test('FR-051: the collections a ticked one uses are named and added in one step, never on their own', async () => {
	wrapper = mountPicker(['invoices']);
	// The other side of its relation, the junction that points at it, its folder; not the system collection.
	const notice = wrapper.get('[data-testid="sync-related"]');
	expect(notice.text()).toContain(
		'also use: customers (linked to invoices), invoices_tags (linked to invoices), shop (linked to invoices).',
	);
	expect(notice.text()).not.toContain('directus_users');
	expect(wrapper.props('modelValue')).toEqual(['invoices']);

	await notice.get('button').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'invoices_tags', 'shop', 'invoices']);
	// The junction is ticked now: its other side is the next one named.
	expect(wrapper.get('[data-testid="sync-related"]').text()).toContain('tags');
	expect(wrapper.get('[data-testid="sync-related"] button').text()).toBe('Add 1 collection');
});

// Owner 2026-12-29.
test('a folder ticks and unticks every collection inside it, at every level; one inside is still ticked alone', async () => {
	const store = useCollectionsStore();
	store.collections = store.collections.map((c) =>
		c.collection === 'tags' ? { ...c, meta: { ...c.meta!, group: 'orders' } } : c,
	) as never;
	wrapper = mountPicker(['customers']);
	const box = (name: string) => boxes()[wrapper.findAll('li .font-mono').findIndex((key) => key.text() === name)]!;

	await box('shop').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'shop', 'invoices', 'orders', 'tags']);

	// Unticking one inside leaves the folder: it is the folder of the others.
	await box('invoices').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'shop', 'orders', 'tags']);
	// A collection that only has others nested in it is no folder.
	await box('orders').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'shop', 'tags']);

	await box('shop').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers']);
	await box('invoices').trigger('click');
	expect(wrapper.props('modelValue')).toEqual(['customers', 'invoices']);
});

// Owner 2026-12-29: unticking a folder left the notice, because of ticked collections the list had scrolled away.
test('the notice names the ticked collections behind it, three at most; "Deselect All" clears the ticks and the notice', async () => {
	useRelationsStore().relations = ['orders', 'invoices', 'invoices_tags', 'tags'].map(
		(collection) => ({ collection, field: 'customer', related_collection: 'customers', meta: null }) as never,
	);
	wrapper = mountPicker(['shop', 'invoices_tags', 'invoices', 'orders', 'tags']);
	expect(wrapper.get('[data-testid="sync-related"]').text()).toMatch(
		/also use: customers \(linked to \w+, \w+, \w+ and 1 more\)\./,
	);

	const clear = wrapper.findAll('button').find((button) => button.text() === 'Deselect All')!;
	await clear.trigger('click');
	expect(wrapper.props('modelValue')).toEqual([]);
	expect(wrapper.get('[data-testid="sync-picked"]').text()).toBe('0 of 7 chosen');
	expect(wrapper.find('[data-testid="sync-related"]').exists()).toBe(false);
	expect(clear.attributes('disabled')).toBeDefined();
});
