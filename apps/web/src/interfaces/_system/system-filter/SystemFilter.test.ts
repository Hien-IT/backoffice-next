// DR has no test for system-filter (spec FR-041, SC-004). The samples below were recorded on 2026-10-15 on the
// DR 11.17.4 app (fixture set bo_*, admin): /admin/content/bo_content → search bar filter button → the steps
// written next to each sample, then the `filter` of the `PATCH /presets/<admin preset of bo_content>` body the app
// sent. The component must read each one and write it back unchanged, and the same steps here must give the same JSON.
import type { Field } from '@directus/types';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { i18n } from '../../../lang/index.ts';
import { useFieldsStore } from '../../../stores/fields.ts';
import { useRelationsStore } from '../../../stores/relations.ts';
import { loadSnapshot } from '../../../test-utils/fixtures.ts';
import { FLOW_FIELDS, FLOW_RELATIONS } from '../../../test-utils/flow-fields.ts';
import config from './index.ts';
import Nodes from './Nodes.vue';
import SystemFilter from './SystemFilter.vue';

// After hooks run in reverse order: unmount first, then clear the portals left in the body.
afterEach(() => {
	document.body.innerHTML = '';
});

enableAutoUnmount(afterEach);

const snapshot = loadSnapshot();

beforeEach(() => {
	setActivePinia(createPinia());
	const fieldsStore = useFieldsStore();
	fieldsStore.fields = [...snapshot.fields, ...snapshot.systemFields].map(fieldsStore.parseField);
	useRelationsStore().relations = snapshot.relations;
});

/** Filters recorded on the DR app (see the header), keyed by sample. */
const SAMPLES = {
	// Add Filter → Title; type "Content" (default operator of a string: Contains).
	title: { _and: [{ title: { _contains: 'Content' } }] },
	// Add Filter → Status (choices → Equals); value menu → Published.
	status: { _and: [{ status: { _eq: 'published' } }] },
	// Add Filter → Sort; operator Is between; type 1 and 5.
	sortBetween: { _and: [{ sort: { _between: ['1', '5'] } }] },
	// Add Filter → ID; operator Is one of; type "1,2,3".
	idIn: { _and: [{ id: { _in: ['1', '2', '3'] } }] },
	// Add Filter → Date Published; operator Greater than or equal to; type "$NOW(-7 days)".
	dateNow: { _and: [{ date_published: { _gte: '$NOW(-7 days)' } }] },
	// Add Filter → Author (Equals); type "$CURRENT_USER".
	authorMe: { _and: [{ author: { _eq: '$CURRENT_USER' } }] },
	// Add Filter → Date Published → Year (Date Published); type 2024.
	year: { _and: [{ 'year(date_published)': { _eq: '2024' } }] },
	// Add Filter → Author → First Name; type "Admin".
	authorName: { _and: [{ author: { first_name: { _contains: 'Admin' } } }] },
	// Add Filter → Body; operator Is null.
	bodyNull: { _and: [{ body: { _null: true } }] },
	// Add Filter → And / Or group, Status = Draft, Title contains "Content"; AND → OR; Status and Title dragged into
	// the group.
	orGroup: { _and: [{ _or: [{ status: { _eq: 'draft' } }, { title: { _contains: 'Content' } }] }] },
	// Status = Draft, And / Or group, Title contains "Content"; AND → OR; Title dragged into the group, then Status
	// dragged above the group.
	reordered: { _and: [{ status: { _eq: 'draft' } }, { _or: [{ title: { _contains: 'Content' } }] }] },
};

type Sample = keyof typeof SAMPLES;

function setup(value: Record<string, any> | string | null = null, props: Record<string, unknown> = {}) {
	const wrapper = mount(SystemFilter, {
		props: { value, collectionName: 'bo_content', ...props },
		global: {
			plugins: [i18n, createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] })],
		},
		attachTo: document.body,
	});

	// Controlled like search-input: the emitted filter comes back as `value`.
	const last = () => wrapper.emitted('input')?.at(-1)?.[0];

	async function sync() {
		await wrapper.setProps({ value: (last() as Record<string, any> | null | undefined) ?? null });
		await flushPromises();
	}

	return { wrapper, last, sync };
}

type Setup = ReturnType<typeof setup>;

const treeItem = (text: string) =>
	[...document.body.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(
		(el) => el.querySelector('.truncate')?.textContent?.trim() === text,
	)!;

async function key(el: Element, key: string) {
	el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
	await flushPromises();
}

async function openAddFilter(s: Setup) {
	await s.wrapper.get('.add-filter').trigger('click');
	await flushPromises();
}

async function addField(s: Setup, ...path: string[]) {
	await openAddFilter(s);

	for (const segment of path.slice(0, -1)) {
		treeItem(segment).querySelector('button')!.click();
		await flushPromises();
	}

	treeItem(path.at(-1)!).click();
	await s.sync();
}

/** Text of a menu item without its Material Symbols icon name. */
function visibleText(el: Element) {
	return [...el.childNodes]
		.filter((node) => node.nodeType === Node.TEXT_NODE)
		.map((node) => node.textContent)
		.join('')
		.trim();
}

async function chooseMenuItem(trigger: Element, text: string) {
	(trigger as HTMLElement).focus();
	await key(trigger, 'Enter');
	const item = [...document.body.querySelectorAll('[role="menuitem"]')].find((el) => visibleText(el) === text);
	expect(item, text).toBeDefined();
	await key(item!, 'Enter');
}

async function operator(s: Setup, index: number, text: string) {
	await chooseMenuItem(s.wrapper.findAll('.comparator')[index]!.element, text);
	await s.sync();
}

async function typeIn(s: Setup, index: number, text: string) {
	const input = s.wrapper.findAll('input[type="text"]')[index]!;
	await input.setValue(text);
	await s.sync();
}

const BUILD: Record<Exclude<Sample, 'orGroup' | 'reordered'>, (s: Setup) => Promise<void>> = {
	title: async (s) => {
		await addField(s, 'Title');
		await typeIn(s, 0, 'Content');
	},
	status: async (s) => {
		await addField(s, 'Status');
		const valueButton = s.wrapper.findAll('.rule-header button').find((b) => b.text() === 'Select...')!;
		await chooseMenuItem(valueButton.element, 'Published');
		await s.sync();
	},
	sortBetween: async (s) => {
		await addField(s, 'Sort');
		await operator(s, 0, 'Is between');
		await typeIn(s, 0, '1');
		await typeIn(s, 1, '5');
	},
	idIn: async (s) => {
		await addField(s, 'ID');
		await operator(s, 0, 'Is one of');
		await typeIn(s, 0, '1');
		await typeIn(s, 1, '2');
		await typeIn(s, 2, '3');
	},
	dateNow: async (s) => {
		await addField(s, 'Date Published');
		await operator(s, 0, 'Greater than or equal to');
		await typeIn(s, 0, '$NOW(-7 days)');
	},
	authorMe: async (s) => {
		await addField(s, 'Author');
		await typeIn(s, 0, '$CURRENT_USER');
	},
	year: async (s) => {
		await addField(s, 'Date Published', 'Year (Date Published)');
		await typeIn(s, 0, '2024');
	},
	authorName: async (s) => {
		await addField(s, 'Author', 'First Name');
		await typeIn(s, 0, 'Admin');
	},
	bodyNull: async (s) => {
		await addField(s, 'Body');
		await operator(s, 0, 'Is null');
	},
};

describe('system-filter', () => {
	test('is registered with the Directus config, loaded on first use', () => {
		expect(config).toMatchObject({
			id: 'system-filter',
			name: '$t:interfaces.filter.name',
			icon: 'search',
			types: ['json'],
			options: [],
			system: true,
		});
		expect((config.component as { __asyncLoader?: unknown }).__asyncLoader).toBeTypeOf('function');
	});

	test.each(Object.keys(SAMPLES) as Sample[])('reads and writes back the Directus filter "%s"', async (name) => {
		const { wrapper, last } = setup(SAMPLES[name]);

		// A drop (vuedraggable `change`) emits the current tree, as in DR.
		wrapper.findComponent(Nodes).vm.$emit('change');
		expect(last()).toEqual(SAMPLES[name]);

		// The same filter given as a JSON string (raw value of a json field) reads the same.
		const fromString = setup(JSON.stringify(SAMPLES[name]));
		fromString.wrapper.findComponent(Nodes).vm.$emit('change');
		expect(fromString.last()).toEqual(SAMPLES[name]);
	});

	test.each(Object.keys(BUILD) as (keyof typeof BUILD)[])(
		'the Directus steps of "%s" give the same JSON',
		async (name) => {
			const s = setup();
			await BUILD[name](s);
			expect(s.last()).toEqual(SAMPLES[name]);
		},
	);

	test('shows the rules: field names, functions, relational paths, operators, values', () => {
		const { wrapper } = setup({
			_and: [SAMPLES.year._and[0], SAMPLES.authorName._and[0], SAMPLES.bodyNull._and[0], SAMPLES.orGroup._and[0]],
		});

		const headers = wrapper.findAll('.rule-header').map((h) => h.text().replace(/\s+/g, ' '));
		expect(headers[0]).toContain('Year (Date Published)');
		expect(headers[0]).toContain('Equals');
		expect((wrapper.findAll('input[type="text"]')[0]!.element as HTMLInputElement).value).toBe('2024');
		expect(headers[1]).toContain('Author -> First Name');
		expect(headers[1]).toContain('Contains');
		expect(headers[2]).toContain('Is null');
		expect(headers[3]).toContain('OR');
		expect(headers[3]).toContain('— Any of the following');
		expect(headers[4]).toContain('Status');
	});

	test('AND / OR switch, removal at any depth, empty filter emits null', async () => {
		const s = setup(SAMPLES.orGroup);

		await s.wrapper.get('.logic-key').trigger('click');
		expect(s.last()).toEqual({ _and: [{ _and: SAMPLES.orGroup._and[0]!._or }] });
		await s.sync();

		// Remove Title inside the group, then the group.
		await s.wrapper.findAll('.delete')[2]!.trigger('click');
		expect(s.last()).toEqual({ _and: [{ _and: [{ status: { _eq: 'draft' } }] }] });
		await s.sync();
		await s.wrapper.findAll('.delete')[0]!.trigger('click');
		expect(s.last()).toBeNull();
	});

	test('a group is a card with the color of its logic; while a rule is dragged the card is a drop frame (D-170, D-171)', async () => {
		const s = setup(SAMPLES.orGroup);
		const lists = s.wrapper.findAllComponents({ name: 'draggable' });
		const card = s.wrapper.get('.node.logic');

		expect(card.classes()).toEqual(expect.arrayContaining(['rounded-xl', 'border-s-orange-400']));
		expect(card.classes()).toContain('in-[.bo-filter-dragging]:border-dashed');
		expect(s.wrapper.findAll('ul.group')[1]!.classes()).toContain('in-[.bo-filter-dragging]:min-h-8');
		expect(document.body.classList.contains('bo-filter-dragging')).toBe(false);
		lists[1]!.vm.$emit('start', {});
		expect(document.body.classList.contains('bo-filter-dragging')).toBe(true);
		lists[1]!.vm.$emit('end', {});
		expect(document.body.classList.contains('bo-filter-dragging')).toBe(false);

		lists[0]!.vm.$emit('start', {});
		s.wrapper.unmount();
		expect(document.body.classList.contains('bo-filter-dragging')).toBe(false);
	});

	test('And / Or group from the add menu; the field list holds readable fields only', async () => {
		const s = setup();
		await openAddFilter(s);
		const tree = [...document.body.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((el) =>
			el.querySelector('.truncate')?.textContent?.trim(),
		);
		expect(tree).toEqual(
			useFieldsStore()
				.getFieldsForCollectionSorted('bo_content')
				.filter((f) => !f.meta?.special?.includes('alias') && !f.meta?.special?.includes('no-data'))
				.map((f) => f.name),
		);

		(document.body.querySelector('.add-group') as HTMLElement).click();
		expect(s.last()).toEqual({ _and: [{ _and: [] }] });
	});

	test('changing the operator keeps or converts the value like Directus', async () => {
		const s = setup({ _and: [{ sort: { _eq: '3' } }] });

		await operator(s, 0, 'Is one of');
		expect(s.last()).toEqual({ _and: [{ sort: { _in: ['3'] } }] });
		await operator(s, 0, 'Is null');
		expect(s.last()).toEqual({ _and: [{ sort: { _null: true } }] });
		await operator(s, 0, 'Equals');
		expect(s.last()).toEqual({ _and: [{ sort: { _eq: null } }] });
	});

	test('changing the field of a rule (field button → FieldList)', async () => {
		const s = setup(SAMPLES.title);
		await s.wrapper.get('.rule-header .field-button').trigger('click');
		await flushPromises();
		treeItem('Body').click();
		// Title (string) → Body (text): another type, so the first operator of the new type and no value.
		expect(s.last()).toEqual({ _and: [{ body: { _contains: null } }] });
	});

	test('D-69: Move up / Move down give the same JSON as the Directus drag', async () => {
		const s = setup({ _and: [{ _or: [{ title: { _contains: 'Content' } }] }, { status: { _eq: 'draft' } }] });

		const menuOf = (index: number) =>
			s.wrapper.findComponent(Nodes).element.querySelectorAll(':scope > ul > li > div > .rule-header .row-menu')[
				index
			]!;
		await chooseMenuItem(menuOf(1), 'Move up');
		expect(s.last()).toEqual(SAMPLES.reordered);
		await s.sync();
		expect(s.wrapper.findComponent(Nodes).element.querySelector(':scope > [aria-live="polite"]')!.textContent).toBe(
			'Status moved to position 1 of 2',
		);

		await chooseMenuItem(menuOf(0), 'Move down');
		expect(s.last()).toEqual({ _and: [{ _or: [{ title: { _contains: 'Content' } }] }, { status: { _eq: 'draft' } }] });
	});

	test('inline mode hides the empty list; collection notices', () => {
		expect(setup(null, { inline: true }).wrapper.text()).not.toContain('No configured rules');
		expect(setup(null).wrapper.text()).toContain('No configured rules');
		expect(setup(null, { collectionName: undefined }).wrapper.text()).toContain(
			'The collection field option is misconfigured',
		);
	});

	test('invalid values for the type are not emitted, dynamic variables are', async () => {
		const s = setup({ _and: [{ id: { _eq: null } }] });
		const input = s.wrapper.get('input[type="text"]');

		await input.setValue('abc');
		expect(s.wrapper.emitted('input')).toBeUndefined();

		await input.setValue('$CURRENT_ROLE');
		expect(s.last()).toEqual({ _and: [{ id: { _eq: '$CURRENT_ROLE' } }] });
	});
});

// Backoffice (spec 023, D-187): the JSON path entry of json fields (bo_std.tags is a json field).
describe('JSON path (spec 023)', () => {
	const form = () => document.body.querySelector<HTMLFormElement>('.json-path-form');
	const pathInput = () => form()!.querySelector<HTMLInputElement>('input[placeholder]')!;

	async function fillForm(path: string, typeIndex?: number) {
		const input = pathInput();
		input.value = path;
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await flushPromises();

		if (typeIndex !== undefined) {
			// The type Select: Reka moves focus between options in a setTimeout.
			const press = async (name: string, el: Element = document.activeElement!) => {
				await key(el, name);
				await new Promise((resolve) => setTimeout(resolve));
				await flushPromises();
			};
			const trigger = form()!.querySelector<HTMLElement>('[role="combobox"]')!;
			trigger.focus();
			await press('Enter', trigger);
			await press('Home');
			for (let i = 0; i < typeIndex; i++) await press('ArrowDown');
			await press('Enter');
		}

		form()!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
		await flushPromises();
	}

	async function openJsonPath(s: Setup, ...path: string[]) {
		await openAddFilter(s);

		for (const segment of path.slice(0, -1)) {
			treeItem(segment).querySelector('button')!.click();
			await flushPromises();
		}

		treeItem(path.at(-1)!).click();
		await flushPromises();
	}

	test('adding: path and type form, an invalid path is not emitted, operators of the type', async () => {
		const s = setup(null, { collectionName: 'bo_std', includeJsonPath: true });
		await openJsonPath(s, 'Tags', 'JSON path (Tags)');

		expect(form()).not.toBeNull();
		await fillForm('items[');
		expect(form()!.textContent).toContain('Invalid JSON path');
		expect(s.last()).toBeUndefined();

		await fillForm('Amount', 1);
		await s.sync();
		expect(s.last()).toEqual({ _and: [{ 'json(tags, Amount, number)': { _eq: null } }] });
		expect(s.wrapper.get('.json-path-button').text()).toBe('Tags › Amount (Number)');

		s.wrapper.get('.comparator').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await flushPromises();
		const items = [...document.body.querySelectorAll('[role="menuitem"]')].map(visibleText);
		expect(items).toContain('Greater than');
		expect(items).not.toContain('Contains');
	});

	test('editing the path and the type from the rule chip', async () => {
		const s = setup(
			{ _and: [{ 'json(tags, Amount, number)': { _gt: '5' } }] },
			{ collectionName: 'bo_std', includeJsonPath: true },
		);

		await s.wrapper.get('.json-path-button').trigger('click');
		await flushPromises();
		expect(pathInput().value).toBe('Amount');

		await fillForm('Total');
		await s.sync();
		expect(s.last()).toEqual({ _and: [{ 'json(tags, Total, number)': { _gt: '5' } }] });

		await s.wrapper.get('.json-path-button').trigger('click');
		await flushPromises();
		await fillForm('Total', 0);
		await s.sync();
		expect(s.last()).toEqual({ _and: [{ 'json(tags, Total, text)': { _contains: null } }] });
	});

	test('a dotted path and a group: the key keeps its dots, the prop reaches nested rules', async () => {
		const value = { _and: [{ _or: [{ 'json(tags, a.b[0], boolean)': { _eq: true } }] }] };
		const s = setup(value, { collectionName: 'bo_std', includeJsonPath: true });

		expect(s.wrapper.get('.json-path-button').text()).toBe('Tags › a.b[0] (Boolean)');
		expect(s.wrapper.findAll('.comparator').map((c) => c.text())).toEqual(['Equals']);
	});

	test('through m2o: Author → Tags → JSON path gives author.json(tags, ...)', async () => {
		const s = setup(null, { collectionName: 'bo_content', includeJsonPath: true });
		await openJsonPath(s, 'Author', 'Tags', 'JSON path (Tags)');
		await fillForm('[*]');
		await s.sync();

		expect(s.last()).toEqual({ _and: [{ author: { 'json(tags, [*], text)': { _contains: null } } }] });
		expect(s.wrapper.get('.json-path-button').text()).toBe('Author -> Tags › [*] (Text)');
	});

	test('without includeJsonPath: no JSON path entry (Count stays), a saved json rule is shown read-only', async () => {
		const s = setup({ _and: [{ 'json(tags, Amount, number)': { _eq: 1 } }] }, { collectionName: 'bo_std' });

		expect(s.wrapper.find('.json-path-button').exists()).toBe(false);
		expect(s.wrapper.get('.rule-header').text()).toContain('Tags › Amount (Number)');

		await openAddFilter(s);
		treeItem('Tags').querySelector('button')!.click();
		await flushPromises();
		expect(treeItem('Count (Tags)')).toBeDefined();
		expect(treeItem('JSON path (Tags)')).toBeUndefined();
	});
});

// Spec 044 (contracts/web.md): _ieq, _nieq and _nicontains in the operator menu of text fields.
describe('case-insensitive operators (spec 044)', () => {
	const LABELS = ["Doesn't contain (insensitive)", 'Equals (insensitive)', "Doesn't equal (insensitive)"];

	async function menu(s: Setup, index = 0) {
		const trigger = s.wrapper.findAll('.comparator')[index]!.element as HTMLElement;
		trigger.focus();
		await key(trigger, 'Enter');
		const items = [...document.body.querySelectorAll('[role="menuitem"]')];
		const result = { texts: items.map(visibleText), checked: items.filter((el) => el.textContent?.includes('check')) };
		await key(document.activeElement!, 'Escape');
		return result;
	}

	test('a text field offers them next to their relatives, a number field does not', async () => {
		const s = setup({ _and: [{ title: { _contains: 'a' } }, { sort: { _eq: 1 } }] });

		const { texts } = await menu(s);
		expect(texts.slice(2, 4)).toEqual(['Contains (insensitive)', LABELS[0]]);
		const equals = texts.indexOf('Equals');
		expect(texts.slice(equals, equals + 4)).toEqual(['Equals', "Doesn't equal", LABELS[1], LABELS[2]]);

		expect((await menu(s, 1)).texts.filter((text) => text.includes('insensitive'))).toEqual([]);
	});

	test('a json path of type text offers them', async () => {
		const s = setup({ _and: [{ 'json(tags, a, text)': { _eq: 'x' } }] }, { collectionName: 'bo_std' });
		expect((await menu(s)).texts).toEqual(expect.arrayContaining(LABELS));
	});

	test('changing to one of them keeps one value, the first of a list, and starts empty after "is null"', async () => {
		const s = setup({ _and: [{ title: { _eq: 'Abc' } }] });
		await operator(s, 0, LABELS[1]!);
		expect(s.last()).toEqual({ _and: [{ title: { _ieq: 'Abc' } }] });
		await operator(s, 0, LABELS[0]!);
		expect(s.last()).toEqual({ _and: [{ title: { _nicontains: 'Abc' } }] });

		const list = setup({ _and: [{ title: { _in: ['x', 'y'] } }] });
		await operator(list, 0, LABELS[2]!);
		expect(list.last()).toEqual({ _and: [{ title: { _nieq: 'x' } }] });

		const isNull = setup({ _and: [{ title: { _null: true } }] });
		await operator(isNull, 0, LABELS[1]!);
		expect(isNull.last()).toEqual({ _and: [{ title: { _ieq: null } }] });
	});

	test('a saved rule shows its label and value and is not changed by opening', async () => {
		const s = setup({ _and: [{ title: { _nieq: 'Abc' } }, { _or: [{ status: { _ieq: 'DRAFT' } }] }] });

		expect(s.wrapper.findAll('.comparator').map((el) => el.text())).toEqual([LABELS[2], LABELS[1]]);
		expect(s.wrapper.findAll<HTMLInputElement>('input[type="text"]').map((el) => el.element.value)).toEqual([
			'Abc',
			'DRAFT',
		]);
		expect(s.wrapper.emitted('input')).toBeUndefined();
		expect((await menu(s)).checked.map(visibleText)).toEqual([LABELS[2]]);
	});

	// D-250.2: the row filter of read, create, update and delete permissions, which the API refuses with them.
	test('excludeInsensitive: not offered, also in a nested group; a saved rule keeps its label, nothing is checked', async () => {
		const s = setup(
			{ _and: [{ title: { _ieq: 'a' } }, { _or: [{ title: { _eq: 'b' } }] }] },
			{ excludeInsensitive: true },
		);

		expect(s.wrapper.findAll('.comparator')[0]!.text()).toBe(LABELS[1]);

		for (const index of [0, 1]) {
			const { texts, checked } = await menu(s, index);
			expect(texts).toContain('Contains (insensitive)');
			for (const label of LABELS) expect(texts).not.toContain(label);
			expect(checked).toHaveLength(index);
		}

		expect(s.wrapper.emitted('input')).toBeUndefined();
	});
});

describe('fields and choices given by a page (spec 045, D-251)', () => {
	beforeEach(() => {
		const fieldsStore = useFieldsStore();
		fieldsStore.fields.push(...FLOW_FIELDS.map(fieldsStore.parseField));
		useRelationsStore().relations.push(...FLOW_RELATIONS);
	});

	const props = {
		collectionName: 'directus_flows',
		includeRelations: false,
		fieldFilter: (field: Field) => ['name', 'status', 'trigger'].includes(field.field),
		fieldChoices: {
			status: [
				{ text: 'Active', value: 'active' },
				{ text: 'Inactive', value: 'inactive' },
			],
		},
	};

	const offered = () =>
		[...document.body.querySelectorAll('[role="treeitem"] .truncate')].map((el) => el.textContent!.trim());

	test('only the fields of fieldFilter are offered: to add a rule, to change its field, in a nested group', async () => {
		const s = setup({ _and: [{ name: { _contains: 'a' } }, { _or: [{ name: { _contains: 'b' } }] }] }, props);

		await openAddFilter(s);
		expect(offered()).toEqual(['Name', 'Status', 'Trigger']);
		await key(document.activeElement!, 'Escape');

		for (const button of s.wrapper.findAll('.field-button')) {
			await button.trigger('click');
			await flushPromises();
			expect(offered()).toEqual(['Name', 'Status', 'Trigger']);
			await key(document.activeElement!, 'Escape');
		}
	});

	test('fieldChoices: the rule starts with "Equals" and a list of values, also "Is one of" and in a group', async () => {
		const s = setup(null, props);
		await addField(s, 'Status');
		expect(s.last()).toEqual({ _and: [{ status: { _eq: null } }] });

		const value = () => s.wrapper.findAll('.rule-header button').filter((el) => el.text() === 'Select...');
		await chooseMenuItem(value()[0]!.element, 'Inactive');
		await s.sync();
		expect(s.last()).toEqual({ _and: [{ status: { _eq: 'inactive' } }] });
		expect(s.wrapper.get('.rule-header').text()).toContain('Inactive');

		await operator(s, 0, 'Is one of');
		await chooseMenuItem(value()[0]!.element, 'Active');
		await s.sync();
		expect(s.last()).toEqual({ _and: [{ status: { _in: ['inactive', 'active'] } }] });

		const nested = setup({ _and: [{ _or: [{ status: { _eq: 'active' } }] }] }, props);
		expect(nested.wrapper.get('.field .rule-header').text()).toContain('Active');
	});

	test('a field without choices keeps its text input', async () => {
		const s = setup(null, props);
		await addField(s, 'Trigger');
		expect(s.last()).toEqual({ _and: [{ trigger: { _contains: null } }] });
		expect(s.wrapper.findAll('input[type="text"]')).toHaveLength(1);
	});

	test('without the two props: every field, the text input for the status, relations as before (FR-023)', async () => {
		const s = setup({ _and: [{ status: { _eq: 'active' } }] }, { collectionName: 'directus_flows' });
		expect(s.wrapper.findAll<HTMLInputElement>('input[type="text"]').map((el) => el.element.value)).toEqual(['active']);

		await openAddFilter(s);
		expect(offered().length).toBeGreaterThan(10);
		expect(offered()).toEqual(expect.arrayContaining(['Options', 'Operations', 'User Created']));
	});
});
