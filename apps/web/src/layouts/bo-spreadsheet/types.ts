import type { Item, PrimaryKey } from '@directus/types';

/** Changed values by the primary key of the item, then by field. */
export type Edits = Record<string, Record<string, unknown>>;

/** A new row: `key` is a temporary key, `values` what was typed. */
export type NewRow = { key: string; values: Item };

/** Error text by row key, then by field; `ROW` for an error of the row (a required field the grid does not show). */
export type Errors = Record<string, Record<string, string>>;
export const ROW = '$row';

export type Editing = { key: PrimaryKey; field: string; value: unknown; touched: boolean };

export type SaveNotice = { kind: 'failed' | 'unknown'; messages: string[] };
