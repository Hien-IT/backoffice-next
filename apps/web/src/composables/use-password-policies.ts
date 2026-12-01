// Backoffice (spec 035, D-218, contracts/web.md): GET /backoffice/password-policies answers the password policies to an
// admin at Backoffice, 403 to anyone else and 404 at DR, so it is the probe of the Password Policies entry of Settings
// and of the two selects (Project, access policy form), and gives their choices. One read per API URL for the app
// session, like the probe of 032; `refresh()` reads again after the pages create, change or delete a policy.
import { type Ref, ref } from 'vue';
import { apiFetch, getApiUrl } from '../api/sdk.ts';

export interface PasswordPolicyChoice {
	id: string;
	name: string;
}

const available = ref(false);
const items = ref<PasswordPolicyChoice[]>([]);
let probe: { api: string; done: Promise<boolean> } | null = null;

async function load(): Promise<boolean> {
	try {
		const response = await apiFetch('/backoffice/password-policies?fields=id,name&limit=-1&sort=name', {
			method: 'GET',
		});

		if (!response.ok) {
			items.value = [];
			return (available.value = false);
		}

		const body = (await response.json()) as { data?: PasswordPolicyChoice[] };
		items.value = (body.data ?? []).map(({ id, name }) => ({ id, name }));
		return (available.value = true);
	} catch {
		items.value = [];
		return (available.value = false);
	}
}

export function usePasswordPolicies(): {
	available: Ref<boolean>;
	items: Ref<PasswordPolicyChoice[]>;
	ready: Promise<boolean>;
	refresh: () => Promise<boolean>;
} {
	const api = getApiUrl();
	if (!probe || probe.api !== api) probe = { api, done: load() };

	return { available, items, ready: probe.done, refresh };
}

async function refresh(): Promise<boolean> {
	probe = { api: getApiUrl(), done: load() };
	return probe.done;
}

/** @internal Reset between tests. */
export function _resetPasswordPolicies(): void {
	probe = null;
	available.value = false;
	items.value = [];
}
