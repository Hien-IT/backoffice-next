// Test data of the Spreadsheet layout: bo_content of the fixture set with a number, a boolean and a unique field.
import type { Row, Snapshot } from '../../test-utils/fixtures.ts';
import { loadSnapshot } from '../../test-utils/fixtures.ts';

export const FIELDS = ['title', 'status', 'amount', 'active', 'date_published', 'author'];

export const row = (id: number, values: Row = {}): Row => ({
	id,
	title: `Item ${id}`,
	status: 'draft',
	body: 'Text',
	amount: id * 10,
	active: false,
	code: null,
	date_published: '2026-12-10T08:00:00',
	author: null,
	...values,
});

export const ROWS = [row(1), row(2), row(3)];

type Meta = Record<string, unknown>;

export function spreadsheetSnapshot(rows: Row[] = ROWS, meta: Record<string, Meta> = {}): Snapshot {
	const snapshot = structuredClone(loadSnapshot()) as Snapshot;
	const model = snapshot.fields.find((f) => f.collection === 'bo_content' && f.field === 'sort')!;

	const add = (field: string, type: string, interfaceId: string) =>
		snapshot.fields.push({
			...model,
			field,
			type,
			schema: { ...model.schema!, name: field, data_type: type },
			meta: { ...model.meta!, field, sort: 50, hidden: false, interface: interfaceId, options: null },
		} as Snapshot['fields'][number]);

	add('amount', 'integer', 'input');
	add('active', 'boolean', 'boolean');
	add('code', 'string', 'input');

	for (const field of snapshot.fields) {
		if (field.collection === 'bo_content' && meta[field.field]) Object.assign(field.meta!, meta[field.field]);
	}

	snapshot.items['bo_content'] = rows;
	return snapshot;
}
