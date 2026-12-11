// UI invariants (owner 2026-12-11): every interface of the fixture forms bo_std, bo_groups and bo_rel, light and
// `html.dark`, on a 1280x900 window. The form itself (AA text contrast, icon fonts), then each control that opens
// something (menus, selects, pickers, relational popups, WYSIWYG dialogs and menus, full screen) one at a time: no
// layer cut off or outside the window, no icon name drawn as text, no window-covering layer you can see through, AA text
// contrast inside the open layers, Escape closes them, and no height jump between the tabs of a dialog. KNOWN lists
// accepted problems with their reason.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { replaceQueue } from '../../api/sdk.ts';
import { i18n } from '../../lang/index.ts';
import { useCollectionsStore } from '../../stores/collections.ts';
import { useFieldsStore } from '../../stores/fields.ts';
import { usePermissionsStore } from '../../stores/permissions.ts';
import { useRelationsStore } from '../../stores/relations.ts';
import { useUserStore } from '../../stores/user.ts';
import '../../styles/index.css';
import { mockFixtureApi } from '../../test-utils/fetch.ts';
import { loadSnapshot } from '../../test-utils/fixtures.ts';
import {
	animationsDone,
	clippedLayers,
	describe as describeElement,
	iconFontProblems,
	layerContrast,
	openLayers,
	seeThroughLayers,
	tabHeightJumps,
} from '../../test-utils/ui-invariants.ts';
import BoForm from './BoForm.vue';

enableAutoUnmount(afterEach);
vi.setConfig({ testTimeout: 300_000 });

/** Accepted problems: a substring of the problem line and the reason. */
const KNOWN: { match: string; reason: string }[] = [];

/** Buttons that open a layer without `aria-haspopup` (relational popups, editor dialogs, full screen). */
const NAMED = new Set([
	'Create New',
	'Add Existing',
	'Create Item',
	'Edit Item',
	'Upload File',
	'Select Item',
	'Edit Image',
	'Zoom',
	'Add/Edit Link',
	'Add/Edit Image',
	'Add/Edit Media',
	'Edit Source Code',
	'Full Screen',
	'Add row',
]);

/** Interfaces whose first plain button (the value or the first row) opens a popup. */
const FIRST_BUTTON = new Set([
	'select-dropdown-m2o',
	'collection-item-dropdown',
	'list',
	'list-o2m',
	'list-m2m',
	'list-m2a',
	'files',
]);

/** Controls of each form that must open a layer in the sweep (counted on 2026-12-11, a few below the count). */
const MIN_OPENED: Record<string, number> = { bo_std: 50, bo_groups: 8, bo_rel: 46 };

const SKIP = /^(Remove|Clear|Deselect|Select All|Find my location|Zoom (in|out)|Fit view|Show Selected|Bold|Italic)/;

const snapshot = loadSnapshot();
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] });

beforeEach(async () => {
	await replaceQueue();
	setActivePinia(createPinia());
	mockFixtureApi(snapshot);
	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
	await page.viewport(1280, 900);
});

afterEach(() => document.documentElement.classList.remove('dark'));

/** Waits for async interfaces, requests and the enter transitions (200 ms) of the layers. */
async function settle(ms = 350) {
	await flushPromises();
	await new Promise((resolve) => setTimeout(resolve, ms));
	await flushPromises();
	await animationsDone();
}

const nameOf = (el: Element) => (el.getAttribute('aria-label') || el.textContent || '').trim();

/** The field menu (`<label>: Options`) is one component: tried on the first field of each interface only. */
const fieldMenuTried = new Set<string>();

function openers(field: HTMLElement, iface: string | null | undefined): HTMLElement[] {
	const own = [...field.querySelectorAll<HTMLElement>('button, [role="combobox"], .tox-tbtn')].filter((el) => {
		if (el.closest('[data-field]') !== field || (el as HTMLButtonElement).disabled || SKIP.test(nameOf(el)))
			return false;
		if (!nameOf(el).endsWith(': Options')) return true;
		if (fieldMenuTried.has(String(iface))) return false;
		fieldMenuTried.add(String(iface));
		return true;
	});
	const picked = own.filter(
		(el) => el.hasAttribute('aria-haspopup') || el.getAttribute('role') === 'combobox' || NAMED.has(nameOf(el)),
	);
	const first = FIRST_BUTTON.has(iface ?? '') ? own.find((el) => !picked.includes(el)) : undefined;

	return [...new Set([...picked, ...(first ? [first] : [])])];
}

/** Closes what the opener opened: Escape until no layer is left, and full screen off; reports a layer that stays. */
async function closeAll(where: string, problems: string[]) {
	const fullScreen = document.querySelector<HTMLElement>('.tox-fullscreen .tox-tbtn[aria-label="Full Screen"]');
	if (fullScreen) {
		await userEvent.click(fullScreen);
		await settle(100);
	}

	for (let i = 0; i < 4 && openLayers().length; i++) {
		await userEvent.keyboard('{Escape}');
		await settle(250);
	}

	const left = openLayers();
	if (!left.length) return;
	problems.push(`${where}: ${left.map(describeElement).join(', ')} stays open after Escape`);

	for (let i = 0; i < 4 && openLayers().length; i++) {
		const cancel = openLayers()
			.at(-1)!
			.querySelector<HTMLElement>('button[aria-label="Cancel"], button[aria-label="Close"]');
		if (!cancel) break;
		await userEvent.click(cancel);
		await settle(250);
	}
}

async function check(where: string, wholePage = false): Promise<string[]> {
	await document.fonts.ready;
	const problems = [
		...clippedLayers(),
		...(wholePage ? iconFontProblems() : openLayers().flatMap((layer) => iconFontProblems(layer))),
		...seeThroughLayers(),
		...(await layerContrast(wholePage ? [document.body] : openLayers())),
		...(await tabHeightJumps(
			(el) => userEvent.click(el),
			() => settle(250),
		)),
	];

	return problems
		.filter((problem) => !KNOWN.some((known) => `${where} ${problem}`.includes(known.match)))
		.map((problem) => `${where}: ${problem}`);
}

describe.each(['light', 'dark'] as const)('%s', (scheme) => {
	test.each(['bo_std', 'bo_groups', 'bo_rel'])('every control of %s keeps the UI invariants', async (collection) => {
		document.documentElement.classList.toggle('dark', scheme === 'dark');
		const item = snapshot.items[collection]![0]!;

		// v-model like the item pages: a value an interface emits (a new repeater row) comes back to it.
		const wrapper = mount(BoForm, {
			props: {
				collection,
				primaryKey: item['id'] as number,
				initialValues: item,
				modelValue: {},
				'onUpdate:modelValue': (edits: Record<string, unknown>) => wrapper.setProps({ modelValue: edits }),
			},
			global: { plugins: [i18n, router] },
			attachTo: document.body,
		});

		await settle(800);
		fieldMenuTried.clear();
		const problems = await check(`${collection} form`, true);
		const opened: string[] = [];

		for (const field of document.querySelectorAll<HTMLElement>('[data-field]')) {
			const name = field.dataset['field']!;
			const iface = useFieldsStore().getField(collection, name)?.meta?.interface;

			for (const opener of openers(field, iface)) {
				if (!opener.isConnected) continue;
				const label = `${collection}.${name} (${iface}) "${nameOf(opener).slice(0, 30)}"`;
				opener.scrollIntoView({ block: 'center' });
				await settle(50);

				try {
					// 10 s: on a busy CI runner the first click waited over 2 s for Playwright to find the button.
					await userEvent.click(opener, { timeout: 10_000 });
				} catch (error) {
					const box = opener.getBoundingClientRect();
					const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
					const cover = top && !opener.contains(top) ? `covered by ${describeElement(top)}` : 'not covered';
					const reason = String(error).split('\n').slice(0, 2).join(' ');
					problems.push(`${label}: could not be clicked (${cover}): ${reason}`);
					continue;
				}

				await settle();
				if (openLayers().length || document.querySelector('.tox-fullscreen')) opened.push(label);
				problems.push(...(await check(label)));
				await closeAll(label, problems);
			}

			// shortcut: the Editor.js toolbar (toolbox, block tunes) did not open from synthetic or Playwright pointer
			// events here, so its menus are not swept; InputBlockEditor.browser.test.ts checks the frame does not clip them.
		}

		expect(problems).toEqual([]);
		// The sweep must reach the layers: a change of labels or roles that hides the openers fails here.
		expect(opened.length).toBeGreaterThanOrEqual(MIN_OPENED[collection]!);
	});
});
