// Ported from DR: api/src/utils/sanitize-query.test.ts
import { useEnv } from '@backoffice/env';
import { InvalidQueryError } from '@backoffice/errors';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchDynamicVariableData } from '../permissions/utils/fetch-dynamic-variable-data.js';
import { sanitizeQuery } from './sanitize-query.js';

// This is required because logger uses global env which is imported before the tests run. Can be
// reduce to just mock the file when logger is also using useLogger everywhere @TODO
vi.mock('@backoffice/env', () => ({ useEnv: vi.fn().mockReturnValue({}) }));

vi.mock('../database/index.js');
vi.mock('../database/helpers/index.js');
vi.mock('../permissions/lib/fetch-policies.js');
vi.mock('../permissions/utils/fetch-dynamic-variable-data.js');

beforeEach(() => {
	vi.mocked(useEnv).mockReturnValue({});
});

afterEach(() => {
	vi.clearAllMocks();
});

describe('limit', () => {
	test.each([-1, 0, 100])('should accept number %i', async (limit) => {
		const sanitizedQuery = await sanitizeQuery({ limit }, null as any);

		expect(sanitizedQuery.limit).toBe(limit);
	});

	test('should accept string 1', async () => {
		const limit = '1';

		const sanitizedQuery = await sanitizeQuery({ limit }, null as any);

		expect(sanitizedQuery.limit).toBe(1);
	});
});

describe('max limit', () => {
	test('should replace -1', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: 100 });

		const sanitizedQuery = await sanitizeQuery({ limit: -1 }, null as any);

		expect(sanitizedQuery.limit).toBe(100);
	});

	test.each([1, 25, 150])('should accept number %i', async (limit) => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: 100 });

		const sanitizedQuery = await sanitizeQuery({ limit }, null as any);

		expect(sanitizedQuery.limit).toBe(limit);
	});

	test('should apply max if no limit passed in request', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_DEFAULT: 100, QUERY_LIMIT_MAX: 1000 });

		const sanitizedQuery = await sanitizeQuery({}, null as any);

		expect(sanitizedQuery.limit).toBe(100);
	});

	test('should apply lower value if no limit passed in request', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: 100, QUERY_LIMIT_DEFAULT: 25 });

		const sanitizedQuery = await sanitizeQuery({}, null as any);

		expect(sanitizedQuery.limit).toBe(25);
	});

	test('should apply limit from request if no max defined', async () => {
		const sanitizedQuery = await sanitizeQuery({ limit: 150 }, null as any);

		expect(sanitizedQuery.limit).toBe(150);
	});

	test('should apply limit from request if max is unlimited', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_MAX: -1 });

		const sanitizedQuery = await sanitizeQuery({ limit: 150 }, null as any);

		expect(sanitizedQuery.limit).toBe(150);
	});
});

describe('fields', () => {
	test.each([undefined, '', null])('should return undefined for  %s', async (value) => {
		const sanitizedQuery = await sanitizeQuery({ fields: value }, null as any);

		expect(sanitizedQuery.fields).toBeUndefined();
	});

	test('should accept valid value', async () => {
		const fields = ['field_a', 'field_b'];

		const sanitizedQuery = await sanitizeQuery({ fields }, null as any);

		expect(sanitizedQuery.fields).toEqual(['field_a', 'field_b']);
	});

	test('should split as csv when it is a string', async () => {
		const fields = 'field_a,field_b';

		const sanitizedQuery = await sanitizeQuery({ fields }, null as any);

		expect(sanitizedQuery.fields).toEqual(['field_a', 'field_b']);
	});

	test('should split as nested csv when it is an array', async () => {
		const fields = ['field_a,field_b', 'field_c'];

		const sanitizedQuery = await sanitizeQuery({ fields }, null as any);

		expect(sanitizedQuery.fields).toEqual(['field_a', 'field_b', 'field_c']);
	});

	test.each([{}, 123])('should throw error for %s input', async (fields) => {
		await expect(sanitizeQuery({ fields }, null as any)).rejects.toThrowError(InvalidQueryError);
	});

	test.each([
		{ value: ['   field_a   '], type: 'array' },
		{ value: '   field_a   ', type: 'string' },
	])('should trim fields for $type', async ({ value: fields }) => {
		const sanitizedQuery = await sanitizeQuery({ fields }, null as any);

		expect(sanitizedQuery.fields).toEqual(['field_a']);
	});
});

describe('group', () => {
	test('should accept valid value', async () => {
		const groupBy = ['group_a', 'group_b'];

		const sanitizedQuery = await sanitizeQuery({ groupBy }, null as any);

		expect(sanitizedQuery.group).toEqual(['group_a', 'group_b']);
	});

	test('should split as csv when it is a string', async () => {
		const groupBy = 'group_a,group_b';

		const sanitizedQuery = await sanitizeQuery({ groupBy }, null as any);

		expect(sanitizedQuery.group).toEqual(['group_a', 'group_b']);
	});

	test('should split as nested csv when it is an array', async () => {
		const groupBy = ['group_a,group_b', 'group_c'];

		const sanitizedQuery = await sanitizeQuery({ groupBy }, null as any);

		expect(sanitizedQuery.group).toEqual(['group_a', 'group_b', 'group_c']);
	});

	test('should trim', async () => {
		const groupBy = ['   group_a   '];

		const sanitizedQuery = await sanitizeQuery({ groupBy }, null as any);

		expect(sanitizedQuery.group).toEqual(['group_a']);
	});
});

describe('aggregate', () => {
	test('should accept valid value', async () => {
		const aggregate = { count: '*' };

		const sanitizedQuery = await sanitizeQuery({ aggregate }, null as any);

		expect(sanitizedQuery.aggregate).toEqual({ count: ['*'] });
	});

	test('should parse as json when it is a string', async () => {
		const aggregate = '{ "count": "*" }';

		const sanitizedQuery = await sanitizeQuery({ aggregate }, null as any);

		expect(sanitizedQuery.aggregate).toEqual({ count: ['*'] });
	});
});

describe('sort', () => {
	test('should accept valid value', async () => {
		const sort = ['field_a', 'field_b'];

		const sanitizedQuery = await sanitizeQuery({ sort }, null as any);

		expect(sanitizedQuery.sort).toEqual(['field_a', 'field_b']);
	});

	test('should split as csv when it is a string', async () => {
		const sort = 'field_a,field_b';

		const sanitizedQuery = await sanitizeQuery({ sort }, null as any);

		expect(sanitizedQuery.sort).toEqual(['field_a', 'field_b']);
	});

	test('should trim csv array results', async () => {
		const sort = 'field_a, field_b';

		const sanitizedQuery = await sanitizeQuery({ sort }, null as any);

		expect(sanitizedQuery.sort).toEqual(['field_a', 'field_b']);
	});
});

describe('filter', () => {
	test('should accept valid filter', async () => {
		const filter = { field_a: { _eq: 'test' } };

		const sanitizedQuery = await sanitizeQuery({ filter }, null as any);

		expect(sanitizedQuery.filter).toEqual({ field_a: { _eq: 'test' } });
	});

	test('should throw error on invalid filter', async () => {
		const filter = { field_a: null };

		await expect(async () => await sanitizeQuery({ filter }, null as any)).rejects.toThrowError(
			'Invalid query. Invalid filter object.',
		);
	});

	test('should parse as json when it is a string', async () => {
		const filter = '{ "field_a": { "_eq": "test" } }';

		const sanitizedQuery = await sanitizeQuery({ filter }, null as any);

		expect(sanitizedQuery.filter).toEqual({ field_a: { _eq: 'test' } });
	});

	test('should throw error on invalid json', async () => {
		const filter = '{ "field_a": }';

		await expect(async () => await sanitizeQuery({ filter }, null as any)).rejects.toThrowError(
			'Invalid query. Invalid JSON for filter object.',
		);
	});

	test('should process dynamic variables', async () => {
		const filter = { field_a: { _eq: '$CURRENT_USER.something' } };

		vi.mocked(fetchDynamicVariableData).mockResolvedValue({ $CURRENT_USER: { something: 'test' } });

		const sanitizedQuery = await sanitizeQuery({ filter }, null as any, {} as any);

		expect(sanitizedQuery.filter).toEqual({ field_a: { _eq: 'test' } });
	});

	// Backoffice (D-247, DR 12 PR 28521)
	test('refuses more than 50 nested fields before parsing, logical operators do not count', async () => {
		const nest = (levels: number, filter: any, wrap: (inner: any) => any): any =>
			levels === 0 ? filter : nest(levels - 1, wrap(filter), wrap);

		const fields = (levels: number) => nest(levels, { _eq: 1 }, (inner) => ({ a: inner }));

		await expect(sanitizeQuery({ filter: fields(51) }, null as any)).rejects.toThrowError(
			'Invalid query. Max relational depth exceeded.',
		);
		await expect(sanitizeQuery({ filter: fields(50) }, null as any)).resolves.toEqual({ filter: fields(50) });

		const logical = nest(60, fields(1), (inner) => ({ _and: [inner] }));
		await expect(sanitizeQuery({ filter: logical }, null as any)).resolves.toBeDefined();
	});

	test('refuses a dynamic variable path deeper than MAX_RELATIONAL_DEPTH', async () => {
		vi.mocked(useEnv).mockReturnValue({ MAX_RELATIONAL_DEPTH: 3 });
		vi.mocked(fetchDynamicVariableData).mockResolvedValue({});
		const filter = (path: string) => ({ field_a: { _eq: `$CURRENT_USER.${path}` } });

		await expect(sanitizeQuery({ filter: filter('a.b.c.d') }, null as any, {} as any)).rejects.toThrowError(
			'Invalid query. Max relational depth exceeded.',
		);
		await expect(sanitizeQuery({ filter: filter('a.b.c') }, null as any, {} as any)).resolves.toBeDefined();
	});
});

describe('offset', () => {
	test('should accept number 1', async () => {
		const offset = 1;

		const sanitizedQuery = await sanitizeQuery({ offset }, null as any);

		expect(sanitizedQuery.offset).toBe(1);
	});

	test('should accept string 1', async () => {
		const offset = '1';

		const sanitizedQuery = await sanitizeQuery({ offset }, null as any);

		expect(sanitizedQuery.offset).toBe(1);
	});

	test('should accept zero #18370', async () => {
		const offset = 0;

		const sanitizedQuery = await sanitizeQuery({ offset }, null as any);

		expect(sanitizedQuery.offset).toBe(0);
	});

	test('should accept string zero #18370', async () => {
		const offset = '0';

		const sanitizedQuery = await sanitizeQuery({ offset }, null as any);

		expect(sanitizedQuery.offset).toBe(0);
	});
});

describe('page', () => {
	test('should accept number 1', async () => {
		const page = 1;

		const sanitizedQuery = await sanitizeQuery({ page }, null as any);

		expect(sanitizedQuery.page).toBe(1);
	});

	test('should accept string 1', async () => {
		const page = '1';

		const sanitizedQuery = await sanitizeQuery({ page }, null as any);

		expect(sanitizedQuery.page).toBe(1);
	});

	test('should ignore zero', async () => {
		const page = 0;

		const sanitizedQuery = await sanitizeQuery({ page }, null as any);

		expect(sanitizedQuery.page).toBeUndefined();
	});
});

describe('meta', () => {
	test.each([
		{ input: '*', expected: ['total_count', 'filter_count'] },
		{ input: 'total_count', expected: ['total_count'] },
		{ input: 'total_count,filter_count', expected: ['total_count', 'filter_count'] },
		{ input: ['total_count', 'filter_count'], expected: ['total_count', 'filter_count'] },
	])('should accept $input', async ({ input, expected }) => {
		const sanitizedQuery = (await sanitizeQuery({ meta: input }, null as any)) as any;

		expect(sanitizedQuery.meta).toEqual(expected);
	});
});

describe('search', () => {
	test('should accept valid value', async () => {
		const search = 'test';

		const sanitizedQuery = await sanitizeQuery({ search }, null as any);

		expect(sanitizedQuery.search).toBe('test');
	});

	test('should ignore non-string', async () => {
		const search = ['test'];

		const sanitizedQuery = await sanitizeQuery({ search }, null as any);

		expect(sanitizedQuery.search).toBeUndefined();
	});

	test('should trim leading and trailing spaces', async () => {
		const sanitizedQuery = await sanitizeQuery({ search: '  glaglagla !  ' }, null as any);

		expect(sanitizedQuery.search).toBe('glaglagla !');
	});

	test('should still allow for a whitespace-only search', async () => {
		const sanitizedQuery = await sanitizeQuery({ search: '   ' }, null as any);

		expect(sanitizedQuery.search).toBe('   ');
	});
});

describe('export', () => {
	test('should accept valid value', async () => {
		const format = 'json';

		const sanitizedQuery = await sanitizeQuery({ export: format }, null as any);

		expect(sanitizedQuery.export).toBe('json');
	});
});

describe('deep', () => {
	test('should accept valid value', async () => {
		const deep = { deep: { relational_field: { _sort: ['name'] } } };

		const sanitizedQuery = await sanitizeQuery({ deep }, null as any);

		expect(sanitizedQuery.deep).toEqual({ deep: { relational_field: { _sort: ['name'] } } });
	});

	test('should parse as json when it is a string', async () => {
		const deep = { deep: { relational_field: { _sort: ['name'] } } };

		const sanitizedQuery = await sanitizeQuery({ deep }, null as any);

		expect(sanitizedQuery.deep).toEqual({ deep: { relational_field: { _sort: ['name'] } } });
	});

	test('should ignore non-underscore-prefixed queries', async () => {
		const deep = { deep: { relational_field_a: { _sort: ['name'] }, relational_field_b: { sort: ['name'] } } };

		const sanitizedQuery = await sanitizeQuery({ deep }, null as any);

		expect(sanitizedQuery.deep).toEqual({ deep: { relational_field_a: { _sort: ['name'] } } });
	});

	test('should work in combination with query limit', async () => {
		vi.mocked(useEnv).mockReturnValue({ QUERY_LIMIT_DEFAULT: 100, QUERY_LIMIT_MAX: 1000 });

		const deep = { deep: { relational_field_a: { _sort: ['name'] } } };

		const sanitizedQuery = await sanitizeQuery({ deep }, null as any);

		expect(sanitizedQuery.deep).toEqual({ deep: { relational_field_a: { _limit: 100, _sort: ['name'] } } });
	});

	// DR 12 PR 27992: lodash `set` wrote this path onto Object.prototype.toString for the whole process
	test('keeps relation keys named after built-in members on the result', async () => {
		const deep = { hasOwnProperty: { apply: { _sort: ['id'] } } };
		const { deep: result } = await sanitizeQuery({ deep: JSON.stringify(deep) }, null as any);

		expect(result).toEqual(deep);
		expect(Object.hasOwn(Object.prototype.hasOwnProperty, 'apply')).toBe(false);
	});
});

describe('alias', () => {
	test('should accept valid value', async () => {
		const alias = { field_a: 'testField' };

		const sanitizedQuery = await sanitizeQuery({ alias }, null as any);

		expect(sanitizedQuery.alias).toEqual({ field_a: 'testField' });
	});

	test('should parse as json when it is a string', async () => {
		const alias = '{ "field_a": "testField" }';

		const sanitizedQuery = await sanitizeQuery({ alias }, null as any);

		expect(sanitizedQuery.alias).toEqual({ field_a: 'testField' });
	});
});
