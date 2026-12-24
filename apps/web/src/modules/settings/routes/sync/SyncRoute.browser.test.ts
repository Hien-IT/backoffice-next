// Backoffice (spec 032, T056, FR-035, SC-008): the parts of the Environment Sync page in chromium: no serious axe
// violation on the connect form, a group table with every state, the row detail and the confirm dialog; a row is ticked
// with the keyboard.
import { userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { i18n } from '../../../../lang/index.ts';
import '../../../../styles/index.css';
import SyncConfirmDialog from './components/SyncConfirmDialog.vue';
import SyncConnectForm from './components/SyncConnectForm.vue';
import SyncGroup from './components/SyncGroup.vue';
import { GROUP_KEYS, type GroupKey, type SyncRow } from './types.ts';

enableAutoUnmount(afterEach);
beforeEach(() => setActivePinia(createPinia()));

const ROWS: SyncRow[] = [
	{
		id: 'flows/flow:a',
		group: 'flows',
		kind: 'flow',
		key: 'a',
		label: 'Nightly',
		state: 'source_only',
		depends: [],
		cascade: [],
		selectable: true,
		impact: { active: true },
	},
	{
		id: 'flows/flow:b',
		group: 'flows',
		kind: 'flow',
		key: 'b',
		label: 'Renamed',
		state: 'changed',
		depends: [],
		cascade: [],
		selectable: true,
		changes: [{ path: 'name', source: 'Renamed', target: 'Old' }],
	},
	{
		id: 'flows/flow:c',
		group: 'flows',
		kind: 'flow',
		key: 'c',
		label: 'Local',
		state: 'target_only',
		depends: [],
		cascade: [],
		selectable: true,
		target: { id: 'c', name: 'Local', options: { scope: ['items.create'] } },
	},
	{
		id: 'flows/flow:d',
		group: 'flows',
		kind: 'flow',
		key: 'd',
		label: 'Blocked',
		state: 'target_only',
		depends: [],
		cascade: [],
		selectable: false,
		reason: 'sync_admin_protected',
	},
];

async function violations(root: Element) {
	const result = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test('connect form and a group: no serious axe violation; Space ticks a row; a row opens its details', async () => {
	const selected = ref(new Set<string>());

	const wrapper = mount(
		defineComponent({
			setup: () => () =>
				h('main', [
					h(SyncConnectForm, { url: '', token: '', mode: 'url', groups: [...GROUP_KEYS] as GroupKey[], busy: false }),
					// D-214.2: the same form with an export file as the source.
					h(SyncConnectForm, { url: '', token: '', mode: 'file', groups: [] as GroupKey[], busy: false }),
					h(SyncGroup, {
						group: 'flows',
						rows: ROWS,
						all: ROWS,
						selected: selected.value,
						state: 'none',
						isLocked: () => false,
						onToggle: (row: SyncRow, on: boolean) => {
							const next = new Set(selected.value);
							if (on) next.add(row.id);
							else next.delete(row.id);
							selected.value = next;
						},
					}),
				]),
		}),
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	await flushPromises();
	expect(await violations(wrapper.element)).toEqual([]);

	(wrapper.get('[aria-label="Select Nightly"]').element as HTMLElement).focus();
	await userEvent.keyboard(' ');
	await flushPromises();
	expect(selected.value.has('flows/flow:a')).toBe(true);
	expect(wrapper.get('[aria-label="Select Blocked"]').attributes('disabled')).toBeDefined();

	// What deleting the row takes away opens under the row (no dialog) and is tied to its button.
	const local = wrapper
		.findAll('[data-testid="sync-row"] button[aria-expanded]')
		.find((b) => b.text().includes('Local'))!;
	(local.element as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await flushPromises();
	expect(local.attributes('aria-expanded')).toBe('true');
	const details = document.getElementById(local.attributes('aria-controls')!)!;
	expect(details.textContent).toContain('Only here. Ticking it deletes it here.');
	expect(await violations(wrapper.element)).toEqual([]);
});

test('confirm dialog: no serious axe violation', async () => {
	mount(SyncConfirmDialog, {
		props: { open: true, rows: ROWS.slice(0, 3) },
		global: { plugins: [i18n] },
		attachTo: document.body,
	});
	await flushPromises();
	const confirm = document.body.querySelector('[role="dialog"]')!;
	expect(confirm.textContent).toContain('Deletes cannot be undone.');
	expect(await violations(confirm)).toEqual([]);
});
