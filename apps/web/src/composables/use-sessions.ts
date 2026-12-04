// Backoffice (spec 036, D-220, contracts/web.md): the sign-in sessions of a user. GET answers at Backoffice and 404s at
// DR, so the first read is also the probe of the Sessions card. For oneself: list, sign out one other session, sign out
// all other sessions; for another user (admin): list, sign out one, sign out all.
import { computed, type MaybeRefOrGetter, ref, toValue } from 'vue';
import { requestEndpoint, sdk } from '../api/sdk.ts';

export interface Session {
	id: string;
	ip: string | null;
	user_agent: string | null;
	origin: string | null;
	expires: string;
	date_created: string | null;
	last_used: string | null;
	passkey: boolean;
	current: boolean;
}

/** The session to revoke is no longer on the list (signed out, expired or refreshed: its id changes at each refresh). */
export class SessionGoneError extends Error {
	constructor() {
		super('session_gone');
		this.name = 'SessionGoneError';
	}
}

const statusOf = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status;

export function useSessions(userId: MaybeRefOrGetter<string>, isCurrentUser: MaybeRefOrGetter<boolean>) {
	const sessions = ref<Session[]>([]);
	const loading = ref(false);
	const error = ref<unknown>(null);
	const available = ref(false);

	const base = computed(() =>
		toValue(isCurrentUser) ? '/backoffice/users/me/sessions' : `/backoffice/users/${toValue(userId)}/sessions`,
	);

	async function load(): Promise<void> {
		loading.value = true;

		try {
			sessions.value = await sdk.request(requestEndpoint<Session[]>(base.value, { method: 'GET' }));
			error.value = null;
			available.value = true;
		} catch (err) {
			// 404: the API is DR, the card stays hidden without a message.
			if (statusOf(err) === 404) {
				available.value = false;
				error.value = null;
			} else {
				available.value = true;
				error.value = err;
			}
		} finally {
			loading.value = false;
		}
	}

	async function revoke(id: string): Promise<void> {
		try {
			await sdk.request(requestEndpoint(`${base.value}/${id}`, { method: 'DELETE' }));
		} catch (err) {
			if (statusOf(err) !== 403) throw err;
			await load();
			throw new SessionGoneError();
		}

		await load();
	}

	/** Oneself: every other session; another user: every session. */
	async function revokeOthers(): Promise<void> {
		await sdk.request(requestEndpoint(base.value, { method: 'DELETE' }));
		await load();
	}

	return { sessions, loading, error, available, load, revoke, revokeOthers };
}
