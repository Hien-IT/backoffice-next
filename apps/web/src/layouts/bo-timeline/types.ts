import type { Item, PrimaryKey } from '@directus/types';

export const SCALES = ['day', 'week', 'month', 'quarter'] as const;
export type Scale = (typeof SCALES)[number];
export type View = 'chart' | 'table';

export type LayoutOptions = {
	template?: string;
	startDateField?: string;
	endDateField?: string;
	/** A `select-color` field, as in the calendar layout (D-233). */
	colorField?: string;
	scale?: Scale;
	/** Start of the shown period (ISO); without it the period starts at today's day, week, month or quarter. */
	viewStart?: string;
	view?: View;
};

export type TimelineRow = {
	id: PrimaryKey;
	item: Item;
	title: string;
	start: Date;
	/** Null: a milestone at `start` (no end date, or an end that is not after the start). */
	end: Date | null;
	color?: string | undefined;
};

/** The shown period: `end` is the first moment after it. */
export type Period = { start: Date; end: Date };

export type Tick = { date: Date; label: string };
