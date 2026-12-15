// Spec 041 (T030, T042, T053; FR-001..FR-008, FR-013, FR-015): Type and Length of an existing field, the lock reason.
// DR has no test for field-detail-advanced-schema.vue.
import type { Field, LocalType } from '@directus/types';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import BoSelect from '../../../../../../components/BoSelect.vue';
import { i18n } from '../../../../../../lang/index.ts';
import { useFieldDetailStore } from '../store/index.ts';
import AdvancedSchema from './AdvancedSchema.vue';

const env = vi.hoisted(() => ({ vendor: { value: 'postgres' as string | null } }));
vi.mock('../../../../../../composables/use-environment-sync.ts', () => ({
	useEnvironmentSync: () => ({ vendor: env.vendor }),
}));

enableAutoUnmount(afterEach);
beforeEach(() => {
	setActivePinia(createPinia());
	env.vendor.value = 'postgres';
});

const t = (key: string) => i18n.global.t(key);

const field = (type: string, schema: Record<string, unknown> | null = {}) =>
	({ collection: 'articles', field: 'f', type, schema, meta: { special: null } }) as Partial<Field>;

async function mountSchema(
	original: Partial<Field>,
	{ editing = 'f', localType = 'standard', collection = 'articles' } = {} as {
		editing?: string;
		localType?: LocalType;
		collection?: string;
	},
) {
	const store = useFieldDetailStore();
	store.$patch({
		collection,
		editing,
		localType,
		field: structuredClone(original) as never,
		originalField: structuredClone(original) as never,
	});
	const wrapper = mount(AdvancedSchema, { global: { plugins: [i18n] }, attachTo: document.body });
	await flushPromises();
	const typeSelect = wrapper.findAllComponents(BoSelect)[0]!;
	const length = () => wrapper.get(`input[aria-label="${t('length')}"]`);
	return { wrapper, store, typeSelect, length };
}

const values = (select: Awaited<ReturnType<typeof mountSchema>>['typeSelect']) =>
	(select.props('items') as { value: string }[]).map((item) => item.value);

test('Key and Type carry the `*` required mark of the other forms, not the DR star icon (D-235)', async () => {
	const { wrapper } = await mountSchema(field('string'));
	const marks = wrapper.findAll('span[aria-hidden="true"]').filter((mark) => mark.text() === '*');
	expect(marks.map((mark) => mark.element.parentElement!.textContent)).toEqual([
		expect.stringContaining(t('key')),
		expect.stringContaining(t('type')),
	]);
	expect(marks.every((mark) => mark.element.nextElementSibling?.textContent === t('required'))).toBe(true);
	expect(wrapper.find('[data-icon="star"]').exists()).toBe(false);
});

describe('an existing field that can change type (FR-008)', () => {
	test('Type opens with the original type first, then the targets of the vendor; Key stays locked (FR-007)', async () => {
		const { wrapper, typeSelect } = await mountSchema(field('integer'));

		expect(typeSelect.props('disabled')).toBe(false);
		expect(values(typeSelect)).toEqual(['integer', 'bigInteger', 'float', 'decimal', 'string', 'text'].sort(byForm));
		expect(values(typeSelect)[0]).toBe('integer');
		expect(wrapper.find(`input[aria-label="${t('key')}"]`).attributes('disabled')).toBeDefined();
		expect(wrapper.text()).not.toContain(t('type_change_locked_no_target'));
	});

	test('SQLite lists group 1 targets only', async () => {
		env.vendor.value = 'sqlite';
		const { typeSelect } = await mountSchema(field('integer'));
		expect(values(typeSelect)).toEqual(['integer', 'string', 'text', 'bigInteger']);
	});

	test('Length of a string field opens; of another type it stays off until string is chosen (FR-013)', async () => {
		const text = await mountSchema(field('string', { max_length: 255 }));
		expect(text.length().attributes('disabled')).toBeUndefined();
		text.wrapper.unmount();

		setActivePinia(createPinia());
		const number = await mountSchema(field('integer'));
		expect(number.length().attributes('disabled')).toBeDefined();
		number.store.update({ field: { type: 'string' } });
		await flushPromises();
		expect(number.length().attributes('disabled')).toBeUndefined();
	});

	test('precision and scale of an existing decimal stay as today (FR-015)', async () => {
		const { wrapper } = await mountSchema(field('decimal', { numeric_precision: 10, numeric_scale: 5 }));
		const inputs = wrapper.findAll(`input[aria-label="${t('precision_scale')}"]`);
		expect(inputs).toHaveLength(2);
		for (const input of inputs) expect(input.attributes('disabled')).toBeUndefined();
	});
});

describe('a new field keeps the type list of today (FR-006)', () => {
	test('every type, nothing locked, no reason, even without a vendor', async () => {
		env.vendor.value = null;
		const { wrapper, typeSelect } = await mountSchema(field('string'), { editing: '+' });
		expect(typeSelect.props('disabled')).toBe(false);
		// The 15 types and 7 geometry types of the create form.
		expect(values(typeSelect)).toHaveLength(22);
		expect(wrapper.find('small[id]').exists()).toBe(false);
	});
});

describe('the lock reason (T053, FR-001..FR-005, recipe Q-59 question 1)', () => {
	test.each([
		['api', field('string'), { vendor: null }],
		['vendor', field('string'), { vendor: 'mssql' }],
		['system', field('string'), { collection: 'directus_users' }],
		['relation', field('integer'), { localType: 'm2o' as LocalType }],
		['primary_key', field('integer', { is_primary_key: true, has_auto_increment: true }), {}],
		['auto_increment', field('integer', { has_auto_increment: true }), {}],
		['generated', field('integer', { is_generated: true }), {}],
		['no_target', field('csv'), {}],
	] as const)('%s: Type locked, one line under it, linked by aria-describedby', async (lock, original, options) => {
		if ('vendor' in options) env.vendor.value = options.vendor;
		const { wrapper, typeSelect } = await mountSchema(original, options as never);

		expect(typeSelect.props('disabled')).toBe(true);
		const reason = wrapper.get('small[id]');
		expect(reason.text()).toBe(t(`type_change_locked_${lock}`));
		expect(typeSelect.props('describedBy')).toBe(reason.attributes('id'));
		expect(wrapper.get('button[role="combobox"]').attributes('aria-describedby')).toBe(reason.attributes('id'));
	});

	test('alias: the read-only Alias input carries the reason', async () => {
		const { wrapper } = await mountSchema(field('alias', null));
		const reason = wrapper.get('small[id]');
		expect(reason.text()).toBe(t('type_change_locked_alias'));
		expect(wrapper.get(`input[aria-label="${t('type')}"]`).attributes('aria-describedby')).toBe(
			reason.attributes('id'),
		);
	});

	test('Length shares a lock other than no_target, with the same reason (T042)', async () => {
		env.vendor.value = null;
		const api = await mountSchema(field('string', { max_length: 255 }));
		const input = api.length();
		expect(input.attributes('disabled')).toBeDefined();
		expect(input.attributes('aria-describedby')).toBe(api.wrapper.get('small[id]').attributes('id'));
	});

	test('no_target leaves Length open: a string field Length change is not a type change (FR-013)', async () => {
		const { typeSelect, length, wrapper } = await mountSchema(field('string', { max_length: 20 }), {
			collection: 'articles',
		});
		expect(typeSelect.props('disabled')).toBe(false);
		expect(length().attributes('disabled')).toBeUndefined();
		wrapper.unmount();

		// A field without a target: Type locked by no_target, Length of a non-string type off because of the type only.
		setActivePinia(createPinia());
		env.vendor.value = 'sqlite';
		const time = await mountSchema(field('time'));
		expect(time.typeSelect.props('disabled')).toBe(true);
		expect(time.length().attributes('aria-describedby')).toBeUndefined();
	});
});

const FORM = [
	'string',
	'text',
	'boolean',
	'integer',
	'bigInteger',
	'float',
	'decimal',
	'timestamp',
	'dateTime',
	'date',
	'time',
	'json',
	'csv',
	'uuid',
	'hash',
];

/** The original first, then the order of the create form. */
function byForm(a: string, b: string): number {
	if (a === 'integer') return -1;
	if (b === 'integer') return 1;
	return FORM.indexOf(a) - FORM.indexOf(b);
}
