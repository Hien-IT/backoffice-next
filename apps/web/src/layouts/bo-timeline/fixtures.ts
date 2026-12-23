// Test data of the Timeline layout: bo_content of the fixture set with a start and an end date, a date and time, and a
// color. The tests run on 2026-12-24.
import type { Row, Snapshot } from '../../test-utils/fixtures.ts';
import { loadSnapshot } from '../../test-utils/fixtures.ts';

export const NOW = new Date(2026, 11, 24, 10);
export const GREEN = '#12b76a'; // raw-color-allowed: test data of a color field

type Values = { start?: string | null; end?: string | null; at?: string | null; tint?: string | null };

export function plan(
	id: number,
	title: string,
	{ start = null, end = null, at = null, tint = null }: Values = {},
): Row {
	return { id, title, date_start: start, date_end: end, at, tint };
}

export const ROWS = [
	plan(1, 'Plan', { start: '2026-12-10', end: '2027-02-10', tint: GREEN, at: '2026-12-10T08:00:00' }),
	plan(2, 'Long', { start: '2025-01-01', end: '2030-01-01' }),
	plan(3, 'Signing', { start: '2027-03-01' }),
	plan(4, 'Reversed', { start: '2027-04-10', end: '2027-04-01' }),
	plan(5, 'Past', { start: '2026-01-01', end: '2026-02-01' }),
	plan(6, 'Undated'),
	plan(7, 'End only', { end: '2027-01-05' }),
	plan(8, 'One day', { start: '2026-12-28', end: '2026-12-28' }),
];

export function timelineSnapshot(rows: Row[] = ROWS): Snapshot {
	const snapshot = structuredClone(loadSnapshot()) as Snapshot;
	const published = snapshot.fields.find((f) => f.collection === 'bo_content' && f.field === 'date_published')!;

	const add = (field: string, type: string, meta: Record<string, unknown> = {}) =>
		snapshot.fields.push({
			...published,
			field,
			type,
			schema: { ...published.schema!, name: field, data_type: type },
			meta: { ...published.meta!, field, sort: 50, ...meta },
		} as Snapshot['fields'][number]);

	add('date_start', 'date');
	add('date_end', 'date');
	add('at', 'dateTime');
	add('tint', 'string', { interface: 'select-color', display: 'color', display_options: null, options: null });
	snapshot.items['bo_content'] = rows;
	return snapshot;
}

export const OPTIONS = { startDateField: 'date_start', endDateField: 'date_end', template: '{{ title }}' };
