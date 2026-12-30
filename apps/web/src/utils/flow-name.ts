// Backoffice (spec 045, D-251.1; the idea is from DR 12 PR 27472): the name of a flow as the user reads it. A stored name
// `$t:<key>` is the translation of the key in the language of the user, as in field labels. Only for display: requests and
// the flow drawer keep the stored name.
import { translateString } from './translate-object-values.ts';

export function flowName(name: string | null | undefined): string {
	// Not `translate(name)`: its pattern stops at `_`, which the keys made by the translation input have.
	// A bare `$t:` has no translation and would leave the row, title or button without a name.
	return translateString(name) || name || '';
}
