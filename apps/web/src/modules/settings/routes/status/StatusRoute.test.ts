// Backoffice (spec 040, T026, T032, T054, contracts/web.md, recipe Q-58): the System Status page: one GET
// /backoffice/status after the probe, nine cards in order with their level in words, lists cut with "and N more", no
// auto reload, hidden at DR; loading skeleton, a failed section in place, a failed call with a retry. D-224.2: the
// instance table, the default choice, choosing without a request, a silent instance, peers_unreachable.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { apiFetch } from '../../../../api/sdk.ts';
import { i18n } from '../../../../lang/index.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import { KNOWN_REQUESTS } from '../../../../test-utils/fetch.ts';
import StatusRoute from './StatusRoute.vue';

vi.mock('../../../../api/sdk.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	apiFetch: vi.fn(),
}));

const probe = vi.hoisted(() => ({ available: { value: true } }));
vi.mock('../../../../composables/use-environment-sync.ts', async () => {
	const { ref } = await import('vue');
	const available = ref(true);
	probe.available = available;
	return { useEnvironmentSync: () => ({ available, ready: Promise.resolve(available.value) }) };
});

enableAutoUnmount(afterEach);

afterEach(() => {
	vi.mocked(apiFetch).mockReset();
	vi.useRealTimers();
	probe.available.value = true;
});

const t = i18n.global.t;

const answer = (status: number, body: unknown) =>
	({ ok: status < 400, status, statusText: 'x', json: async () => body }) as unknown as Response;

const STATUS = {
	status: 'warn',
	instance: 'node-<b>1</b>',
	sections: {
		app: { status: 'ok', version: '1.4.0', node: '22.23.1', uptime: 93_780 },
		database: {
			status: 'ok',
			vendor: 'postgres',
			version: '16.4',
			response: { status: 'ok', ms: 2.4 },
			connections: { used: 3, free: 7 },
		},
		migrations: { status: 'ok', applied: 9, total: 9, missing: [], unknown: [] },
		indexes: {
			status: 'warn',
			creating: 1,
			failed: 1,
			items: [{ collection: 'articles', name: '<i>articles_title_index</i>' }],
		},
		cache: { status: 'warn', enabled: true, store: 'redis', ttl: '5m', write: { status: 'warn', ms: 160.2 } },
		redis: { status: 'ok', configured: true, ping: { status: 'ok', ms: 0.8 }, memory_bytes: 2_500_000 },
		storage: {
			status: 'ok',
			locations: [
				{ name: 'local', status: 'ok', ms: 4 },
				{ name: 's3', status: 'ok', ms: 30 },
			],
		},
		extensions: {
			status: 'warn',
			installed: 25,
			enabled: 20,
			missing: Array.from({ length: 20 }, (_, i) => `ext-${i}`),
			missing_total: 23,
		},
		flows: { status: 'ok', active: 3, loaded: 3, by_trigger: { schedule: 2, webhook: 1 } },
	},
};

const ORDER = ['app', 'database', 'migrations', 'indexes', 'cache', 'redis', 'storage', 'extensions', 'flows'];

const statusCalls = () => vi.mocked(apiFetch).mock.calls.filter(([path]) => path === '/backoffice/status').length;

async function mountPage(body: unknown = { data: STATUS }, status = 200) {
	vi.mocked(apiFetch).mockResolvedValue(answer(status, body));
	const { wrapper } = await mountLayout(StatusRoute, { path: '/settings/status' });
	await flushPromises();
	return wrapper;
}

const card = (wrapper: Awaited<ReturnType<typeof mountPage>>, key: string) => wrapper.get(`[data-section="${key}"]`);

/** The page header actions are teleported. */
const refresh = () =>
	[...document.body.querySelectorAll('button')].find((b) =>
		b.textContent?.includes(t('status_refresh')),
	) as HTMLButtonElement;

test('request #260 is in the allowed list', () => {
	expect(KNOWN_REQUESTS.find((r) => r.id === 260)).toMatchObject({ method: 'GET' });
	expect(KNOWN_REQUESTS.find((r) => r.id === 260)!.path.test('/backoffice/status')).toBe(true);
});

test('one GET after the probe; overall label, instance, read time; nine cards in order with a level in words', async () => {
	const wrapper = await mountPage();

	expect(statusCalls()).toBe(1);

	const region = wrapper.get('[data-status-region]');
	expect(region.text()).toContain(t('status_overall'));
	expect(region.text()).toContain(t('status_warn'));
	expect(region.text()).toContain(t('status_instance_note', { instance: 'node-<b>1</b>' }));
	expect(region.text()).toContain(t('status_read_at', { date: '' }).trim());
	expect(region.find('b').exists()).toBe(false);

	const sections = wrapper.findAll('section[data-section]');
	expect(sections.map((s) => s.attributes('data-section'))).toEqual(ORDER);

	for (const section of sections) {
		const heading = section.get('h2');
		expect(section.attributes('aria-labelledby')).toBe(heading.attributes('id'));
		expect(section.get('[data-level]').text()).toMatch(
			new RegExp(`^(${t('status_ok')}|${t('status_warn')}|${t('status_error')})$`),
		);
	}

	expect(card(wrapper, 'app').get('h2').text()).toBe(t('status_app'));
	expect(card(wrapper, 'app').text()).toContain('1 day 2 hours 3 minutes');
	expect(card(wrapper, 'database').text()).toContain(`${t('status_ok')} · 2 ms`);
	expect(card(wrapper, 'migrations').text()).toContain(t('status_migrations_count', { applied: 9, total: 9 }));
	expect(card(wrapper, 'cache').text()).toContain(`${t('status_warn')} · 160 ms · ${t('status_slow')}`);
	expect(card(wrapper, 'redis').text()).toContain('2.5 MB');
	expect(card(wrapper, 'redis').text()).toContain(t('status_redis_memory_note'));
	expect(card(wrapper, 'storage').text()).toContain(`s3${t('status_ok')} · 30 ms`);
	expect(card(wrapper, 'flows').text()).toContain(t('triggers.schedule.name'));

	expect(wrapper.text()).not.toContain('Directus');
});

test('lists: "and N more" past the cut; index rows by collection and name with the Data Model hint, names as text', async () => {
	const wrapper = await mountPage();

	const extensions = card(wrapper, 'extensions');
	expect(extensions.findAll('li')).toHaveLength(20);
	expect(extensions.text()).toContain(t('status_more', { count: 3 }));

	const indexes = card(wrapper, 'indexes');
	expect(indexes.text()).toContain('<i>articles_title_index</i>');
	expect(indexes.find('i').exists()).toBe(false);
	expect(indexes.text()).toContain(t('status_indexes_see_data_model'));
	expect(indexes.text()).not.toContain(t('status_more', { count: 0 }));
});

test('memory_bytes null and a disabled cache draw no row', async () => {
	const sections = {
		...STATUS.sections,
		redis: { status: 'ok', configured: true, ping: { status: 'ok', ms: 1 }, memory_bytes: null },
		cache: { status: 'ok', enabled: false },
	};
	const wrapper = await mountPage({ data: { ...STATUS, sections } });

	expect(card(wrapper, 'redis').text()).not.toContain(t('status_redis_memory'));
	expect(card(wrapper, 'redis').text()).not.toContain(t('status_redis_memory_note'));
	expect(card(wrapper, 'cache').text()).toContain(t('status_cache_disabled'));
	expect(card(wrapper, 'cache').text()).not.toContain(t('status_write_test'));
});

test('Refresh sends one new request; five minutes later no request ran by itself (SC-011)', async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
	await mountPage();
	expect(statusCalls()).toBe(1);

	refresh().click();
	await flushPromises();
	expect(statusCalls()).toBe(2);

	vi.advanceTimersByTime(5 * 60_000);
	await flushPromises();
	expect(statusCalls()).toBe(2);
});

test('API is DR (probe false): the Settings not-found page and no status request', async () => {
	probe.available.value = false;
	const wrapper = await mountPage();

	expect(statusCalls()).toBe(0);
	expect(wrapper.find('section[data-section]').exists()).toBe(false);
	expect(wrapper.text()).toContain(t('page_not_found'));
});

test('loading: nine cards with titles and skeletons, grid aria-busy, Refresh disabled, the status region stays', async () => {
	let resolve!: (r: Response) => void;
	vi.mocked(apiFetch).mockReturnValue(new Promise((r) => (resolve = r)));
	const { wrapper } = await mountLayout(StatusRoute, { path: '/settings/status' });
	await flushPromises();

	const grid = wrapper.get('[data-status-grid]');
	expect(grid.attributes('aria-busy')).toBe('true');
	expect(wrapper.findAll('section[data-section] h2').map((h) => h.text())).toEqual(
		ORDER.map((key) => t(`status_${key}`)),
	);
	expect(wrapper.findAll('.animate-pulse').length).toBe(27);
	expect(refresh().disabled).toBe(true);
	expect(wrapper.get('[data-status-region]').text()).toBe(t('loading'));

	resolve(answer(200, { data: STATUS }));
	await flushPromises();
	expect(grid.attributes('aria-busy')).toBe('false');
	expect(refresh().disabled).toBe(false);
});

test('a failed section shows its error in place; the other cards keep their figures', async () => {
	const sections = {
		...STATUS.sections,
		storage: { status: 'error', error: 'TIMEOUT' },
		extensions: { status: 'error', error: 'ENOTFOUND' },
		database: { status: 'ok', vendor: 'sqlite', response: { status: 'ok', ms: 1 }, connections: { used: 0, free: 1 } },
	};
	const wrapper = await mountPage({ data: { ...STATUS, status: 'error', sections } });

	expect(card(wrapper, 'storage').text()).toContain(t('status_error_timeout'));
	expect(card(wrapper, 'storage').get('[data-level]').text()).toBe(t('status_error'));
	expect(card(wrapper, 'extensions').text()).toContain(t('status_error_code', { code: 'ENOTFOUND' }));
	expect(card(wrapper, 'app').text()).toContain('22.23.1');
	// No version from the API → no Version row.
	expect(card(wrapper, 'database').text()).not.toContain(t('status_database_version'));
});

test.each([
	['network', () => Promise.reject(new TypeError('Failed to fetch'))],
	['500', () => Promise.resolve(answer(500, { errors: [{ extensions: { code: 'INTERNAL_SERVER_ERROR' } }] }))],
	[
		'404 of a replica before 040',
		() => Promise.resolve(answer(404, { errors: [{ extensions: { code: 'ROUTE_NOT_FOUND' } }] })),
	],
	['401', () => Promise.resolve(answer(401, { errors: [{ extensions: { code: 'INVALID_CREDENTIALS' } }] }))],
	['403', () => Promise.resolve(answer(403, { errors: [{ extensions: { code: 'FORBIDDEN' } }] }))],
])('a failed call (%s): danger notice with a retry, no data of the last read', async (_name, fail) => {
	const wrapper = await mountPage();
	expect(wrapper.find('section[data-section]').exists()).toBe(true);

	vi.mocked(apiFetch).mockImplementation(fail as never);
	refresh().click();
	await flushPromises();

	const notice = wrapper.get('[role="alert"]');
	expect(notice.text()).toContain(t('status_load_failed'));
	expect(wrapper.find('section[data-section]').exists()).toBe(false);
	expect(wrapper.get('[data-status-region]').text()).toBe('');

	vi.mocked(apiFetch).mockResolvedValue(answer(200, { data: STATUS }));
	const before = statusCalls();
	await notice.get('button').trigger('click');
	await flushPromises();
	expect(statusCalls()).toBe(before + 1);
	expect(wrapper.find('[role="alert"]').exists()).toBe(false);
	expect(wrapper.findAll('section[data-section]')).toHaveLength(9);
});

// D-224.2 (contracts/web.md "Bổ sung D-224.2", Q-58 questions 8–13).
const okSections = Object.fromEntries(
	ORDER.map((key) => [
		key,
		key === 'app'
			? { status: 'ok', version: '1.5.0', node: '22.0.0', uptime: 60 }
			: STATUS.sections[key as keyof typeof STATUS.sections],
	]),
);
const node = (id: string, name: string, extra: Record<string, unknown>) => ({
	id,
	name,
	version: '1.4.0',
	coordinator: false,
	answered: true,
	status: 'ok',
	sections: okSections,
	...extra,
});
const CLUSTER = {
	...STATUS,
	status: 'error',
	peers_unreachable: false,
	instances: [
		node('a', 'node-a', { version: '1.5.0' }),
		node('b', 'node-<b>1</b>', { coordinator: true, status: 'warn', sections: STATUS.sections }),
		{
			id: 'c',
			name: 'node-c',
			version: '1.3.0',
			coordinator: false,
			answered: false,
			status: 'error',
			last_seen_ms: 12_400,
		},
	],
};

const rows = (wrapper: Awaited<ReturnType<typeof mountPage>>) => wrapper.findAll('[data-instance-row]');
const row = (wrapper: Awaited<ReturnType<typeof mountPage>>, id: string) => wrapper.get(`[data-instance-row="${id}"]`);
const details = (wrapper: Awaited<ReturnType<typeof mountPage>>) =>
	wrapper.findAll('h2').find((h) => h.text().startsWith(t('status_details_of', { name: '' })))!;

test('the instance table: API order, the coordinator marked, a silent row merged, the worst answered one chosen', async () => {
	const wrapper = await mountPage({ data: CLUSTER });

	expect(wrapper.get('[data-instances] caption').text()).toBe(t('status_instances'));
	expect(wrapper.findAll('[data-instances] th[scope="col"]')).toHaveLength(11);
	expect(rows(wrapper).map((r) => r.attributes('data-instance-row'))).toEqual(['a', 'b', 'c']);

	expect(row(wrapper, 'b').text()).toContain(t('status_coordinator'));
	expect(row(wrapper, 'a').text()).not.toContain(t('status_coordinator'));
	expect(row(wrapper, 'b').find('b').exists()).toBe(false);
	expect(row(wrapper, 'b').get('button').attributes('aria-pressed')).toBe('true');
	expect(row(wrapper, 'a').get('button').attributes('aria-pressed')).toBe('false');
	expect(row(wrapper, 'a').get('button').attributes('aria-label')).toBe(t('status_show_details', { name: 'node-a' }));
	expect(row(wrapper, 'a').findAll('td')).toHaveLength(11);

	const silent = row(wrapper, 'c');
	expect(silent.find('button').exists()).toBe(false);
	expect(silent.text()).toContain(t('status_no_answer'));
	expect(silent.text()).toContain(t('status_last_seen', { time: '12 seconds' }));
	expect(silent.find('td[colspan="9"]').exists()).toBe(true);

	expect(details(wrapper).text()).toBe(t('status_details_of', { name: 'node-<b>1</b>' }));
	expect(card(wrapper, 'app').text()).toContain('1.4.0');
	expect(wrapper.get('[data-status-region]').text()).toContain(
		t('status_instances_count', { count: 3, ok: 1, warn: 1, error: 1 }, 3),
	);
	expect(wrapper.find('[role="alert"]').exists()).toBe(false);
});

test('choosing another instance changes the title and the nine cards, with no request; the focus stays', async () => {
	const wrapper = await mountPage({ data: CLUSTER });
	const button = row(wrapper, 'a').get('button');

	(button.element as HTMLButtonElement).focus();
	await button.trigger('click');

	expect(statusCalls()).toBe(1);
	expect(button.attributes('aria-pressed')).toBe('true');
	expect(row(wrapper, 'b').get('button').attributes('aria-pressed')).toBe('false');
	expect(details(wrapper).text()).toBe(t('status_details_of', { name: 'node-a' }));
	expect(card(wrapper, 'app').text()).toContain('1.5.0');
	expect(card(wrapper, 'app').text()).toContain('node-a');
	expect(document.activeElement).toBe(button.element);
});

test('a tie goes to the instance that answered the request', async () => {
	const instances = [
		node('a', 'node-a', { status: 'warn' }),
		node('b', 'node-b', { status: 'warn', coordinator: true }),
	];
	const wrapper = await mountPage({ data: { ...CLUSTER, instances } });
	expect(row(wrapper, 'b').get('button').attributes('aria-pressed')).toBe('true');
});

test('an answer without instances: one row of the instance that answered, chosen', async () => {
	const wrapper = await mountPage();

	expect(rows(wrapper)).toHaveLength(1);
	expect(rows(wrapper)[0]!.text()).toContain('node-<b>1</b>');
	expect(rows(wrapper)[0]!.text()).toContain(t('status_coordinator'));
	expect(rows(wrapper)[0]!.get('button').attributes('aria-pressed')).toBe('true');
	expect(details(wrapper).text()).toBe(t('status_details_of', { name: 'node-<b>1</b>' }));
});

test('peers_unreachable: a danger notice above the table', async () => {
	const wrapper = await mountPage({ data: { ...CLUSTER, peers_unreachable: true, instances: [CLUSTER.instances[1]] } });

	const notice = wrapper.get('[role="alert"]');
	expect(notice.text()).toContain(t('status_peers_unreachable'));
	expect(notice.element.compareDocumentPosition(wrapper.get('[data-instances]').element)).toBe(
		Node.DOCUMENT_POSITION_FOLLOWING,
	);
});

test('after Refresh the chosen instance stays while it answers; otherwise the default again', async () => {
	const wrapper = await mountPage({ data: CLUSTER });
	await row(wrapper, 'a').get('button').trigger('click');

	refresh().click();
	await flushPromises();
	expect(statusCalls()).toBe(2);
	expect(row(wrapper, 'a').get('button').attributes('aria-pressed')).toBe('true');

	const silentA = { ...CLUSTER.instances[0], answered: false, status: 'error', last_seen_ms: 4000 };
	vi.mocked(apiFetch).mockResolvedValue(
		answer(200, { data: { ...CLUSTER, instances: [silentA, ...CLUSTER.instances.slice(1)] } }),
	);
	refresh().click();
	await flushPromises();
	expect(row(wrapper, 'a').find('button').exists()).toBe(false);
	expect(row(wrapper, 'b').get('button').attributes('aria-pressed')).toBe('true');
});
