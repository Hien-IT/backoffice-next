// D-226 (owner 2026-12-11): every drawer opened from a form field is a centred popup. DrawerItem and DrawerCollection
// have their own tests; these interfaces use BoDrawer directly, so each of their BoDrawer tags must carry `popup`.
// Module drawers (batch edit, Data Model, Flows, Insights, Activity, Notifications, image editor) stay end-side.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const FIELD_DRAWERS = {
	'interfaces/list/InterfaceList.vue': 1,
	'interfaces/input-rich-text-html/InputRichTextHtml.vue': 3,
	'interfaces/input-block-editor/InputBlockEditor.vue': 1,
	'interfaces/_system/system-modules/SystemModules.vue': 1,
	'interfaces/_system/system-owner/SystemOwner.vue': 1,
	'interfaces/_system/system-collections-translations/SystemCollectionsTranslationsDialog.vue': 1,
	'interfaces/_system/system-permissions/detail/PermissionsDetail.vue': 1,
};

test.each(Object.entries(FIELD_DRAWERS))('%s opens its drawers as popups', (path, count) => {
	const source = readFileSync(resolve(import.meta.dirname, '../..', path), 'utf8');
	const tags = source.match(/<BoDrawer\b[^]*?\n?\t*>/g) ?? [];

	expect(tags).toHaveLength(count);
	for (const tag of tags) expect(tag).toMatch(/\spopup[\s>]/);
});
