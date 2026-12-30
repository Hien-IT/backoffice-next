// Spec 046 (FR-008, FR-010, data-model.md): the action behind the Save button of the item page.
import { describe, expect, test } from 'vitest';
import { defaultSaveAction } from './default-save-action.ts';

const NORMAL = { singleton: false, createAllowed: true };
const NO_CREATE = { singleton: false, createAllowed: false };
const SINGLETON = { singleton: true, createAllowed: true };

describe('defaultSaveAction', () => {
	test.each([
		[null, 'save-and-quit', 'save-and-quit', 'save-and-quit'],
		['save-and-quit', 'save-and-quit', 'save-and-quit', 'save-and-quit'],
		['save-and-stay', 'save-and-stay', 'save-and-stay', 'save-and-quit'],
		['save-and-create-new', 'save-and-add-new', 'save-and-quit', 'save-and-quit'],
	])('%s: %s, without create permission %s, singleton %s', (setting, normal, noCreate, singleton) => {
		expect(defaultSaveAction(setting, NORMAL)).toBe(normal);
		expect(defaultSaveAction(setting, NO_CREATE)).toBe(noCreate);
		expect(defaultSaveAction(setting, SINGLETON)).toBe(singleton);
		expect(defaultSaveAction(setting, { singleton: true, createAllowed: false })).toBe(singleton);
	});

	// `save-and-add-new` is the name of the menu option, not a value of the setting.
	test.each([[undefined], [''], ['nonsense'], [1], [{}], ['save-and-add-new'], ['save-as-copy']])(
		'%s is read as not chosen',
		(setting) => {
			expect(defaultSaveAction(setting, NORMAL)).toBe('save-and-quit');
		},
	);
});
