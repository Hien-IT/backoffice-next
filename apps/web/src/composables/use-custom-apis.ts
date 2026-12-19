// Backoffice (spec 042, D-237, contracts/web.md "Probe, menu, route"): GET /backoffice/custom-apis answers an admin at
// Backoffice with the flag on (200), 503 when the database has no Custom API support, 403 to anyone else and 404 at DR
// or with the flag off, so it is the probe of the Custom APIs entry of Settings. 200 and 503 show the entry (503 shows
// only the reason). One read per API URL for the app session, like the probes of 032 and 035.
import { type Ref, ref } from 'vue';
import { apiFetch, getApiUrl } from '../api/sdk.ts';

const available = ref(false);
const unsupported = ref(false);
let probe: { api: string; done: Promise<boolean> } | null = null;

async function load(): Promise<boolean> {
	try {
		const response = await apiFetch('/backoffice/custom-apis?fields=id&limit=1', { method: 'GET' });
		unsupported.value = response.status === 503;
		return (available.value = response.ok || unsupported.value);
	} catch {
		unsupported.value = false;
		return (available.value = false);
	}
}

export function useCustomApis(): { available: Ref<boolean>; unsupported: Ref<boolean>; ready: Promise<boolean> } {
	const api = getApiUrl();
	if (!probe || probe.api !== api) probe = { api, done: load() };

	return { available, unsupported, ready: probe.done };
}

/** @internal Reset between tests. */
export function _resetCustomApis(): void {
	probe = null;
	available.value = false;
	unsupported.value = false;
}
