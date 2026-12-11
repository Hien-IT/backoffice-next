// D-226 (owner 2026-12-11): every drawer opened from a form field is a centred popup. DrawerItem and DrawerCollection
// have their own tests; these interfaces use BoDrawer (or DrawerBatch, ImageEditor, which default to the drawer)
// directly, so each of those tags must carry `popup`. Module drawers (batch edit of a collection page, Data Model,
// Flows, Insights, Activity, Notifications, image editor of the file page) stay end-side.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

// path → number of tags and the tag (BoDrawer when unset).
const FIELD_DRAWERS: Record<string, [number, string?]> = {
	'interfaces/list/InterfaceList.vue': [1],
	'interfaces/input-rich-text-html/InputRichTextHtml.vue': [3],
	'interfaces/input-block-editor/InputBlockEditor.vue': [1],
	'interfaces/_system/system-modules/SystemModules.vue': [1],
	'interfaces/_system/system-owner/SystemOwner.vue': [1],
	'interfaces/_system/system-collections-translations/SystemCollectionsTranslationsDialog.vue': [1],
	'interfaces/_system/system-permissions/detail/PermissionsDetail.vue': [1],
	'interfaces/list-o2m/ListO2M.vue': [1, 'DrawerBatch'],
	'interfaces/list-m2m/ListM2M.vue': [1, 'DrawerBatch'],
	'interfaces/file-image/FileImage.vue': [1, 'ImageEditor'],
};

test.each(Object.entries(FIELD_DRAWERS))('%s opens its drawers as popups', (path, [count, tag = 'BoDrawer']) => {
	const source = readFileSync(resolve(import.meta.dirname, '../..', path), 'utf8');
	const tags = source.match(new RegExp(`<${tag}\\b[^]*?\\n?\\t*>`, 'g')) ?? [];

	expect(tags).toHaveLength(count);
	for (const found of tags) expect(found).toMatch(/\spopup[\s>]/);
});
