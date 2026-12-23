// Spec 043 (T047, FR-028, FR-034): 500 bars with 100 milestones draw in under 2 s (research M3). Runs with PERF=1 only
// (vitest.config.ts); the budget holds on the reference machine and scales with machineFactor() elsewhere.
import { mount } from '@vue/test-utils';
import { expect, test, vi } from 'vitest';
import { h } from 'vue';
import { i18n } from '../../lang/index.ts';
import '../../styles/index.css';
import { loadApexCharts } from '../../panels/shared/apex-charts.ts';
import { machineFactor } from '../../test-utils/perf.ts';
import { getPeriod, getTicks } from './period.ts';
import Timeline from './Timeline.vue';
import type { TimelineRow } from './types.ts';

const BUDGET_MS = 2000;

test('500 rows draw within the budget', async () => {
	await loadApexCharts();
	const budget = BUDGET_MS * machineFactor();
	const period = getPeriod('month', '2026-01-01');

	const rows: TimelineRow[] = Array.from({ length: 500 }, (_, index) => {
		const start = new Date(2026, 0, 1 + (index % 300));
		const end = index % 5 === 4 ? null : new Date(2026, 0, 3 + (index % 300) + (index % 30));
		return { id: index, item: { id: index }, title: `Item ${index}`, start, end };
	});

	const begin = performance.now();

	const wrapper = mount(
		{
			render: () =>
				h('div', { style: 'width: 1000px; height: 600px' }, [
					h(Timeline, {
						collection: 'plans',
						dateFields: [{ field: 'start' }] as any,
						startDateField: 'start',
						scale: 'month',
						view: 'chart',
						period,
						ticks: getTicks('month', period),
						rows,
						loading: false,
						limit: 500,
						itemCount: 500,
						totalCount: 500,
						onClick: () => undefined,
						shift: () => undefined,
						showToday: () => undefined,
						resetPresetAndRefresh: async () => undefined,
					}),
				]),
		},
		{ global: { plugins: [i18n] }, attachTo: document.body },
	);

	await vi.waitFor(() => expect(document.querySelectorAll('.apexcharts-rangebar-area')).toHaveLength(500), {
		timeout: budget,
		interval: 10,
	});

	const elapsed = performance.now() - begin;
	wrapper.unmount();
	expect(elapsed).toBeLessThan(budget);
});
