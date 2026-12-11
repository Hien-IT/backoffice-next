import { flushPromises } from '@vue/test-utils';
import { expect, vi } from 'vitest';
import { i18n } from '../lang/index.ts';

const t = (key: string) => (i18n.global.t as (key: string) => string)(key);

/** The list error of a layout: the error code a mocked layout passes to its `error` slot (`window.__layoutError`). */
export const forbidden = { errors: [{ message: 'no field', extensions: { code: 'FORBIDDEN' } }] };

/**
 * D-227: the page shows the layout error notice (LayoutError) with the error code, and Reset Page Preferences saves the
 * tabular defaults of the collection's preset at once (POST /presets, or PATCH /presets/<id> when the user has one).
 */
export async function expectLayoutErrorReset(
	fetch: { mock: { calls: [unknown, (RequestInit | undefined)?][] } },
	collection: string,
) {
	await vi.waitFor(() => expect(document.querySelector('main code')?.textContent?.trim()).toBe('FORBIDDEN'));
	expect(document.querySelector('main')!.textContent).toContain(t('unexpected_error'));

	const reset = [...document.querySelectorAll<HTMLButtonElement>('main button')].find(
		(button) => button.textContent?.trim() === t('reset_page_preferences'),
	)!;

	reset.click();
	await flushPromises();

	const writes = fetch.mock.calls
		.filter(
			([url, init]) =>
				['POST', 'PATCH'].includes(init?.method ?? 'GET') && new URL(String(url)).pathname.startsWith('/presets'),
		)
		.map(([, init]) => JSON.parse(String(init!.body)) as Record<string, unknown>);

	expect(writes).toHaveLength(1);
	expect(writes[0]).toMatchObject({ layout: 'tabular', layout_query: null, filter: null, search: null });
	if ('collection' in writes[0]!) expect(writes[0]!['collection']).toBe(collection);
}
