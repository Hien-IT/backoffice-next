import { expect, test } from 'vitest';
import enUS from './overlay/en-US.ts';
import viVN from './overlay/vi-VN.ts';
import { withInsensitiveLabels } from './index.ts';
import viVNCorrections from './corrections/vi-VN.ts';
import viVNSupplement from './supplement/vi-VN.ts';
import enUSBase from './translations/en-US.json';
import viVNBase from './translations/vi-VN.json';

test('both overlays have the same keys and no empty value', () => {
	expect(Object.keys(viVN).sort()).toEqual(Object.keys(enUS).sort());

	for (const value of [...Object.values(enUS), ...Object.values(viVN)]) expect(value.trim()).not.toBe('');
});

/** Every string of a message tree with its path (a key may hold a dot, so the path is an array). */
function leaves(node: object, path: string[] = []): [string[], string][] {
	return Object.entries(node).flatMap(([key, value]): [string[], string][] =>
		typeof value === 'string' ? [[[...path, key], value]] : leaves(value, [...path, key]),
	);
}

// What a translation must keep: placeholders and escapes (`{count}`, `{'{'}`), linked messages, tags and URLs.
const KEPT = /\{[^}]*\}(?:'\})?|@:[\w.]+|<[^>]+>|https?:\/\/[^\s)]+|\]\([^)]*\)/g;
const kept = (value: string) => [...(value.match(KEPT) ?? [])].sort();

const at = (messages: object, path: string[]) =>
	path.reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);

function expectTranslationOf(value: string, english: unknown, key: string) {
	expect(english, key).toBeTypeOf('string');
	expect(value.trim(), key).not.toBe('');
	expect(kept(value), key).toEqual(kept(english as string));
	expect(value.split('|').length, key).toBe((english as string).split('|').length);
}

test('D-242: the vi-VN supplement only fills keys the generated file lacks', () => {
	for (const [path, value] of leaves(viVNSupplement)) {
		expect(at(viVNBase, path), path.join('.')).toBeUndefined();
		expectTranslationOf(value, at(enUSBase, path), path.join('.'));
	}
});

test('the vi-VN corrections only replace strings the generated file has', () => {
	for (const [path, value] of leaves(viVNCorrections)) {
		// Equal: the generated file got the right string, so the correction can go.
		expect(at(viVNBase, path), path.join('.')).toBeTypeOf('string');
		expect(at(viVNBase, path), path.join('.')).not.toBe(value);
		expectTranslationOf(value, at(enUSBase, path), path.join('.'));
	}
});

// Feature 015 D-88 (owner): the three DR theme names are shown as Backoffice names on purpose.
const SHADOWED = ['theme_directus_default', 'theme_directus_minimal', 'theme_directus_colormatch'];

test('overlay keys do not shadow a Directus key, except the D-88 theme names', () => {
	for (const key of Object.keys(enUS)) {
		if (SHADOWED.includes(key)) expect(enUSBase).toHaveProperty(key);
		else expect(enUSBase).not.toHaveProperty(key);
	}
});

test('D-88: the theme names read "Backoffice ..." in both languages', () => {
	for (const overlay of [enUS, viVN] as Record<string, string>[]) {
		for (const key of SHADOWED) expect(overlay[key]).toMatch(/^Backoffice /);
	}
});

// Feature 017 (D-106, CHK008): the mail operation notice names the product in both languages.
test('D-106: the mail notice says Backoffice does not send email', () => {
	expect(enUS.operations_mail_not_sent_notice).toMatch(/^Backoffice does not send email\./);
	expect(viVN.operations_mail_not_sent_notice).toMatch(/^Backoffice không gửi email\./);
});

// Spec 033 (contracts/web.md §6): the frame strings of the documentation area exist in both languages; the keys the
// generated translations already have (documentation, copy, page_not_found...) are used as they are, never shadowed.
test('033: the docs_* keys of the documentation area are in both overlays', () => {
	const keys = [
		'docs_guides',
		'docs_api',
		'docs_configuration',
		'docs_on_this_page',
		'docs_previous',
		'docs_next',
		'docs_pager',
		'docs_copied',
		'docs_copy_failed',
		'docs_copy_link',
		'docs_note',
		'docs_warning',
		'docs_load_error',
		'docs_retry',
		'docs_back_home',
		'docs_backoffice_only',
		'docs_variable',
		'docs_description',
		'docs_default',
		'docs_endpoints',
		'docs_query_parameters',
		'docs_path_parameters',
		'docs_request_body',
		'docs_responses',
		'docs_response_example',
		'docs_required',
		'docs_access_admin',
		'docs_access_authenticated',
		'docs_access_public',
		'docs_name',
		'docs_type',
		'docs_examples',
		'docs_response_structure',
	];

	for (const key of keys) {
		expect(enUS, key).toHaveProperty(key);
		expect(viVN, key).toHaveProperty(key);
	}

	for (const key of ['documentation', 'copy', 'page_not_found', 'page_not_found_body', 'loading']) {
		expect(enUSBase, key).toHaveProperty(key);
		expect(enUS, key).not.toHaveProperty(key);
	}
});

// Spec 040 (SC-013, FR-006a, D-224.2): the System Status strings never name DR, in either language; 10 more for the
// instance table.
test('040: the status_* strings and settings_status exist in both overlays and never say Directus', () => {
	for (const overlay of [enUS, viVN] as Record<string, string>[]) {
		const keys = Object.keys(overlay).filter((key) => key.startsWith('status_') || key === 'settings_status');
		expect(keys).toHaveLength(65);
		for (const key of keys) expect(overlay[key]).not.toMatch(/directus/i);
	}
});

// Spec 044 (contracts/web.md §5.1, §5.2, approved 2026-12-30): flat overlay keys, joined to the nested ones on load.
test('044: withInsensitiveLabels adds the three operators to both languages and keeps the other keys', () => {
	for (const [base, overlay, label, error] of [
		[enUSBase, enUS, 'Equals (insensitive)', 'Value has to be {valid} (case-insensitive)'],
		[viVNBase, viVN, 'Bằng (không phân biệt hoa thường)', 'Dữ liệu phải là {valid} (không phân biệt hoa thường)'],
	] as [Record<string, any>, Record<string, string>, string, string][]) {
		const messages = withInsensitiveLabels({ ...base, ...overlay });

		expect(messages['operators']).toEqual({
			...base['operators'],
			ieq: label,
			nieq: overlay['operator_nieq'],
			nicontains: overlay['operator_nicontains'],
		});
		expect(messages['validationError']).toEqual({
			...base['validationError'],
			ieq: error,
			nieq: overlay['validation_error_nieq'],
			nicontains: overlay['validation_error_nicontains'],
			manual_key: overlay['validation_error_manual_key'],
		});
		expect(base['operators']).not.toHaveProperty('ieq');
		expect(messages['validation_error_nieq']).toContain('{invalid}');
		expect(messages['validation_error_nicontains']).toContain('{substring}');
	}
});
