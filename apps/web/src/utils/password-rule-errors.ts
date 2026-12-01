// Backoffice (spec 035, FR-042, contracts/web.md): the API refuses a password with one FAILED_VALIDATION error per broken
// rule (`type` password_*, `valid` for the counts); each one reads as its line of the checklist (password_rule_*). The DR
// settings regex error keeps `type: regex` and its own text.
import { i18n } from '../lang/index.ts';

/** The text of one password rule error (its `extensions`), or null for any other error. */
export function passwordRuleText(extensions: { type?: unknown; valid?: unknown } | null | undefined): string | null {
	const type = extensions?.type;
	if (typeof type !== 'string' || !type.startsWith('password_')) return null;
	return i18n.global.t(type.replace(/^password_/, 'password_rule_'), { valid: extensions?.valid });
}

/** One text per password rule error of an API error; [] when it has none. */
export function passwordRuleErrors(error: unknown): string[] {
	const errors = (error as { errors?: unknown } | null | undefined)?.errors;
	if (!Array.isArray(errors)) return [];

	return errors
		.map((err: { extensions?: { type?: unknown; valid?: unknown } } | null) => passwordRuleText(err?.extensions))
		.filter((text): text is string => text !== null);
}
