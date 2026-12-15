// Spec 041 (D-234, FR-001..FR-008, FR-013, contracts/web.md "Lý do khóa"): whether the Type and Length controls of an
// existing field open, the reason when they do not, and the target types of its original type on this database.
import type { Field, LocalType } from '@directus/types';
import { computed } from 'vue';
import { useEnvironmentSync } from '../../../../../../composables/use-environment-sync.ts';
import { useFieldDetailStore } from '../store/index.ts';
import type { DeepPartial } from '../store/types.ts';
import { isTypeChangeVendor, targetsFor } from './pairs.ts';

/** The first reason that applies, in this order (FR-001..FR-005). */
export type TypeChangeLock =
	| 'api'
	| 'vendor'
	| 'system'
	| 'alias'
	| 'relation'
	| 'primary_key'
	| 'auto_increment'
	| 'generated'
	| 'no_target';

export interface LockInput {
	vendor: string | null;
	collection: string;
	/** The field as it was when the drawer opened. */
	original: DeepPartial<Field> | null | undefined;
	localType: LocalType;
}

export function typeChangeLock({ vendor, collection, original, localType }: LockInput): TypeChangeLock | null {
	if (vendor === null) return 'api';
	if (!isTypeChangeVendor(vendor)) return 'vendor';
	// User fields added to a system collection too (FR-005).
	if (/^(directus|backoffice)_/.test(collection)) return 'system';
	if (!original?.schema || !original.type || original.type === 'alias') return 'alias';
	if (localType !== 'standard') return 'relation';
	if (original.schema.is_primary_key) return 'primary_key';
	if (original.schema.has_auto_increment) return 'auto_increment';
	if (original.schema.is_generated) return 'generated';
	if (targetsFor(vendor, original.type).length === 0) return 'no_target';
	return null;
}

/** The lock, the targets and whether Length opens, for the field of the field detail store. */
export function useTypeChange() {
	const store = useFieldDetailStore();
	const { vendor } = useEnvironmentSync();

	const lock = computed(() =>
		store.editing === '+'
			? null
			: typeChangeLock({
					vendor: vendor.value,
					collection: store.collection ?? '',
					original: store.originalField,
					localType: store.localType,
				}),
	);

	const targets = computed(() =>
		lock.value === null && store.originalField?.type ? targetsFor(vendor.value, store.originalField.type) : [],
	);

	// FR-013: the length of a string field opens with the type, and also when the type has no target.
	const lengthEditable = computed(() => lock.value === null || lock.value === 'no_target');

	return { lock, targets, lengthEditable };
}
