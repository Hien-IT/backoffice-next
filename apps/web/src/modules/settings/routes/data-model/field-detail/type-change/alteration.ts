// Spec 041 (D-234, FR-016..FR-018, contracts/web.md "Form"): what changes with the type of an existing field. The DR
// alteration of the standard local type (store/alterations/standard.ts, a verbatim port) runs first and sets the
// special of the new type; this one runs after it, only for an existing field, so the create form is unchanged (FR-006).
import type { Field, Type } from '@directus/types';
import { cloneDeep, get, isEqual, set, unset } from 'lodash-es';
import { useExtension } from '../../../../../../composables/use-extension.ts';
import { getSpecialForType } from '../../../../../../utils/get-special-for-type.ts';
import type { DeepPartial, HelperFunctions, State, StateUpdates } from '../store/types.ts';

const DECIMALS: Type[] = ['decimal', 'float'];

/** The values a type change sets, and the ones choosing the original type again restores (FR-018). */
const PATHS = [
	'type',
	'schema.default_value',
	'schema.max_length',
	'schema.numeric_precision',
	'schema.numeric_scale',
	'meta.special',
	'meta.interface',
	'meta.options',
	'meta.display',
	'meta.display_options',
];

const value = (original: DeepPartial<Field>, path: string) => cloneDeep(get(original, path) ?? null);

export function applyTypeChange(
	updates: StateUpdates,
	original: DeepPartial<Field>,
	vendor: string | null,
	{ getCurrent }: HelperFunctions,
): void {
	const to = updates.field?.type as Type | undefined;
	if (!to) return;

	if (to === original.type) {
		for (const path of PATHS.slice(1)) set(updates, `field.${path}`, value(original, path));
		return;
	}

	// M7: on SQLite a timestamp column reads back as `timestamp` only with this flag. Sent even when null (a `cast-json`
	// left on a column changed to string reads back as json).
	set(
		updates,
		'field.meta.special',
		vendor === 'sqlite' && to === 'timestamp' ? ['cast-timestamp'] : getSpecialForType(to),
	);
	set(updates, 'field.schema.default_value', null);

	if (to === 'string' && original.type !== 'string') set(updates, 'field.schema.max_length', 255);

	if (DECIMALS.includes(to) && !DECIMALS.includes(original.type as Type)) {
		set(updates, 'field.schema.numeric_precision', 10);
		set(updates, 'field.schema.numeric_scale', 5);
	}

	// The DR alteration leaves an unfitting interface `undefined`, which the PATCH would not send.
	for (const [kind, options] of [
		['interface', 'options'],
		['display', 'display_options'],
	] as const) {
		const name = getCurrent(`field.meta.${kind}`) as string | null | undefined;
		if (!name && !get(original, `meta.${kind}`)) continue;
		if (name && useExtension(kind, name).value?.types.includes(to)) continue;
		set(updates, `field.meta.${kind}`, null);
		set(updates, `field.meta.${options}`, null);
	}
}

/** After the original type is chosen again: drop from the edits the values equal to the original, so no ALTER is sent. */
export function pruneTypeChange(state: State, original: DeepPartial<Field>): void {
	for (const path of PATHS) {
		if (isEqual(get(state.fieldUpdates, path) ?? null, value(original, path))) unset(state.fieldUpdates, path);
	}

	for (const part of ['schema', 'meta'] as const) {
		if (state.fieldUpdates[part] && Object.keys(state.fieldUpdates[part]!).length === 0)
			delete state.fieldUpdates[part];
	}
}
