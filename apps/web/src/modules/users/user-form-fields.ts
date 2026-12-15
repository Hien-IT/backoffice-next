// Backoffice: what the user form changes in the directus_users field list wherever it shows (the user page and the item
// popup of a relational field, e.g. Users in Role).
import type { Field } from '@directus/types';

// Backoffice (owner 2026-10-23, D-168): no DR theme choice nor theme overrides, which do not change the Backoffice look
// (D-43, D-88); the values stay in the database for the DR app.
const THEME_FIELDS = ['theme_light', 'theme_light_overrides', 'theme_dark', 'theme_dark_overrides'];

/**
 * `tokensSupported` (owner 2026-12-05, D-221.4): with named API tokens no DR static Token field; the value stays in the
 * database and keeps signing requests at both APIs. Against a DR API (probe 404) it is shown.
 */
export function userFormFields(fields: Field[], tokensSupported: boolean): Field[] {
	return passwordFlagAfterPassword(
		fields.filter((field) => !THEME_FIELDS.includes(field.field) && !(tokensSupported && field.field === 'token')),
	);
}

// Backoffice (spec 034, D-217.3, FR-001): the temporary password toggle is a directus_fields row (not system), so
// BoForm (DR get-form-fields: system fields by sort, a divider, then the others) would show it last. A copy placed among
// the system fields right after Password puts it there; DR shows it at the end of the form.
function passwordFlagAfterPassword(list: Field[]): Field[] {
	const password = list.find((field) => field.field === 'password');
	if (!password) return list;

	return list.map((field) =>
		field.field === 'bo_password_change_required' && field.meta
			? {
					...field,
					meta: {
						...field.meta,
						system: true,
						group: password.meta?.group ?? null,
						sort: Number(password.meta?.sort ?? 0) + 0.5,
					},
				}
			: field,
	);
}
