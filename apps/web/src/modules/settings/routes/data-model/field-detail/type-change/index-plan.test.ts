// Spec 041 (T046; FR-024..FR-026, research R6, M1, D2): the indexes a type change deletes for good.
import type { Field } from '@directus/types';
import { describe, expect, test } from 'vitest';
import type { CollectionIndex } from '../../../../../../composables/use-collection-indexes.ts';
import type { DeepPartial } from '../store/types.ts';
import { defaultIndexName, indexPlan } from './index-plan.ts';

const field = (type: string, schema: Record<string, unknown> = {}) =>
	({ collection: 'articles', field: 'code', type, schema, meta: {} }) as DeepPartial<Field>;

const row = (name: string, fields: string[], type: 'btree' | 'trigram' = 'btree', unique = false) =>
	({ name, fields, type, unique }) as CollectionIndex;

const composite = row('articles_code_title_index', ['code', 'title']);
const trigram = row('articles_code_trgm', ['code'], 'trigram');
const other = row('articles_title_index', ['title']);
const ALL = [composite, trigram, other];

describe('indexPlan', () => {
	test('branch 1: a change the database can do keeps every index (M1)', () => {
		expect(indexPlan('postgres', 'articles', field('integer', { is_unique: true }), 'bigInteger', [composite])).toEqual(
			{ indexes: [], unique: false, indexed: false, names: [] },
		);
	});

	test('D2: the trigram goes when the target is not string or text, on every vendor', () => {
		expect(indexPlan('postgres', 'articles', field('string'), 'integer', ALL).names).toEqual(['articles_code_trgm']);
		expect(indexPlan('postgres', 'articles', field('string'), 'text', ALL).names).toEqual([]);
		expect(indexPlan('mysql', 'articles', field('string'), 'boolean', ALL).names).toEqual(['articles_code_trgm']);
	});

	test('FR-026: Postgres json, MySQL text and json drop the indexes of the field', () => {
		const original = field('string', { is_unique: true, is_indexed: true });

		expect(indexPlan('postgres', 'articles', original, 'json', ALL)).toEqual({
			indexes: [composite, trigram],
			unique: true,
			indexed: true,
			names: ['articles_code_title_index', 'articles_code_trgm', 'articles_code_unique', 'articles_code_index'],
		});
		expect(indexPlan('mysql', 'articles', original, 'text', [composite]).names).toEqual([
			'articles_code_title_index',
			'articles_code_unique',
		]);
		// Postgres keeps them on text; SQLite indexes any type.
		expect(indexPlan('postgres', 'articles', original, 'text', [composite]).names).toEqual([]);
		expect(indexPlan('sqlite', 'articles', original, 'json', [composite]).names).toEqual([]);
	});

	test('a flag explained by a deleted 030 index is not dropped again', () => {
		const single = row('articles_code_index', ['code']);
		const uniqueRow = row('articles_code_unique', ['code'], 'btree', true);
		const flags = field('string', { is_indexed: true, is_unique: true });

		expect(indexPlan('postgres', 'articles', flags, 'json', [single, uniqueRow])).toMatchObject({
			unique: false,
			indexed: false,
		});
		// MySQL reads a composite index that starts with the column as `is_indexed`.
		expect(indexPlan('mysql', 'articles', field('string', { is_indexed: true }), 'json', [composite])).toMatchObject({
			indexed: false,
		});
		// The unique of a primary key is never dropped.
		expect(
			indexPlan('postgres', 'articles', field('string', { is_unique: true, is_primary_key: true }), 'json', []).unique,
		).toBe(false);
	});

	test('T066: MySQL reads is_indexed from a plain index that starts with the column, no other 030 index explains it', () => {
		const second = row('articles_title_code_index', ['title', 'code']);
		const uniqueRow = row('articles_code_title_unique', ['code', 'title'], 'btree', true);
		const indexed = field('string', { is_indexed: true });

		expect(indexPlan('mysql', 'articles', indexed, 'text', [second, uniqueRow])).toEqual({
			indexes: [second, uniqueRow],
			unique: false,
			indexed: true,
			names: ['articles_title_code_index', 'articles_code_title_unique', 'articles_code_index'],
		});
		expect(indexPlan('mysql', 'articles', indexed, 'text', [second, composite]).indexed).toBe(false);
	});

	test('nothing without a known vendor, or when the type stays (length only, FR-024)', () => {
		expect(indexPlan(null, 'articles', field('string'), 'json', ALL).names).toEqual([]);
		expect(indexPlan('postgres', 'articles', field('string'), 'string', ALL).names).toEqual([]);
	});

	test('defaultIndexName: the /fields name, cut at 60 characters with a hash', () => {
		expect(defaultIndexName('unique', 'Articles-2024', 'Code')).toBe('articles_2024_code_unique');
		const long = defaultIndexName('index', 'a_very_long_collection_name_for_the_index', 'and_a_long_field_name');
		expect(long).toHaveLength(60);
		expect(long).toMatch(/^a_very_long_collection_name_for_the_in.*__[a-z0-9]+_index$/);
	});
});
