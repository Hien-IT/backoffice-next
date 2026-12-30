// Backoffice (spec 046, D-252): from DR 12 PR 27993 (item.vue), as a function of its own.

/** The action the Save button of the item page runs, by the names of the SaveOptions menu. */
export type DefaultSaveAction = 'save-and-quit' | 'save-and-stay' | 'save-and-add-new';

/**
 * `setting` is `directus_settings.bo_default_save_action`: anything but its three values (null, no column, an unknown
 * string) means not chosen. A singleton has no list and no new item: `save-and-quit` saves it and stays on its page.
 */
export function defaultSaveAction(
	setting: unknown,
	{ singleton, createAllowed }: { singleton: boolean; createAllowed: boolean },
): DefaultSaveAction {
	if (singleton) return 'save-and-quit';
	if (setting === 'save-and-stay') return 'save-and-stay';
	if (setting === 'save-and-create-new' && createAllowed) return 'save-and-add-new';
	return 'save-and-quit';
}
