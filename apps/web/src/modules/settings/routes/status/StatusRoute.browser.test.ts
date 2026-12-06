// Backoffice (spec 040, T027, T055, contracts/web.md, recipe Q-58): the System Status page in chromium: no serious axe
// violation with the three levels in light and dark, badges named by their word, names with HTML characters drawn as
// text, the status region kept while loading, the focus back on Refresh after a reload, one column at 768 px. D-224.2:
// the instance table with three rows (ok, warn, no answer) in light and dark, choosing by keyboard, and at 768 px the
// table scrolls in its frame with the Instance column kept in view.
import { page, userEvent } from '@vitest/browser/context';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import axe from 'axe-core';
import { afterEach, expect, test, vi } from 'vitest';
import { apiFetch } from '../../../../api/sdk.ts';
import '../../../../styles/index.css';
import { mountLayout } from '../../../../test-utils/layout.ts';
import StatusRoute from './StatusRoute.vue';

vi.mock('../../../../api/sdk.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	apiFetch: vi.fn(),
}));

vi.mock('../../../../composables/use-environment-sync.ts', async () => {
	const { ref } = await import('vue');
	const available = ref(true);
	return { useEnvironmentSync: () => ({ available, ready: Promise.resolve(true) }) };
});

enableAutoUnmount(afterEach);

afterEach(async () => {
	document.documentElement.classList.remove('dark');
	vi.mocked(apiFetch).mockReset();
	await page.viewport(1440, 900);
});

const answer = (body: unknown) =>
	({ ok: true, status: 200, statusText: 'OK', json: async () => body }) as unknown as Response;

const STATUS = {
	status: 'error',
	instance: 'node-<script>1</script>',
	sections: {
		app: { status: 'ok', version: '1.4.0', node: '22.23.1', uptime: 93_780 },
		database: {
			status: 'ok',
			vendor: 'postgres',
			version: '16.4',
			response: { status: 'ok', ms: 2.4 },
			connections: { used: 3, free: 7 },
		},
		migrations: { status: 'error', applied: 8, total: 9, missing: ['20261205C'], unknown: [] },
		indexes: { status: 'warn', creating: 0, failed: 1, items: [{ collection: 'articles', name: '<b>idx</b>' }] },
		cache: { status: 'warn', enabled: true, store: 'redis', ttl: '5m', write: { status: 'warn', ms: 160.2 } },
		redis: { status: 'ok', configured: true, ping: { status: 'ok', ms: 0.8 }, memory_bytes: 2_500_000 },
		storage: { status: 'error', error: 'TIMEOUT' },
		extensions: { status: 'warn', installed: 3, enabled: 2, missing: ['<img src=x>'], missing_total: 1 },
		flows: { status: 'ok', active: 2, loaded: 2, by_trigger: { schedule: 2 } },
	},
};

async function mountPage(data: unknown = STATUS) {
	vi.mocked(apiFetch).mockResolvedValue(answer({ data }));
	const result = await mountLayout(StatusRoute, { path: '/settings/status' });
	await flushPromises();
	return result;
}

const main = () => document.querySelector('main')!;
const refresh = () =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim().endsWith('Refresh')) as HTMLButtonElement;
const sections = () => [...document.querySelectorAll<HTMLElement>('section[data-section]')];

async function seriousViolations(root: Element) {
	const { violations } = await axe.run(root, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
	return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

test.each(['light', 'dark'])(
	'three levels: axe clean, badges named by their word, names as text (%s)',
	async (theme) => {
		if (theme === 'dark') document.documentElement.classList.add('dark');
		await mountPage();

		const words = [...main().querySelectorAll('[data-level]')].map((el) => el.textContent);
		expect(new Set(words)).toEqual(new Set(['OK', 'Warning', 'Error']));

		for (const label of main().querySelectorAll('[data-level]')) {
			const icon = label.parentElement!.querySelector('[aria-hidden="true"]');
			expect(icon, 'the badge icon is hidden from screen readers').not.toBeNull();
		}

		expect(main().textContent).toContain('node-<script>1</script>');
		expect(main().textContent).toContain('articles · <b>idx</b>');
		expect(main().textContent).toContain('<img src=x>');
		expect(main().querySelector('img, b, section script')).toBeNull();

		// Refresh fades in from its disabled opacity (BoButton `transition`): measure once it is done.
		await new Promise((r) => setTimeout(r, 300));
		expect(await seriousViolations(main())).toEqual([]);
	},
);

test('keyboard: Tab reaches Refresh; Enter reloads with the status region kept, then the focus is back on Refresh', async () => {
	await mountPage();

	const title = main().querySelector<HTMLElement>('h1')!;
	title.setAttribute('tabindex', '-1');
	title.focus();
	await userEvent.tab();
	expect(document.activeElement).toBe(refresh());

	const region = document.querySelector('[data-status-region]')!;
	let resolve!: (r: Response) => void;
	vi.mocked(apiFetch).mockReturnValue(new Promise((r) => (resolve = r)));

	await userEvent.keyboard('{Enter}');
	await flushPromises();
	expect(refresh().disabled).toBe(true);
	expect(document.querySelector('[data-status-region]')).toBe(region);
	expect(region.getAttribute('role')).toBe('status');

	resolve(answer({ data: STATUS }));
	await flushPromises();
	await new Promise((r) => setTimeout(r, 20));
	expect(document.querySelector('[data-status-region]')).toBe(region);
	expect(document.activeElement).toBe(refresh());
});

test('two columns from xl, one column at 768 px', async () => {
	await mountPage();
	const lefts = () => new Set(sections().map((s) => Math.round(s.getBoundingClientRect().left)));

	expect(lefts().size).toBe(2);

	await page.viewport(768, 1024);
	await flushPromises();
	expect(lefts().size).toBe(1);
});

const okApp = { ...STATUS.sections, app: { status: 'ok', version: '1.5.0', node: '22.0.0', uptime: 60 } };
const CLUSTER = {
	...STATUS,
	peers_unreachable: false,
	instances: [
		{
			id: 'a',
			name: 'backoffice-api-7c9d8f5b6-a1',
			version: '1.5.0',
			coordinator: false,
			answered: true,
			status: 'ok',
			sections: okApp,
		},
		{
			id: 'b',
			name: 'backoffice-api-7c9d8f5b6-b2',
			version: '1.4.0',
			coordinator: true,
			answered: true,
			status: 'warn',
			sections: STATUS.sections,
		},
		{
			id: 'c',
			name: 'backoffice-api-7c9d8f5b6-c3',
			version: '1.4.0',
			coordinator: false,
			answered: false,
			status: 'error',
			last_seen_ms: 12_400,
		},
	],
};
const rowButton = (id: string) => document.querySelector<HTMLButtonElement>(`[data-instance-row="${id}"] button`)!;
const detailsTitle = () => [...main().querySelectorAll('h2')].find((h) => h.textContent?.includes('Details:'))!;

test.each(['light', 'dark'])('the instance table with ok, warn and no answer: axe clean (%s)', async (theme) => {
	if (theme === 'dark') document.documentElement.classList.add('dark');
	await mountPage(CLUSTER);

	expect(document.querySelectorAll('[data-instance-row]')).toHaveLength(3);
	await new Promise((r) => setTimeout(r, 300));
	expect(await seriousViolations(main())).toEqual([]);
});

test('keyboard: Tab reaches the button of each answered row; Enter shows its details and keeps the focus', async () => {
	await mountPage(CLUSTER);

	refresh().focus();
	await userEvent.tab();
	expect(document.activeElement).toBe(rowButton('a'));
	await userEvent.tab();
	expect(document.activeElement).toBe(rowButton('b'));

	await userEvent.tab({ shift: true });
	await userEvent.keyboard('{Enter}');
	await flushPromises();
	expect(document.activeElement).toBe(rowButton('a'));
	expect(rowButton('a').getAttribute('aria-pressed')).toBe('true');
	expect(detailsTitle().textContent).toContain('backoffice-api-7c9d8f5b6-a1');
	expect(document.querySelector('[data-section="app"]')!.textContent).toContain('1.5.0');
	expect(vi.mocked(apiFetch)).toHaveBeenCalledTimes(1);
});

test('768 px: the table scrolls inside its frame, the Instance column stays in view', async () => {
	await page.viewport(768, 1024);
	await mountPage(CLUSTER);

	const frame = document.querySelector<HTMLElement>('[data-instances]')!;
	const scroller = frame.querySelector<HTMLElement>('.overflow-x-auto')!;
	expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
	expect(frame.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);

	const cell = rowButton('a').closest('td')!;
	const left = cell.getBoundingClientRect().left;
	scroller.scrollLeft = 300;
	await new Promise((r) => requestAnimationFrame(r));
	expect(Math.abs(cell.getBoundingClientRect().left - left)).toBeLessThanOrEqual(1);
});
