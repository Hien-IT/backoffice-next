// Spec 045 (FR-025, FR-026, FR-028, contracts/web.md §3): a flow name `$t:<key>` reads as the translation of the key in
// the language of the user, also a key with `_` or `.` and a text with the special characters of vue-i18n (a placeholder is empty, as in field labels); another name,
// a missing translation and a bare `$t:` never leave an empty name; the shown name follows the language.
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { computed, nextTick } from 'vue';
import { i18n } from '../lang/index.ts';
import { useTranslationsStore } from '../stores/translations.ts';
import { flowName } from './flow-name.ts';

const locale = i18n.global.locale as unknown as { value: string };

/** The strings an admin made at Settings > Translations, as the store loads them for the language of the user. */
async function load(language: string, strings: Record<string, string>) {
	const store = useTranslationsStore();
	(store as unknown as { lang: string }).lang = language;
	store.translations = Object.entries(strings).map(([key, value]) => ({ language, key, value }));
	await nextTick();
}

beforeEach(() => {
	setActivePinia(createPinia());
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
	locale.value = 'en-US';
	vi.restoreAllMocks();
});

describe('flowName', () => {
	test('a name without the prefix stays as it is, also with `$t:` inside', () => {
		expect(flowName('Weekly report')).toBe('Weekly report');
		expect(flowName('Báo cáo $t:duplicate')).toBe('Báo cáo $t:duplicate');
	});

	test('the translation of the whole rest of the name: keys with `_` and `.`, a string of the app', async () => {
		await load('en-US', { fn_approve_order: 'Approve order', 'fn.sub-key': 'With a dot' });
		expect(flowName('$t:fn_approve_order')).toBe('Approve order');
		expect(flowName('$t:fn.sub-key')).toBe('With a dot');
		expect(flowName('$t:duplicate')).toBe('Duplicate');
	});

	// `{total}` is a placeholder in every string of an admin, field labels too (owner 2026-12-30: the same here).
	test('a translation keeps `@`, `|` and `$`; a placeholder without a value is empty, as in field labels', async () => {
		await load('en-US', { fn_special: 'Mail @team | $5', fn_placeholder: 'Total {total}' });
		expect(flowName('$t:fn_special')).toBe('Mail @team | $5');
		expect(flowName('$t:fn_placeholder')).toBe('Total ');
	});

	test('no translation: the key without the prefix; a bare prefix and no name', () => {
		expect(flowName('$t:fn_khoa_khong_co')).toBe('fn_khoa_khong_co');
		expect(flowName('$t:')).toBe('$t:');
		expect(flowName(null)).toBe('');
		expect(flowName(undefined)).toBe('');
	});

	test('the shown name follows the language and the strings loaded later', async () => {
		const shown = computed(() => flowName('$t:fn_follow'));
		expect(shown.value).toBe('fn_follow');
		await load('en-US', { fn_follow: 'Follow' });
		expect(shown.value).toBe('Follow');
		await load('vi-VN', { fn_follow: 'Theo dõi' });
		locale.value = 'vi-VN';
		expect(shown.value).toBe('Theo dõi');
	});
});
