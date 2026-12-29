// Backoffice (D-255, spec 011): DR 11 has neither limit.
import { useEnv } from '@backoffice/env';
import { getIntrospectionQuery, parse } from 'graphql';
import { beforeEach, expect, test, vi } from 'vitest';
import { assertDocumentLimits } from './assert-document-limits.js';

vi.mock('@backoffice/env', () => ({ useEnv: vi.fn() }));

const messages = (query: string, operationName?: string) => {
	try {
		assertDocumentLimits(parse(query), operationName);
		return [];
	} catch (error: any) {
		expect(error.code).toBe('GRAPHQL_VALIDATION');
		return error.extensions.errors.map((e: Error) => e.message);
	}
};

beforeEach(() => vi.mocked(useEnv).mockReturnValue({ GRAPHQL_QUERY_TOKEN_LIMIT: 5000 }));

/** `levels` fragments, each one spreading the next twice: 2^levels fields. */
const bomb = (levels: number) =>
	Array.from({ length: levels }, (_, i) => `fragment F${i} on A { a: x { ...F${i + 1} } b: x { ...F${i + 1} } }`).join(
		'\n',
	) + `\nfragment F${levels} on A { id }`;

test('fields are counted with the fragments expanded, in linear time', () => {
	expect(messages(`query { a { ...F0 } } ${bomb(5)}`)).toEqual([]);
	expect(messages(`query { a { ...F0 } } ${bomb(200)}`)).toEqual([
		'The query selects more than 5000 fields with its fragments expanded.',
	]);
	expect(messages(getIntrospectionQuery())).toEqual([]);
});

test('a query too deep for the stack is refused, not a 500', () => {
	const levels = 100; // of one fragment, which the parser takes; 100 fragments spread each other
	const fragment = (i: number) => `fragment D${i} on A { ${'a { '.repeat(levels)}...D${i + 1}${' }'.repeat(levels)} }`;
	const deep = Array.from({ length: 100 }, (_, i) => fragment(i)).join('\n');

	expect(messages(`query { a { ...D0 } } ${deep}\nfragment D100 on A { id }`)).toEqual([
		'The query is nested too deeply.',
	]);
});

test('without a limit in the environment nothing is refused for its size', () => {
	vi.mocked(useEnv).mockReturnValue({});
	expect(messages(`query { a { ...F0 } } ${bomb(200)}`)).toEqual([]);
});

test.each([
	['aliases', 'mutation { a: auth_login { x } b: auth_login { x } }'],
	['an inline fragment', 'mutation { auth_login { x } ... on Mutation { b: auth_login { x } } }'],
	['a fragment spread twice', 'mutation { ...A ...A } fragment A on Mutation { auth_login { x } }'],
	[
		'a nested fragment',
		'mutation { ...A auth_login { x } } fragment A on Mutation { ...B } fragment B on Mutation { b: auth_login { x } }',
	],
])('a sensitive mutation twice through %s is refused', (_label, query) => {
	expect(messages(query)).toEqual(['"auth_login" can only be used once in a request.']);
});

test('one use of each sensitive mutation, other mutations and the operation that does not run are left alone', () => {
	expect(messages('mutation { auth_login { x } users_register }')).toEqual([]);
	expect(messages('mutation { a: utils_random_string b: utils_random_string }')).toEqual([]);
	expect(messages('query { a: auth_login b: auth_login }')).toEqual([]);
	expect(messages('mutation A { ok } mutation B { a: auth_login b: auth_login }', 'A')).toEqual([]);
	expect(messages('mutation A { ok } mutation B { a: auth_login b: auth_login }', 'B')).toHaveLength(1);
});

test('a cycle of fragments and an unknown fragment end; DR rules refuse them', () => {
	expect(messages('mutation { ...A } fragment A on Mutation { ...B } fragment B on Mutation { ...A ...C }')).toEqual(
		[],
	);
});
