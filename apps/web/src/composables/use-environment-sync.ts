// Backoffice (spec 032, D-214.1, contracts/web.md): GET /backoffice/sync answers the instance info at Backoffice and
// 404s at DR, so it is the probe that shows the Environment Sync entry of Settings (one probe per API URL for the app
// session, like the probes of 029 and 031).
// Spec 041 (D-234, contracts/web.md "Nhận biết API và vendor"): the same answer gives the database vendor, which opens
// the Type and Length controls of an existing field; no new request.
import { type Ref, ref } from 'vue';
import { apiFetch, getApiUrl } from '../api/sdk.ts';

const available = ref(false);
const vendor = ref<string | null>(null);
let probe: { api: string; done: Promise<boolean> } | null = null;

async function readVendor(response: Response): Promise<string | null> {
	try {
		const value = (await response.json())?.data?.vendor;
		return typeof value === 'string' ? value : null;
	} catch {
		return null;
	}
}

async function check(): Promise<{ ok: boolean; vendor: string | null }> {
	try {
		const response = await apiFetch('/backoffice/sync', { method: 'GET' });
		return response.ok ? { ok: true, vendor: await readVendor(response) } : { ok: false, vendor: null };
	} catch {
		return { ok: false, vendor: null };
	}
}

export function useEnvironmentSync(): { available: Ref<boolean>; vendor: Ref<string | null>; ready: Promise<boolean> } {
	const api = getApiUrl();

	if (!probe || probe.api !== api) {
		vendor.value = null;
		const done = check().then((result) => {
			vendor.value = result.vendor;
			return (available.value = result.ok);
		});
		probe = { api, done };
	}

	return { available, vendor, ready: probe.done };
}

/** @internal Reset between tests. */
export function _resetEnvironmentSync(): void {
	probe = null;
	available.value = false;
	vendor.value = null;
}
