// Backoffice (spec 035, D-218.3, contracts/web.md "Hai ô chọn"): `bo_password_policy` of directus_settings and
// directus_policies is a directus_fields row with the `input` interface, so BoForm (DR get-form-fields: system fields by
// sort, a divider, then the others) would show a uuid box at the end of the form. Here it is a select of the password
// policies placed right after `after`, the way 034 places its toggle after Password (UserItemRoute.vue); without the
// Password Policies pages (DR, non-admin) the field is left out.
import type { Field } from '@directus/types';
import type { PasswordPolicyChoice } from '../../../../composables/use-password-policies.ts';

export const PASSWORD_POLICY_FIELD = 'bo_password_policy';

export function withPasswordPolicyField(
	fields: Field[],
	after: string,
	choices: PasswordPolicyChoice[],
	available: boolean,
): Field[] {
	const anchor = fields.find((field) => field.field === after);

	return fields.flatMap((field) => {
		if (field.field !== PASSWORD_POLICY_FIELD) return [field];
		if (!available) return [];

		return [
			{
				...field,
				meta: {
					...field.meta,
					interface: 'select-dropdown',
					options: { choices: choices.map(({ id, name }) => ({ text: name, value: id })), allowNone: true },
					width: 'half',
					// Same side of the system divider as the anchor (the anchors are system fields at DR).
					system: anchor?.meta?.system === true,
					group: anchor?.meta?.group ?? null,
					sort: Number(anchor?.meta?.sort ?? 0) + 0.5,
				} as Field['meta'],
			},
		];
	});
}

/** A stored id of a policy that is gone shows empty, not the uuid (select-dropdown shows an unknown value as is). */
export function withoutStalePolicy<T extends Record<string, any> | null>(
	values: T,
	choices: PasswordPolicyChoice[],
): T {
	const id = values?.[PASSWORD_POLICY_FIELD];
	if (!values || id == null || choices.some((choice) => choice.id === id)) return values;
	return { ...values, [PASSWORD_POLICY_FIELD]: null };
}
