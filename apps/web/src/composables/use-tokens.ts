// Backoffice (spec 037, D-221.2, contracts/web.md): the named API tokens of a user. GET answers at Backoffice and 404s at
// DR, so the first read is also the probe of the API Tokens card. For oneself: list, create, rename, delete; for another
// user (admin): list, create, delete. The value of a new token goes back to the caller only, never into this state.
import { computed, type MaybeRefOrGetter, type Ref, ref, toValue } from 'vue';
import { getApiUrl, requestEndpoint, sdk } from '../api/sdk.ts';

export interface ApiToken {
	id: string;
	name: string;
	hint: string;
	expires: string | null;
	date_created: string;
	last_used: string | null;
}

/** The API's limit per user (expired tokens count). */
export const MAX_TOKENS = 20;

/** The token to rename or delete is no longer there (deleted elsewhere). */
export class TokenGoneError extends Error {
	constructor() {
		super('api_token_gone');
		this.name = 'TokenGoneError';
	}
}

const statusOf = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status;

const supported = ref(false);
let probe: { api: string; done: Promise<boolean> } | null = null;

/**
 * Backoffice (owner 2026-12-05, D-221.4): whether the API has named tokens, one probe per API URL for the app session.
 * The user page hides the DR static Token field when it does; an error or a 404 (DR) keeps it.
 */
export function useTokensSupport(): { tokensSupported: Ref<boolean>; ready: Promise<boolean> } {
	const api = getApiUrl();

	if (!probe || probe.api !== api) {
		const done = sdk
			.request(requestEndpoint('/backoffice/users/me/tokens', { method: 'GET' }))
			.then(() => true)
			.catch(() => false)
			.then((value) => (supported.value = value));

		probe = { api, done };
	}

	return { tokensSupported: supported, ready: probe.done };
}

/** @internal Reset between tests. */
export function _resetTokensSupport(): void {
	probe = null;
	supported.value = false;
}

export function useTokens(userId: MaybeRefOrGetter<string>, isCurrentUser: MaybeRefOrGetter<boolean>) {
	const tokens = ref<ApiToken[]>([]);
	const loading = ref(false);
	const error = ref<unknown>(null);
	const available = ref(false);

	const base = computed(() =>
		toValue(isCurrentUser) ? '/backoffice/users/me/tokens' : `/backoffice/users/${toValue(userId)}/tokens`,
	);

	async function load(): Promise<void> {
		loading.value = true;

		try {
			tokens.value = await sdk.request(requestEndpoint<ApiToken[]>(base.value, { method: 'GET' }));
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

	/** `expires` is an ISO time or null (no expiry). Returns the new token with its value, shown once by the caller. */
	async function create(name: string, expires: string | null): Promise<ApiToken & { token: string }> {
		const created = await sdk.request(
			requestEndpoint<ApiToken & { token: string }>(base.value, {
				method: 'POST',
				body: { name, expires },
			}),
		);

		await load();
		return created;
	}

	/** A 403 means the token is gone (or not the caller's): load again, then throw TokenGoneError. */
	async function change(
		id: string,
		options: { method: 'PATCH' | 'DELETE'; body?: Record<string, unknown> },
	): Promise<void> {
		try {
			await sdk.request(requestEndpoint(`${base.value}/${id}`, options));
		} catch (err) {
			if (statusOf(err) !== 403) throw err;
			await load();
			throw new TokenGoneError();
		}

		await load();
	}

	/** Own tokens only (the API has no rename for another user's tokens). */
	const rename = (id: string, name: string) => change(id, { method: 'PATCH', body: { name } });
	const remove = (id: string) => change(id, { method: 'DELETE' });

	return { tokens, loading, error, available, load, create, rename, remove };
}
