// Backoffice (spec 032, D-214.2): the export page of the environment sync: hidden at DR, the ticked groups go to
// GET /backoffice/sync/state and the answer is saved as a JSON file; an error reads in words.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { apiFetch } from '../../../../api/sdk.ts';
import { translateAPIError } from '../../../../lang/index.ts';
import { mountLayout } from '../../../../test-utils/layout.ts';
import { saveResponse } from '../../../../utils/save-response.ts';
import SyncExportRoute from './SyncExportRoute.vue';

vi.mock('../../../../api/sdk.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	apiFetch: vi.fn(),
}));
vi.mock('../../../../utils/save-response.ts', () => ({ saveResponse: vi.fn() }));

const probe = vi.hoisted(() => ({ available: { value: true } }));
vi.mock('../../../../composables/use-environment-sync.ts', async () => {
	const { ref } = await import('vue');
	const available = ref(true);
	probe.available = available;
	return { useEnvironmentSync: () => ({ available, ready: Promise.resolve(available.value) }) };
});

enableAutoUnmount(afterEach);

afterEach(() => {
	vi.clearAllMocks();
	probe.available.value = true;
});

async function mountPage() {
	const { wrapper } = await mountLayout(SyncExportRoute, { path: '/settings/sync/export' });
	await flushPromises();
	return wrapper;
}

test('at DR (probe 404) the page is the Settings not-found page', async () => {
	probe.available.value = false;
	const wrapper = await mountPage();
	expect(wrapper.find('form').exists()).toBe(false);
});

test('exports the ticked groups as a JSON file; no group disables the button; an error reads in words', async () => {
	const wrapper = await mountPage();
	expect(wrapper.text()).toContain('Keep it like a secret');
	// Spec 042 (D-237.4): the eleventh group, Custom APIs.
	expect(wrapper.findAll('[role="checkbox"]')).toHaveLength(11);

	// Untick Data model: the ten other groups are asked for.
	await wrapper.get('[role="checkbox"]').trigger('click');
	const response = {} as Response;
	vi.mocked(apiFetch).mockResolvedValueOnce(response);
	await wrapper.get('form').trigger('submit');
	await flushPromises();

	expect(vi.mocked(apiFetch).mock.calls[0]![0]).toBe(
		'/backoffice/sync/state?groups=flows,access,settings,translations,presets,dashboards,indexes,folders,extensions,endpoints',
	);
	expect(saveResponse).toHaveBeenCalledWith(response, expect.stringMatching(/^environment-\d{12}\.json$/));

	const failure = { errors: [{ extensions: { code: 'FORBIDDEN' } }] };
	vi.mocked(saveResponse).mockRejectedValueOnce(failure);
	vi.mocked(apiFetch).mockResolvedValueOnce(response);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
	expect(wrapper.text()).toContain(translateAPIError(failure as never));
	expect(saveResponse).toHaveBeenCalledTimes(2);

	for (const box of wrapper.findAll('[role="checkbox"][aria-checked="true"]')) await box.trigger('click');
	expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
});
