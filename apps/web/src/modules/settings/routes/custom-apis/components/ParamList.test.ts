// Backoffice (spec 042, T081, contracts/web.md "Form" and "A11y", recipe Q-60 question 3): the parameter blocks: the
// controls that fit the location and type, the Location choices of the method, errors under their control, and the
// focus after Add and Remove.
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, test } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import BoInput from '../../../../../components/BoInput.vue';
import BoSelect from '../../../../../components/BoSelect.vue';
import BoSwitch from '../../../../../components/BoSwitch.vue';
import { i18n } from '../../../../../lang/index.ts';
import { type Method, newParam, type Param } from '../custom-api.ts';
import ParamList from './ParamList.vue';

enableAutoUnmount(afterEach);

const t = (key: string, args?: Record<string, unknown>) => i18n.global.t(key, args ?? {});

function mountList(params: Param[], method: Method = 'GET', errors: Record<string, string> = {}) {
	const model = ref(params);
	const wrapper = mount(
		defineComponent({
			setup: () => () =>
				h(ParamList, {
					modelValue: model.value,
					method,
					errors,
					'onUpdate:modelValue': (value: Param[]) => (model.value = value),
				}),
		}),
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);
	return { wrapper, model };
}

const labels = (wrapper: ReturnType<typeof mountList>['wrapper']) => [
	...wrapper.findAllComponents(BoInput).map((c) => c.props('label')),
	...wrapper.findAllComponents(BoSwitch).map((c) => c.props('label')),
];

test('no parameter: the empty line; Add adds one and focuses its Name', async () => {
	const { wrapper, model } = mountList([]);
	expect(wrapper.text()).toContain(t('custom_api_params_none'));

	await wrapper
		.findAll('button')
		.find((b) => b.text().includes(t('custom_api_param_add')))!
		.trigger('click');
	await flushPromises();
	expect(model.value).toEqual([newParam()]);
	expect(document.activeElement?.id).toMatch(/-param-0-name$/);
	expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe(t('custom_api_param_group', { n: 1, name: '—' }));
});

test('controls follow the location and type; GET has no body location', () => {
	const { wrapper } = mountList(
		[
			{ ...newParam(), name: 'q', type: 'string' },
			{ ...newParam(), name: 'n', type: 'integer' },
			{ ...newParam(), name: 'id', in: 'path', type: 'uuid' },
		],
		'GET',
	);
	const [q, n, id] = wrapper.findAll('[role="group"]').map((group) => group.element);
	const blockLabels = (block: Element | undefined) => [
		...wrapper
			.findAllComponents(BoInput)
			.filter((c) => block!.contains(c.element))
			.map((c) => c.props('label')),
		...wrapper
			.findAllComponents(BoSwitch)
			.filter((c) => block!.contains(c.element))
			.map((c) => c.props('label')),
	];

	expect(blockLabels(q)).toEqual(
		expect.arrayContaining([
			t('custom_api_param_max_length'),
			t('custom_api_param_default'),
			t('custom_api_param_array'),
		]),
	);
	expect(blockLabels(q)).not.toContain(t('custom_api_param_min'));
	expect(blockLabels(n)).toEqual(expect.arrayContaining([t('custom_api_param_min'), t('custom_api_param_max')]));
	expect(blockLabels(n)).not.toContain(t('custom_api_param_max_length'));
	expect(blockLabels(id)).not.toContain(t('custom_api_param_array'));
	expect(blockLabels(id)).not.toContain(t('custom_api_param_required'));
	expect(blockLabels(id)).not.toContain(t('custom_api_param_default'));

	const location = wrapper.findAllComponents(BoSelect).find((c) => c.props('label') === t('custom_api_param_in'))!;
	expect(location.props('items')).toEqual([
		{ text: 'path', value: 'path' },
		{ text: 'query', value: 'query' },
	]);
	expect(labels(wrapper).length).toBeGreaterThan(0);
});

test('a type change clears what no longer fits; errors read under their control', async () => {
	const { wrapper, model } = mountList(
		[{ ...newParam(), name: 'q', in: 'body', type: 'string', max_length: 5 }],
		'POST',
		{
			'params.0.name': 'Name taken',
			'params.0.in': 'Wrong place',
		},
	);

	expect(
		wrapper
			.findAllComponents(BoInput)
			.find((c) => c.props('label') === t('custom_api_name'))!
			.props('error'),
	).toBe('Name taken');
	expect(wrapper.text()).toContain('Wrong place');

	const type = wrapper.findAllComponents(BoSelect).find((c) => c.props('label') === t('custom_api_param_type'))!;
	expect(type.props('items').map((i: { value: string }) => i.value)).toContain('json');
	type.vm.$emit('update:modelValue', 'integer');
	await flushPromises();
	expect(model.value[0]).toMatchObject({ type: 'integer', max_length: null });
});

test('Remove: the next block gets the focus, then Add when none is left', async () => {
	const { wrapper, model } = mountList([
		{ ...newParam(), name: 'a' },
		{ ...newParam(), name: 'b' },
	]);

	await wrapper.get(`button[aria-label="${t('custom_api_param_remove', { name: 'a' })}"]`).trigger('click');
	await flushPromises();
	expect(model.value.map((p) => p.name)).toEqual(['b']);
	expect(document.activeElement?.id).toMatch(/-param-0-name$/);

	await wrapper.get(`button[aria-label="${t('custom_api_param_remove', { name: 'b' })}"]`).trigger('click');
	await flushPromises();
	expect(model.value).toEqual([]);
	expect(document.activeElement?.textContent).toContain(t('custom_api_param_add'));
});
