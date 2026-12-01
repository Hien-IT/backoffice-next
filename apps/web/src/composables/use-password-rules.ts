// Backoffice (spec 035, FR-040, FR-041, contracts/web.md): the effective password rules of one user for the checklist
// under a password input. Anything but 200 (DR 404, no right to change that user's password, network error) and a user
// without rules give null, so the checklist draws nothing.
import { type Ref, ref } from 'vue';
import { apiFetch } from '../api/sdk.ts';
import type { PasswordRules } from '../utils/password-rules.ts';

export async function fetchPasswordRules(userId: string | null | undefined): Promise<PasswordRules | null> {
	if (!userId || userId === '+') return null;

	try {
		const response = await apiFetch(`/backoffice/users/${encodeURIComponent(userId)}/password-rules`, {
			method: 'GET',
		});

		if (response.status !== 200) return null;

		const body = (await response.json()) as { data?: { rules?: PasswordRules | null } };
		return body.data?.rules ?? null;
	} catch {
		return null;
	}
}

/** `load()` reads the rules once (the first focus of the input, or the mount of /change-password). */
export function usePasswordRules(userId: () => string | null | undefined): {
	rules: Ref<PasswordRules | null>;
	load: () => Promise<void>;
} {
	const rules = ref<PasswordRules | null>(null);
	let started: Promise<void> | null = null;

	function load(): Promise<void> {
		started ??= fetchPasswordRules(userId()).then((value) => {
			rules.value = value;
		});

		return started;
	}

	return { rules, load };
}
