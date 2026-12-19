// Backoffice (spec 042, T088, contracts/web.md "Form", recipe Q-60 question 4): the steps of a POST or PATCH endpoint:
// the row range only for a write (or empty) statement, Add focuses the new Step Name and stops at 10, errors under
// their control.
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, test } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import BoInput from '../../../../../components/BoInput.vue';
import { i18n } from '../../../../../lang/index.ts';
import { newStep, type Step } from '../custom-api.ts';
import SqlEditor from './SqlEditor.vue';
import StepList from './StepList.vue';

enableAutoUnmount(afterEach);

const t = (key: string, args?: Record<string, unknown>) => i18n.global.t(key, args ?? {});

function mountList(steps: Step[], errors: Record<string, string> = {}) {
	const model = ref(steps);
	const wrapper = mount(
		defineComponent({
			setup: () => () =>
				h(StepList, {
					modelValue: model.value,
					errors,
					'onUpdate:modelValue': (value: Step[]) => (model.value = value),
				}),
		}),
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);
	return { wrapper, model };
}

const addButton = (wrapper: ReturnType<typeof mountList>['wrapper']) =>
	wrapper.findAll('button').find((b) => b.text().includes(t('custom_api_step_add')))!;

test('the affected-row range shows for an empty or write statement, not for a select', () => {
	const { wrapper } = mountList([
		{ ...newStep(), name: 'a', sql: '' },
		{ ...newStep(), name: 'b', sql: '/* x */ update t set a = 1' },
		{ ...newStep(), name: 'c', sql: 'select 1' },
	]);
	const groups = wrapper.findAll('[role="group"]');
	const hasRange = (i: number) =>
		wrapper
			.findAllComponents(BoInput)
			.some((c) => groups[i]!.element.contains(c.element) && c.props('label') === t('custom_api_step_min_rows'));

	expect([hasRange(0), hasRange(1), hasRange(2)]).toEqual([true, true, false]);
	expect(groups[2]!.attributes('aria-label')).toBe(t('custom_api_step_group', { n: 3, name: 'c' }));
});

test('Add appends a step and focuses its Step Name; disabled at 10 steps', async () => {
	const { wrapper, model } = mountList([{ ...newStep(), name: 'a' }]);

	await addButton(wrapper).trigger('click');
	await flushPromises();
	expect(model.value).toHaveLength(2);
	const names = wrapper.findAllComponents(BoInput).filter((c) => c.props('label') === t('custom_api_step_name'));
	expect(document.activeElement).toBe(names[1]!.find('input').element);

	model.value = Array.from({ length: 10 }, (_, i) => ({ ...newStep(), name: `s${i}` }));
	await flushPromises();
	expect(addButton(wrapper).attributes('disabled')).toBeDefined();
});

test('a SQL edit keeps the other steps; errors read under their control', async () => {
	const { wrapper, model } = mountList(
		[
			{ ...newStep(), name: 'a', sql: 'insert into t (a) values (1)' },
			{ ...newStep(), name: 'b', sql: 'select 1' },
		],
		{ 'steps.1.sql': 'Not allowed here', 'steps.0.name': 'Bad name' },
	);

	const editors = wrapper.findAllComponents(SqlEditor);
	expect(editors[1]!.props('error')).toBe('Not allowed here');
	expect(wrapper.findAllComponents(BoInput).find((c) => c.props('error') === 'Bad name')).toBeDefined();

	editors[0]!.vm.$emit('update:modelValue', 'update t set a = 2');
	await flushPromises();
	expect(model.value.map((s) => s.sql)).toEqual(['update t set a = 2', 'select 1']);
});
