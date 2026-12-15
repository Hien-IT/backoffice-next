// Spec 041 (T026, T040; research R3, R4, R5, R7; FR-014, FR-020, SC-005): the pending change and its PATCH body.
import type { Field } from '@directus/types';
import { describe, expect, test } from 'vitest';
import type { CollectionIndex } from '../../../../../../composables/use-collection-indexes.ts';
import type { DeepPartial } from '../store/types.ts';
import { TYPE_CHANGE_PAIRS } from './pairs.ts';
import { pendingTypeChange, typeChangePayload } from './payload.ts';

const field = (type: string, schema: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) =>
	({ collection: 'articles', field: 'f', type, schema, meta }) as DeepPartial<Field>;

const pending = (
	original: DeepPartial<Field>,
	edited: DeepPartial<Field>,
	vendor: string | null = 'postgres',
	indexes: CollectionIndex[] = [],
) => pendingTypeChange({ original, field: edited, vendor, collection: 'articles', indexes });

describe('pendingTypeChange', () => {
	test('null while the type and the length are the original ones', () => {
		expect(pending(field('string', { max_length: 255 }), field('string', { max_length: '255' }))).toBeNull();
		expect(pending(field('integer'), field('integer'))).toBeNull();
	});

	test('a group 1 or 2 pair has no loss (SC-005)', () => {
		expect(pending(field('integer'), field('bigInteger'))).toMatchObject({ group: 1, loss: null });
		expect(pending(field('string', { max_length: 255 }), field('integer'))).toMatchObject({
			from: 'string',
			to: 'integer',
			lengthFrom: 255,
			lengthTo: null,
			group: 2,
			loss: null,
		});
	});

	test('every group 3 pair has the loss of the table (FR-020)', () => {
		for (const [from, targets] of Object.entries(TYPE_CHANGE_PAIRS.postgres)) {
			for (const target of targets!.filter((t) => t.group === 3)) {
				const edited = field(target.to, target.to === 'string' ? { max_length: 255 } : {});
				expect(pending(field(from), edited)?.loss, `${from} -> ${target.to}`).toBe(target.loss);
			}
		}
	});

	test('length only: shorter is truncate, longer is none (FR-013)', () => {
		const original = field('string', { max_length: 255 });
		expect(pending(original, field('string', { max_length: '100' }))).toMatchObject({
			from: 'string',
			to: 'string',
			lengthFrom: 255,
			lengthTo: 100,
			group: null,
			loss: 'truncate',
		});
		expect(pending(original, field('string', { max_length: 1000 }))).toMatchObject({ loss: null, lengthTo: 1000 });
	});

	test('T065: a decimal length is the whole number the API reads; what is no length keeps the current one', () => {
		const original = field('string', { max_length: 255 });
		expect(pending(original, field('string', { max_length: '12.5' }))).toMatchObject({
			lengthTo: 12,
			loss: 'truncate',
		});
		for (const max_length of ['', '0', '-5', '0.5', null])
			expect(pending(original, field('string', { max_length })), String(max_length)).toBeNull();
	});

	test('T065: a length on a column without one can cut values', () => {
		expect(pending(field('string', { max_length: null }), field('string', { max_length: '100' }))).toMatchObject({
			lengthFrom: null,
			lengthTo: 100,
			loss: 'truncate',
		});
	});

	test('FR-014: a string target shorter than 255 from another type can cut values', () => {
		expect(pending(field('integer'), field('string', { max_length: 10 }))?.loss).toBe('truncate');
		expect(pending(field('integer'), field('string', { max_length: 255 }))?.loss).toBeNull();
	});

	test('the dropped default, interface and display', () => {
		const original = field('string', { default_value: 'x' }, { interface: 'input', display: 'raw' });
		const edited = field('integer', { default_value: null }, { interface: null, display: null });
		expect(pending(original, edited)).toMatchObject({ defaultDropped: 'x', metaDropped: ['interface', 'display'] });

		// Nothing dropped when the original had none, or the admin chose new ones.
		expect(pending(field('string'), field('integer', { default_value: null }))).toMatchObject({
			defaultDropped: undefined,
			metaDropped: [],
		});
		// T068: typed, then cleared: the input gives ''.
		expect(pending(original, field('integer', { default_value: '' }))?.defaultDropped).toBe('x');
		const chosen = field('integer', { default_value: null }, { interface: 'slider', display: 'formatted-value' });
		expect(pending(original, chosen)?.metaDropped).toEqual([]);
	});

	test('the indexes dropped for good are named (FR-026)', () => {
		const trigram = { name: 'articles_f_trgm', fields: ['f'], type: 'trigram', unique: false } as CollectionIndex;
		expect(pending(field('string'), field('integer'), 'postgres', [trigram])?.indexesDropped).toEqual([
			'articles_f_trgm',
		]);
		expect(pending(field('string'), field('text'), 'postgres', [trigram])?.indexesDropped).toEqual([]);
	});
});

describe('typeChangePayload', () => {
	test('type and schema always there (R3); the default sent by the alteration (R4)', () => {
		expect(
			typeChangePayload(
				{ type: 'integer', schema: { default_value: null }, meta: { special: null } } as DeepPartial<Field>,
				field('string', { max_length: 255 }),
			),
		).toEqual({ type: 'integer', schema: { default_value: null }, meta: { special: null } });
	});

	test('length only: the type of the field and the new length as a number', () => {
		expect(typeChangePayload({ schema: { max_length: '100' } } as never, field('string', { max_length: 255 }))).toEqual(
			{
				type: 'string',
				schema: { max_length: 100 },
			},
		);
	});

	test('a string target from another type: 255 or the length of the form', () => {
		expect(typeChangePayload({ type: 'string' } as never, field('integer')).schema).toEqual({ max_length: 255 });
		expect(typeChangePayload({ type: 'string', schema: { max_length: 20 } } as never, field('integer')).schema).toEqual(
			{ max_length: 20 },
		);
		// text to string keeps nothing of the text column.
		expect(typeChangePayload({ type: 'string' } as never, field('text')).schema).toEqual({ max_length: 255 });
	});

	test('decimal and float targets: precision and scale of the form, the original, or 10 and 5', () => {
		expect(typeChangePayload({ type: 'decimal' } as never, field('integer')).schema).toEqual({
			numeric_precision: 10,
			numeric_scale: 5,
		});
		expect(
			typeChangePayload({ type: 'float' } as never, field('decimal', { numeric_precision: 12, numeric_scale: 2 }))
				.schema,
		).toEqual({ numeric_precision: 12, numeric_scale: 2 });
	});

	test('T068: a cleared default is null, a cleared precision or scale the default of the form', () => {
		const schema = { default_value: '', numeric_precision: '', numeric_scale: '' };
		expect(typeChangePayload({ type: 'decimal', schema } as never, field('integer')).schema).toEqual({
			default_value: null,
			numeric_precision: 10,
			numeric_scale: 5,
		});
		// Length only: the default is an ordinary edit of the form, as before.
		expect(
			typeChangePayload({ schema: { max_length: 9, default_value: '' } } as never, field('string')).schema,
		).toEqual({
			max_length: 9,
			default_value: '',
		});
	});

	test('the interface and display null when they do not fit (R5); no extra keys', () => {
		const updates = {
			type: 'boolean',
			schema: { default_value: null },
			meta: { special: ['cast-boolean'], interface: null, options: null, display: null, display_options: null },
		} as DeepPartial<Field>;
		expect(typeChangePayload(updates, field('string'))).toEqual(updates);
	});

	test('cast-timestamp of a timestamp target on SQLite goes through (M7)', () => {
		const updates = { type: 'timestamp', schema: { default_value: null }, meta: { special: ['cast-timestamp'] } };
		expect(typeChangePayload(updates as never, field('date')).meta).toEqual({ special: ['cast-timestamp'] });
	});
});
