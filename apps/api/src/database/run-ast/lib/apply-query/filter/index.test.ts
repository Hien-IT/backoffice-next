// Ported from DR: api/src/database/run-ast/lib/apply-query/filter/index.test.ts
import { SchemaBuilder } from '@backoffice/schema-builder';
import type { Filter, Permission, SchemaOverview } from '@backoffice/types';
import knex from 'knex';
import { describe, expect, test, vi } from 'vitest';
import { DEFUAULT_PERMISSION } from '../../../../../permissions/utils/default-permission.js';
import { Client_SQLite3 } from '../mock.js';

const { applyFilter } = await import('./index.js');

describe('boolean filter operators', () => {
	const operators = [
		{
			filterOperator: 'null',
			sqlWhereClause: {
				true: '$column is null',
				false: '$column is not null',
			},
		},
		{
			filterOperator: 'empty',
			sqlWhereClause: {
				true: '($column is null or $column = ?)',
				false: '($column is not null and $column != ?)',
			},
		},
	];

	const withReverseOperators = operators.reduce((acc, cur) => {
		const reverse = {
			filterOperator: `n${cur.filterOperator}`,
			sqlWhereClause: {
				true: cur.sqlWhereClause.false,
				false: cur.sqlWhereClause.true,
			},
		};

		acc.push(reverse);
		return acc;
	}, operators);

	const schema = new SchemaBuilder()
		.collection('test', (c) => {
			c.field('id').uuid().primary();
			c.field('text').text();
			c.field('string').string();
			c.field('float').float();
			c.field('integer').integer();
		})
		.build();

	for (const { filterOperator, sqlWhereClause } of withReverseOperators) {
		for (const filterValue of [true, '', false]) {
			test(`${filterOperator} with value ${filterValue}`, async () => {
				const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
				const queryBuilder = db.queryBuilder();

				const rootFilter = {
					_and: [{ text: { [`_${filterOperator}`]: filterValue } }],
				};

				applyFilter(db, schema, queryBuilder, rootFilter, 'test', {}, [], []);

				const rawQuery = queryBuilder.toSQL();

				const expectedSql = sqlWhereClause[filterValue === false ? 'false' : 'true'].replaceAll(
					'$column',
					`"test"."text"`,
				);

				expect(rawQuery.sql).toEqual(`select * where (${expectedSql})`);
			});
		}
	}
});

test(`filter values on bigint fields are correctly passed as such to db query`, async () => {
	const schema = new SchemaBuilder()
		.collection('test', (c) => {
			c.field('id').id();
			c.field('bigInteger').bigInteger();
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	// testing with value greater than Number.MAX_SAFE_INTEGER
	const bigintId = 9007199254740991477n;

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			bigInteger: {
				_eq: bigintId.toString(),
			},
		},
		'test',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where "test"."bigInteger" = ?`);
	expect(rawQuery.bindings).toEqual([bigintId.toString()]);
});

for (const { operator, replacement, sql } of [
	{ operator: '_eq', replacement: '_null', sql: 'null' },
	{ operator: '_neq', replacement: '_nnull', sql: 'not null' },
]) {
	test(`${operator} = null should behave as ${replacement} = true`, async () => {
		const schema = new SchemaBuilder()
			.collection('test', (c) => {
				c.field('id').id();
				c.field('string').string();
			})
			.build();

		const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
		const queryBuilder = db.queryBuilder();

		applyFilter(
			db,
			schema,
			queryBuilder,
			{
				string: {
					[operator]: null,
				},
			},
			'test',
			{},
			[],
			[],
		);

		const rawQuery = queryBuilder.toSQL();

		expect(rawQuery.sql).toEqual(`select * where "test"."string" is ${sql}`);
		expect(rawQuery.bindings).toEqual([]);
	});
}

test(`filtering m2o relation`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('author').m2o('users');
		})
		.collection('users', (c) => {
			c.field('id').id();
			c.field('name').string();
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			author: {
				name: {
					_eq: 'username',
				},
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(
		`select * left join "users" as "qonnj" on "article"."author" = "qonnj"."id" where "qonnj"."name" = ?`,
	);

	expect(rawQuery.bindings).toEqual(['username']);
});

const o2m_schema = new SchemaBuilder()
	.collection('article', (c) => {
		c.field('id').id();
		c.field('links').o2m('links_list', 'article_id');
	})
	.collection('links_list', (c) => {
		c.field('id').id();
		c.field('name').string();
	})
	.build();

test(`filtering o2m relation`, async () => {
	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		o2m_schema,
		queryBuilder,
		{
			links: {
				name: {
					_eq: 2,
				},
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(
		`select * left join "links_list" as "uhmis" on "article"."id" = "uhmis"."article_id" where "uhmis"."name" = ?`,
	);

	expect(rawQuery.bindings).toEqual([2]);
});

for (const quantifier of ['_some', '_none']) {
	test(`filtering o2m relation with ${quantifier}`, async () => {
		const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
		const queryBuilder = db.queryBuilder();

		applyFilter(
			db,
			o2m_schema,
			queryBuilder,
			{
				links: {
					[quantifier]: {
						name: {
							_eq: 2,
						},
					},
				},
			},
			'article',
			{},
			[],
			[],
		);

		const rawQuery = queryBuilder.toSQL();

		if (quantifier === '_none') {
			expect(rawQuery.sql).toEqual(
				`select * left join "links_list" as "vjhrm" on "article"."id" = "vjhrm"."article_id" where "article"."id" not in (select "links_list"."article_id" as "article_id" from "links_list" where "links_list"."article_id" is not null and "links_list"."name" = ?)`,
			);
		} else {
			expect(rawQuery.sql).toEqual(
				`select * left join "links_list" as "dbjyi" on "article"."id" = "dbjyi"."article_id" where "article"."id" in (select "links_list"."article_id" as "article_id" from "links_list" where "links_list"."article_id" is not null and "links_list"."name" = ?)`,
			);
		}

		expect(rawQuery.bindings).toEqual([2]);
	});
}

// D-270: DR skips these filters, so every row matches
describe('several conditions under _some and _none', () => {
	const whereOf = (schema: SchemaOverview, filter: Record<string, any>) => {
		const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
		const queryBuilder = db.queryBuilder();
		applyFilter(db, schema, queryBuilder, filter as Filter, 'article', {}, [], []);
		const { sql, bindings } = queryBuilder.toSQL();
		return { where: sql.split(' where ').slice(1).join(' where '), bindings };
	};

	const links = `select "links_list"."article_id" as "article_id" from "links_list" where "links_list"."article_id" is not null`;
	const conditions = [{ name: { _eq: 'a' } }, { id: { _gt: 1 } }];

	test.each([
		['_some', '_and', 'in', 'and'],
		['_some', '_or', 'in', 'or'],
		['_none', '_and', 'not in', 'and'],
		['_none', '_or', 'not in', 'or'],
	])('%s with %s', (quantifier, logical, sqlQuantifier, sqlLogical) => {
		expect(whereOf(o2m_schema, { links: { [quantifier]: { [logical]: conditions } } })).toEqual({
			where: `"article"."id" ${sqlQuantifier} (${links} and ("links_list"."name" = ? ${sqlLogical} "links_list"."id" > ?))`,
			bindings: ['a', 1],
		});
	});

	// The permission check reads no field from it, so it must not tell whether there are related items
	test.each([{}, { _and: [] }, { _and: [{}, { name: {} }] }])('without a condition it stays ignored: %j', (value) => {
		expect(whereOf(o2m_schema, { links: { _some: value } }).where).toBe('');
	});

	test('below a many-to-one field it is refused like one condition', () => {
		const schema = new SchemaBuilder()
			.collection('article', (c) => {
				c.field('id').id();
				c.field('author').m2o('users');
			})
			.collection('users', (c) => {
				c.field('id').id();
				c.field('links').o2m('links_list', 'user_id');
			})
			.collection('links_list', (c) => {
				c.field('id').id();
				c.field('name').string();
			})
			.build();

		expect(() => whereOf(schema, { author: { links: { _some: { _and: conditions } } } })).toThrow(
			'"_some" can only be used with top level relational alias field',
		);
	});
});

test(`filtering a2o relation`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('header').a2o(['image', 'video']);
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			'header:image': {
				id: {
					_eq: 1,
				},
			},
			'header:video': {
				id: {
					_eq: 2,
				},
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(
		`select * left join "image" as "rdiyb" on "article"."collection" = ? and "article"."header" = CAST("rdiyb"."id" AS CHAR(255)) left join "video" as "jbfbb" on "article"."collection" = ? and "article"."header" = CAST("jbfbb"."id" AS CHAR(255)) where "rdiyb"."id" = ? and "jbfbb"."id" = ?`,
	);

	expect(rawQuery.bindings).toEqual(['image', 'video', 1, 2]);
});

test(`filtering _between`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('created').date();
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			created: {
				_between: ['2024-01-01', '2024-12-31'],
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where "article"."created" between ? and ?`);
	expect(rawQuery.bindings).toEqual(['1704067200000', '1735603200000']);
});

test(`filtering _in`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('title').string();
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			title: {
				_in: ['title1', 'title2'],
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where "article"."title" in (?, ?)`);
	expect(rawQuery.bindings).toEqual(['title1', 'title2']);
});

test(`filtering _contains`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('title').string();
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			title: {
				_contains: 'abc',
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where "article"."title" like ?`);
	expect(rawQuery.bindings).toEqual(['%abc%']);
});

const operator_schema = new SchemaBuilder()
	.collection('article', (c) => {
		c.field('id').id();
		c.field('title').string();
		c.field('likes').integer();
	})
	.build();

test(`filtering _and`, async () => {
	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		operator_schema,
		queryBuilder,
		{
			_and: [
				{
					title: {
						_contains: 'norge er kult',
					},
				},
				{
					likes: {
						_gte: 2000,
					},
				},
			],
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where ("article"."title" like ? and "article"."likes" >= ?)`);
	expect(rawQuery.bindings).toEqual(['%norge er kult%', 2000]);
});

test(`filtering _or`, async () => {
	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		operator_schema,
		queryBuilder,
		{
			_or: [
				{
					title: {
						_contains: 'norge er kult',
					},
				},
				{
					likes: {
						_gte: 2000,
					},
				},
			],
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where ("article"."title" like ? or "article"."likes" >= ?)`);
	expect(rawQuery.bindings).toEqual(['%norge er kult%', 2000]);
});

test(`filtering $FOLLOW against reverse o2m`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('author').m2o('users');
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			'$FOLLOW(article, author)': {
				id: {
					_eq: 1,
				},
			},
		},
		'users',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(
		`select * left join "article" as "caibp" on "users"."id" = "caibp"."author" where "caibp"."id" = ?`,
	);

	expect(rawQuery.bindings).toEqual([1]);
});

test(`filtering on count(links)`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('links').o2m('links', 'article_id');
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			'count(links)': {
				_lt: 5,
			},
		},
		'article',
		{},
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(
		`select * where (select count(*) from "links" as "skupe" where "skupe"."article_id" = "article"."id") < ?`,
	);

	expect(rawQuery.bindings).toEqual([5]);
});

test(`filtering on links with existing alias map`, async () => {
	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('links').o2m('links', 'article_id');
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	const aliasMap = {};

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			links: {
				id: {
					_lt: 5,
				},
			},
		},
		'article',
		aliasMap,
		[],
		[],
	);

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			links: {
				id: {
					_gt: 1,
				},
			},
		},
		'article',
		aliasMap,
		[],
		[],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(aliasMap).toEqual({ links: { alias: 'ythdb', collection: 'links' } });

	expect(rawQuery.sql).toEqual(
		`select * left join "links" as "ythdb" on "article"."id" = "ythdb"."article_id" where "ythdb"."id" < ? and "ythdb"."id" > ?`,
	);

	expect(rawQuery.bindings).toEqual([5, 1]);
});

test(`filter with partial field permissions`, async () => {
	const permission: Permission = {
		...DEFUAULT_PERMISSION,
		action: 'read',
		collection: 'article',
		fields: ['id', 'title'],
	};

	const schema = new SchemaBuilder()
		.collection('article', (c) => {
			c.field('id').id();
			c.field('title').string();
			c.field('text').text();
			c.field('links').o2m('links', 'article_id');
		})
		.build();

	const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
	const queryBuilder = db.queryBuilder();

	const aliasMap = {};

	applyFilter(
		db,
		schema,
		queryBuilder,
		{
			title: {
				_eq: 1,
			},
		},
		'article',
		aliasMap,
		[],
		[permission],
	);

	const rawQuery = queryBuilder.toSQL();

	expect(rawQuery.sql).toEqual(`select * where "article"."title" = ?`);
	expect(rawQuery.bindings).toEqual([1]);
});

// Backoffice (spec 023, FR-005, FR-006): json path keys at the root, through m2o and inside _and/_or.
describe('json path keys (spec 023)', () => {
	const schema = new SchemaBuilder()
		.collection('orders_jp', (c) => {
			c.field('id').id();
			c.field('details').json();
		})
		.collection('payments_jp', (c) => {
			c.field('id').id();
			c.field('data').json();
			c.field('order').m2o('orders_jp');
		})
		.build();

	const sql = (filter: Record<string, unknown>) => {
		const db = vi.mocked(knex.default({ client: Client_SQLite3 }));
		const queryBuilder = db.queryBuilder();
		applyFilter(db, schema, queryBuilder, filter as any, 'payments_jp', {}, [], []);
		return queryBuilder.toSQL();
	};

	test('root key', () => {
		const { sql: text, bindings } = sql({ 'json(data, Amount, number)': { _eq: 6000 } });
		expect(text).toContain(
			`json_type(CASE WHEN json_valid("payments_jp"."data") THEN "payments_jp"."data" END, ?) IN ('integer', 'real')`,
		);
		expect(text).toMatch(/ END = \?$/);
		expect(bindings).toEqual(['$.Amount', '$.Amount', 6000]);
	});

	test('through m2o: join, then the json field of the related collection', () => {
		const { sql: text, bindings } = sql({ order: { 'json(details, a.b, text)': { _starts_with: 'x' } } });
		expect(text).toMatch(
			/^select \* left join "orders_jp" as "(\w+)" on "payments_jp"."order" = "\1"."id" where CASE WHEN json_type\(CASE WHEN json_valid\("\1"."details"\)/,
		);
		expect(bindings).toEqual(['$.a.b', '$.a.b', 'x%']);
	});

	test('_and/_or and [*] through m2o', () => {
		const { sql: text } = sql({
			_or: [
				{ 'json(data, flag, boolean)': { _eq: true } },
				{ _and: [{ order: { 'json(details, items[*].sku, text)': { _eq: 'A' } } }] },
			],
		});

		expect(text).toContain(` or (exists (select 1 from json_each(`);
		expect(text).toContain(`"bo_json_elem"."fullkey" || ?`);
	});

	test('an operator of another type is refused', () => {
		expect(() => sql({ 'json(data, Amount, number)': { _contains: '6' } })).toThrow(
			'"float" field type does not contain the "_contains" filter operator',
		);
	});
});
