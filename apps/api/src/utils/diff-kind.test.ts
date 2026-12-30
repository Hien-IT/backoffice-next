import type { Diff } from 'deep-diff';
import { expect, test } from 'vitest';
import { assertNoTableToFolder, changesTo, diffKind, dropsBackofficeColumn, withoutAbsentMeta } from './diff-kind.js';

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

test('a deleted column of a Backoffice migration comes from an older file, any other one is meant', () => {
	const deleted = [{ kind: 'D', lhs: {} }];
	const drops = (collection: string, field: string, diff: object[] = deleted) =>
		dropsBackofficeColumn({ collection, field, diff } as any);

	expect(drops('directus_users', 'bo_locked_until')).toBe(true);
	expect(drops('directus_settings', 'bo_default_save_action')).toBe(true);
	expect(drops('directus_users', 'bo_locked_until', [{ kind: 'E', path: ['meta', 'note'] }])).toBe(false);
	expect(drops('directus_users', 'nickname')).toBe(false);
	// A field an admin added
	expect(drops('directus_users', 'bo_team')).toBe(false);
	expect(drops('posts', 'bo_locked_until')).toBe(false);
});

test('a table on one side and a folder on the other, wherever the change stands in the list', () => {
	const schema = { name: 'posts' };
	const note = { kind: 'E', path: ['meta', 'note'], lhs: null, rhs: 'x' };

	expect(changesTo([note, { kind: 'D', path: ['schema'], lhs: schema }] as any)).toBe('folder');
	expect(changesTo([{ kind: 'E', path: ['schema'], lhs: schema, rhs: null }] as any)).toBe('folder');
	expect(changesTo([{ kind: 'N', path: ['schema'], rhs: schema }] as any)).toBe('table');
	expect(changesTo([note, { kind: 'N', path: ['schema', 'name'], rhs: 'posts' }] as any)).toBeUndefined();
	expect(changesTo([{ kind: 'D', lhs: { schema } }] as any)).toBeUndefined();

	const snapshotDiff = (diff: object[]) => ({ collections: [{ collection: 'posts', diff }] }) as any;
	expect(() => assertNoTableToFolder(snapshotDiff([{ kind: 'D', path: ['schema'], lhs: schema }]))).toThrow('"posts"');
	expect(() => assertNoTableToFolder(snapshotDiff([note]))).not.toThrow();
});

test('a property the file does not have is no change of the collection', () => {
	const missing = { kind: 'D', path: ['meta', 'bo_show_search'], lhs: null };
	const icon = { kind: 'D', path: ['meta', 'icon'], lhs: 'box' };
	const set = { kind: 'E', path: ['meta', 'bo_show_search'], lhs: null, rhs: false };
	const translation = { kind: 'D', path: ['meta', 'translations', 0, 'singular'], lhs: 'x' };

	expect(withoutAbsentMeta([missing, icon] as any)).toBeUndefined();
	expect(withoutAbsentMeta(undefined)).toBeUndefined();
	expect(withoutAbsentMeta([missing, set, translation] as any)).toEqual([set, translation]);
	expect(withoutAbsentMeta([{ kind: 'D', lhs: {} }] as any)).toHaveLength(1);
});
