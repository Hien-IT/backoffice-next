// Read-only fields of an item form by the create/update permission (DR 12 PR 28576).
import type { ItemPermissions } from '@directus/types';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, test } from 'vitest';
import { ref } from 'vue';
import { useFieldsStore } from '../../../../stores/fields.ts';
import { usePermissionsStore } from '../../../../stores/permissions.ts';
import { getFields } from './get-fields.ts';

const field = (name: string, special: string[] | null) => ({
	collection: 'articles',
	field: name,
	type: special ? 'alias' : 'string',
	schema: null,
	meta: { special },
});

const itemPermissions = ref({ update: { access: true } } as ItemPermissions);
const readonly = (isNew: boolean) =>
	Object.fromEntries(
		getFields('articles', isNew, itemPermissions).value.map(({ field, meta }) => [field, meta?.readonly === true]),
	);

beforeEach(() => {
	setActivePinia(createPinia());
	useFieldsStore().fields = [
		field('title', null),
		field('notes', null),
		field('buttons', ['alias', 'no-data']),
		field('details', ['alias', 'no-data', 'group']),
		field('comments', ['o2m']),
	] as never;
});

test.each([
	['update', false],
	['create', true],
])(
	'a %s permission on some fields leaves presentation fields editable, groups and the rest read-only',
	(action, isNew) => {
		usePermissionsStore().permissions = { articles: { [action]: { access: 'full', fields: ['title'] } } } as never;

		expect(readonly(isNew)).toEqual({ title: false, notes: true, buttons: false, details: true, comments: true });
	},
);

test('without the permission every field is read-only, presentation fields too', () => {
	expect(readonly(false)).toEqual({ title: true, notes: true, buttons: true, details: true, comments: true });
});
