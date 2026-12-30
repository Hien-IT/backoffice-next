// Spec 045 (FR-014): the keyword search of the Flows page.
import { describe, expect, test } from 'vitest';
import { searchFlows } from './search-flows.ts';

const ROWS = [
	{ name: 'Báo cáo tuần', description: 'Gửi tồn kho cho Đà Nẵng' },
	{ name: 'Low stock alert', description: null },
	{ name: '100% (done) *', description: '' },
];
const found = (query: string | null) => searchFlows(ROWS, query).map(({ name }) => name);
const ALL = ROWS.map(({ name }) => name);

describe('searchFlows', () => {
	test.each([
		['without diacritics', 'bao cao', ['Báo cáo tuần']],
		['with diacritics and another case', 'BÁO CÁO', ['Báo cáo tuần']],
		['đ as d, in the description', 'da nang', ['Báo cáo tuần']],
		['words in two columns, in any order', 'kho  tuan', ['Báo cáo tuần']],
		['part of a word', 'toc', ['Low stock alert']],
		['every word must match', 'low missing', []],
		['the missing description of a flow is not the text "null"', 'null', []],
		['special characters are text', '% (', ['100% (done) *']],
		['a star is text', '*', ['100% (done) *']],
	])('%s', (_name, query, expected) => {
		expect(found(query)).toEqual(expected);
	});

	test.each([[null], [''], ['   ']])('no keyword (%j) gives every flow', (query) => {
		expect(found(query)).toEqual(ALL);
	});

	test('a word never matches across the name and the description', () => {
		expect(searchFlows([{ name: 'ab', description: 'cd' }], 'bc')).toEqual([]);
	});
});
