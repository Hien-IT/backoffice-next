// Backoffice: a form of directus_policies or directus_users outside its own page (the item popup of a relational field,
// e.g. Policies and Users in Role, and batch edit) follows the rules of that page: the password policy select (spec 035,
// D-218.3) and the user form fields (D-168, D-221.4, spec 034). Both read a probe composable, so call them in a computed.
import type { Field } from '@directus/types';
import { withoutStalePolicy, withPasswordPolicyField } from '../modules/settings/routes/password-policies/field.ts';
import { userFormFields } from '../modules/users/user-form-fields.ts';
import { usePasswordPolicies } from './use-password-policies.ts';
import { useTokensSupport } from './use-tokens.ts';

export function systemFormFields(collection: string, fields: Field[]): Field[] {
	if (collection === 'directus_policies') {
		const { available, items } = usePasswordPolicies();
		return withPasswordPolicyField(fields, 'enforce_tfa', items.value, available.value);
	}

	if (collection === 'directus_users') return userFormFields(fields, useTokensSupport().tokensSupported.value);

	return fields;
}

export function systemFormValues<T extends Record<string, any> | null>(collection: string | null, values: T): T {
	return collection === 'directus_policies' ? withoutStalePolicy(values, usePasswordPolicies().items.value) : values;
}
