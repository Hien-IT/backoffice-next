import type { Diff } from 'deep-diff';
import { expect, test } from 'vitest';
import { diffKind } from './diff-kind.js';

test.each([
	['a new entity', [{ kind: 'N', rhs: {} }], 'N'],
	['a deleted entity', [{ kind: 'D', lhs: {} }], 'D'],
	['a changed property', [{ kind: 'E', path: ['meta', 'note'], lhs: null, rhs: 'x' }], 'E'],
	['a changed array', [{ kind: 'A', path: ['meta', 'translations'], index: 0, item: { kind: 'N', rhs: {} } }], 'A'],
	['a property only one side has', [{ kind: 'D', path: ['meta', 'bo_show_search'], lhs: null }], 'E'],
	['a property that is added', [{ kind: 'N', path: ['meta', 'translations', 0, 'singular'], rhs: 'x' }], 'E'],
	['a property outside meta', [{ kind: 'D', path: ['schema', 'is_indexed'], lhs: false }], 'E'],
	['no change', [], undefined],
] as [string, Diff<any>[], string | undefined][])('%s', (_name, diff, kind) => {
	expect(diffKind(diff)).toBe(kind);
});
