// T062 (SC-007): the grid with 1 000 rows × 10 columns renders in under 2 s, and moving with the arrows redraws no row.
// Runs with PERF=1 only; the budget scales with machineFactor() (test-utils/perf.ts), as the tabular one.
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, test, vi } from 'vitest';
import { createApp, h, ref } from 'vue';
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
import { machineFactor } from '../../test-utils/perf.ts';
import { createLayoutWrapper } from '../use-layout.ts';
import { row, spreadsheetSnapshot } from './fixtures.ts';
import spreadsheet from './index.ts';

const BUDGET_MS = 2000;
const COLUMNS = ['title', 'status', 'body', 'amount', 'active', 'code', 'date_published', 'sort', 'tags', 'cover'];

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

beforeEach(async () => {
	vi.unstubAllGlobals();
	await replaceQueue();
	setActivePinia(createPinia());
	mockFixtureApi(spreadsheetSnapshot(Array.from({ length: 1000 }, (_, index) => row(index + 1))));
	await useUserStore().hydrate();
	await Promise.all([
		useFieldsStore().hydrate(),
		useRelationsStore().hydrate(),
		useCollectionsStore().hydrate(),
		usePermissionsStore().hydrate(),
	]);
});

test('1 000 rows × 10 columns render in under 2 s; ten arrow keys redraw no row', async () => {
	const Wrapper = createLayoutWrapper(spreadsheet);
	const shown = ref(false);
	let state: Record<string, any> = {};

	// The data loads first: the time is the one of the render.
	const app = createApp({
		render: () =>
			h(
				Wrapper,
				{
					collection: 'bo_content',
					showSelect: 'multiple',
					layoutQuery: { fields: COLUMNS, sort: ['id'], page: 1, limit: 1000 },
				} as any,
				{
					default: ({ layoutState }: { layoutState: Record<string, any> }) => {
						state = layoutState;
						return h('div', { style: 'height: 800px' }, [
							shown.value ? h(spreadsheet.component as any, layoutState) : null,
						]);
					},
				},
			),
	});

	app.use(i18n).use(createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: {} }] }));
	app.mount(document.body.appendChild(document.createElement('div')));
	await vi.waitFor(() => expect(state['rows']).toHaveLength(1001), { timeout: 10_000 });

	// Warm-up: loads the lazy components of the layout and its displays.
	shown.value = true;
	await vi.waitFor(() => expect(document.querySelectorAll('tbody tr')).toHaveLength(1001), { timeout: 20_000 });
	await new Promise((resolve) => setTimeout(resolve, 500));
	shown.value = false;
	await frame();

	const start = performance.now();
	shown.value = true;
	await frame();
	await frame();
	const elapsed = performance.now() - start;
	const factor = machineFactor();
	// eslint-disable-next-line no-console
	console.log(`SC-007 spreadsheet 1000x10: ${elapsed.toFixed(1)} ms (machine factor ${factor.toFixed(2)})`);
	expect(document.querySelectorAll('tbody tr')).toHaveLength(1001);
	expect(elapsed).toBeLessThan(BUDGET_MS * factor);

	let redrawn = 0;
	const observer = new MutationObserver((records) => (redrawn += records.length));
	observer.observe(document.querySelector('tbody')!, { subtree: true, childList: true, characterData: true });
	document.querySelector<HTMLElement>('td[data-grid-col]')!.focus();

	for (let step = 0; step < 10; step++) {
		const key = step % 2 ? 'ArrowRight' : 'ArrowDown';
		document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
		await frame();
	}

	expect((document.activeElement as HTMLElement).closest('tr')!.sectionRowIndex).toBe(5);
	observer.disconnect();
	expect(redrawn).toBe(0);
	app.unmount();
}, 60_000);
