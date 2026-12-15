// Spec 041 (D-234, FR-024..FR-031, contracts/web.md "Luồng lưu", research R6, M1): the requests of a type or length
// change, through routes that exist: the indexes of FR-026 go first (DELETE of spec 030, a PATCH /fields of their own for
// the unique and index of the field), then the PATCH of the type. When that fails the deleted indexes are created again;
// after a successful change nothing is (the database keeps the other indexes, M1).
import type { Field, Type } from '@directus/types';
import { type CollectionIndex, useCollectionIndexes } from '../../../../../../composables/use-collection-indexes.ts';
import { notify } from '../../../../../../composables/use-notices.ts';
import { i18n } from '../../../../../../lang/index.ts';
import { useFieldsStore } from '../../../../../../stores/fields.ts';
import type { DeepPartial } from '../store/types.ts';
import { defaultIndexName, type IndexPlan } from './index-plan.ts';

export type TypeChangeFailure = 'refused' | 'not_applied' | 'unknown';

export class TypeChangeError extends Error {
	constructor(
		readonly kind: TypeChangeFailure,
		/** The message of the API or the database, shown as it is (FR-029). */
		readonly detail: string | null,
	) {
		super(detail ?? kind);
	}
}

type ApiError = { errors?: unknown; response?: Response; message?: string };

/** No answer: the request did not reach the API or a proxy gave up waiting (FR-031). */
export function noAnswer(error: unknown): boolean {
	const response = (error as ApiError | null)?.response;
	return !response || response.status === 502 || response.status === 504;
}

export function apiMessage(error: unknown): string {
	const { errors, response, message } = (error ?? {}) as ApiError;
	const first = Array.isArray(errors) ? (errors[0] as { message?: unknown } | undefined)?.message : undefined;
	if (typeof first === 'string' && first) return first;
	if (message) return message;
	return response ? `${response.status} ${response.statusText}`.trim() : String(error);
}

function indexFailed(name: string, error: unknown) {
	notify({
		title: i18n.global.t('type_change_index_failed', { name, error: apiMessage(error) }),
		type: 'error',
		persist: true,
	});
}

export interface TypeChangeRun {
	collection: string;
	field: string;
	body: DeepPartial<Field>;
	plan: IndexPlan;
	/** What the API must answer (FR-028). */
	expected: { type: Type; length: number | null };
}

export async function runTypeChange({ collection, field, body, plan, expected }: TypeChangeRun): Promise<void> {
	const fieldsStore = useFieldsStore();
	const indexes = useCollectionIndexes(collection);
	const deleted: CollectionIndex[] = [];
	let ownDropped = false;

	const flags = (on: boolean) => ({
		...(plan.unique && { is_unique: on }),
		...(plan.indexed && { is_indexed: on }),
	});

	// The type is the old one: every deleted index is created again, one after the other; one that fails does not stop
	// the others and stays on screen until closed (FR-027).
	async function restore() {
		if (ownDropped) {
			try {
				await fieldsStore.updateField(collection, field, { schema: flags(true) });
			} catch (error) {
				if (plan.unique) indexFailed(defaultIndexName('unique', collection, field), error);
				if (plan.indexed) indexFailed(defaultIndexName('index', collection, field), error);
			}
		}

		for (const row of deleted) {
			try {
				await indexes.create({ fields: row.fields, type: row.type, unique: row.unique });
			} catch (error) {
				indexFailed(row.name, error);
			}
		}
	}

	// Without an answer the index may be gone as well, so it counts as dropped: created again, or named when that fails.
	async function drop(request: Promise<unknown>, dropped: () => void) {
		try {
			await request;
			dropped();
		} catch (error) {
			if (noAnswer(error)) dropped();
			throw error;
		}
	}

	try {
		for (const row of plan.indexes) await drop(indexes.remove(row.name), () => deleted.push(row));

		if (plan.unique || plan.indexed) {
			await drop(fieldsStore.updateField(collection, field, { schema: flags(false) }), () => (ownDropped = true));
		}
	} catch (error) {
		await restore();
		throw new TypeChangeError('refused', apiMessage(error));
	}

	try {
		await fieldsStore.updateField(collection, field, body as never);
	} catch (error) {
		// The database may still be changing the table: nothing is created again (FR-031).
		if (noAnswer(error)) throw new TypeChangeError('unknown', null);
		await restore();
		throw new TypeChangeError('refused', apiMessage(error));
	}

	const saved = fieldsStore.getField(collection, field);
	const length = saved?.schema?.max_length;

	if (saved?.type !== expected.type || (expected.type === 'string' && Number(length) !== expected.length)) {
		throw new TypeChangeError('not_applied', null);
	}
}
