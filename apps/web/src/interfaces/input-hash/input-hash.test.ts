// Ported from directus/app/src/interfaces/input-hash/input-hash.test.ts
// Backoffice: no stubs (InputField is the real v-input port); the second half adds the fixture, FR-066 and option
// tests of contracts/tests.md §5.
import type { FieldRaw } from '@directus/types';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';
import { computed } from 'vue';
import { FORM_FIELD_A11Y } from '../../components/form/types.ts';
import { i18n } from '../../lang/index.ts';
import { calls, json, mockApi } from '../../test-utils/fetch.ts';
import { fieldsOf, itemOf } from '../../test-utils/fixtures.ts';
import config from './index.ts';
import InputHash from './InputHash.vue';

const global = {
	plugins: [i18n],
};

describe('Interface', () => {
	it('should mount', () => {
		const wrapper = mount(InputHash, {
			props: {
				value: null,
			},
			global,
		});

		expect(wrapper.exists()).toBe(true);
	});

	it('should be of type password when prop masked is true', () => {
		const wrapper = mount(InputHash, {
			props: {
				value: null,
				masked: true,
			},
			global,
		});

		expect(wrapper.find('input').attributes('type')).toBe('password');
		expect(wrapper.find('input').attributes('autocomplete')).toBe('new-password');
	});

	it('should set autocomplete to off even when prop masked is true', () => {
		const wrapper = mount(InputHash, {
			props: {
				value: null,
				masked: true,
				autocomplete: 'off',
			},
			global,
		});

		expect(wrapper.find('input').attributes('type')).toBe('password');
		expect(wrapper.find('input').attributes('autocomplete')).toBe('off');
	});
});

/* ------------------------------------------------------------------ fixture and option tests (contracts/tests.md §5) */

const field = fieldsOf('bo_std').find((f) => f.field === 'input_hash') as FieldRaw;
const stored = itemOf('bo_std', 1)['input_hash'] as string;

function mountHash(props: Record<string, unknown> = {}) {
	return mount(InputHash, {
		props: { ...(field.meta?.options ?? {}), value: stored, type: field.type, ...props } as any,
		global,
	});
}

describe('input-hash', () => {
	test('is registered with the Directus config', () => {
		expect(config).toMatchObject({ id: 'input-hash', types: ['hash'], component: InputHash });
	});

	test('never puts the stored hash in the input (FR-066)', () => {
		const wrapper = mountHash();
		const input = wrapper.find('input');
		expect(stored).toMatch(/^\$argon2/);
		expect(input.element.value).toBe('');
		expect(wrapper.html()).not.toContain(stored);
		expect(input.attributes('placeholder')).toBe('Value Securely Stored');
		expect(wrapper.find('[data-lock]').text()).toBe('lock');
		expect(wrapper.emitted('input')).toBeUndefined();
	});

	test('option:input-hash.placeholder shows when no hash is stored', () => {
		const wrapper = mountHash({ value: null });
		expect(wrapper.find('input').attributes('placeholder')).toBe('Secret');
		expect(wrapper.find('[data-lock]').text()).toBe('lock_open');
	});

	test('option:input-hash.masked', () => {
		expect(mountHash().find('input').attributes('type')).toBe('password');
		expect(mountHash({ masked: undefined }).find('input').attributes('type')).toBe('text');
		expect(mountHash({ masked: undefined }).find('input').attributes('autocomplete')).toBe('off');
	});

	test('emits the typed plain text and opens the lock', async () => {
		const wrapper = mountHash();
		await wrapper.find('input').setValue('new secret');
		expect(wrapper.emitted('input')?.at(-1)).toEqual(['new secret']);
		expect(wrapper.find('[data-lock]').text()).toBe('lock_open');
		expect(wrapper.find('[data-lock]').classes()).toContain('text-warning-600');
	});

	test('disabled', () => {
		const wrapper = mountHash({ disabled: true });
		expect(wrapper.find('input').attributes('disabled')).toBeDefined();
		expect(wrapper.find('[data-lock]').classes()).toContain('text-gray-500');
	});

	test('nonEditable keeps the hashed colors', () => {
		const wrapper = mountHash({ disabled: true, nonEditable: true });
		expect(wrapper.find('[data-lock]').classes()).toContain('text-brand-500');
	});

	test('the input is linked to the form label and messages (FR-094)', () => {
		const a11y = computed(() => ({ inputId: 'f-input', labelId: 'f-label', describedBy: 'f-error', invalid: true }));
		const wrapper = mount(InputHash, {
			props: { value: stored },
			global: { ...global, provide: { [FORM_FIELD_A11Y as symbol]: a11y } },
		});
		const input = wrapper.find('input');
		expect(input.attributes('id')).toBe('f-input');
		expect(input.attributes('aria-describedby')).toBe('f-error');
		expect(input.attributes('aria-invalid')).toBe('true');
	});
});

/* ------------------------------------------------- password rules checklist (spec 035, T065, FR-040, recipe Q-52) */

describe('password rules checklist', () => {
	const RULES_PATH = 'GET /backoffice/users/u-1/password-rules';
	const rules = { ...emptyRules(), min_length: 12, require_number: true };
	const a11y = computed(() => ({ inputId: 'f-input', labelId: 'f-label', describedBy: 'f-note', invalid: false }));

	function emptyRules() {
		return {
			min_length: null,
			require_uppercase: false,
			require_lowercase: false,
			require_number: false,
			require_special: false,
			expiry_days: null,
			min_age_days: null,
			history_count: null,
			patterns: [],
		};
	}

	function mountPassword(props: Record<string, unknown> = {}) {
		return mount(InputHash, {
			props: {
				value: stored,
				masked: true,
				collection: 'directus_users',
				field: 'password',
				primaryKey: 'u-1',
				...props,
			},
			global: { ...global, provide: { [FORM_FIELD_A11Y as symbol]: a11y } },
		});
	}

	beforeEach(() => setActivePinia(createPinia()));
	afterEach(() => vi.unstubAllGlobals());

	test('existing user password: rules read on the first focus only, the checklist ticks while typing', async () => {
		const fetch = mockApi({ [RULES_PATH]: { rules } });
		const wrapper = mountPassword();
		await flushPromises();

		// No request while the page loads (perf request counts unchanged), nothing drawn yet.
		expect(calls(fetch)).toEqual([]);
		expect(wrapper.find('[data-password-rules]').exists()).toBe(false);

		await wrapper.get('input').trigger('focus');
		await flushPromises();
		await wrapper.get('input').trigger('blur');
		await wrapper.get('input').trigger('focus');
		await flushPromises();
		expect(calls(fetch)).toEqual([RULES_PATH]);

		const list = wrapper.get('[data-password-rules] ul');
		const input = wrapper.get('input');
		expect(input.attributes('aria-describedby')).toBe(`f-note ${list.attributes('id')}`);
		expect(wrapper.findAll('li').map((li) => li.attributes('data-state'))).toEqual(['unmet', 'unmet']);

		await input.setValue('abcdefghijk1');
		expect(wrapper.findAll('li').map((li) => li.attributes('data-state'))).toEqual(['met', 'met']);
	});

	test('another user on the same page: the rules of that user, read on its first focus', async () => {
		const fetch = mockApi({ [RULES_PATH]: { rules }, 'GET /backoffice/users/u-2/password-rules': { rules: null } });
		const wrapper = mountPassword();
		await wrapper.get('input').trigger('focus');
		await flushPromises();
		expect(wrapper.find('[data-password-rules]').exists()).toBe(true);

		await wrapper.setProps({ primaryKey: 'u-2' });
		expect(wrapper.find('[data-password-rules]').exists()).toBe(false);
		await wrapper.get('input').trigger('focus');
		await flushPromises();
		expect(calls(fetch)).toEqual([RULES_PATH, 'GET /backoffice/users/u-2/password-rules']);
		expect(wrapper.find('[data-password-rules]').exists()).toBe(false);
	});

	test('no rules (DR 404, other answers, a user without rules): nothing drawn, aria-describedby unchanged', async () => {
		for (const answer of [() => json({ errors: [] }, 404), { rules: null }]) {
			mockApi({ [RULES_PATH]: answer });
			const wrapper = mountPassword();
			await wrapper.get('input').trigger('focus');
			await flushPromises();

			expect(wrapper.find('[data-password-rules]').exists()).toBe(false);
			expect(wrapper.get('input').attributes('aria-describedby')).toBe('f-note');
		}
	});

	test('the create page (+), other hash fields and other collections: no checklist and no request', async () => {
		for (const props of [
			{ primaryKey: '+' },
			{ primaryKey: null },
			{ field: 'token' },
			{ collection: 'bo_std', field: 'input_hash', primaryKey: 1 },
		]) {
			const fetch = mockApi({ [RULES_PATH]: { rules } });
			const wrapper = mountPassword(props);
			await wrapper.get('input').trigger('focus');
			await flushPromises();

			expect(calls(fetch), JSON.stringify(props)).toEqual([]);
			expect(wrapper.find('[data-password-rules]').exists()).toBe(false);
			expect(wrapper.get('input').attributes('aria-describedby')).toBe('f-note');
		}
	});
});
