// Backoffice (spec 043, recipe Q-62): the period of the time axis: 14 days, 12 weeks, 12 months or 8 quarters.
import {
	addDays,
	addMonths,
	addQuarters,
	addWeeks,
	isValid,
	parseISO,
	startOfDay,
	startOfMonth,
	startOfQuarter,
	startOfWeek,
} from 'date-fns';
import { getDateFNSLocale } from '../../utils/get-date-fns-locale.ts';
import { localizedFormat } from '../../utils/localized-format.ts';
import type { Period, Scale, Tick } from './types.ts';

type Unit = { count: number; add: (date: Date, amount: number) => Date; floor: (date: Date) => Date; format: string };

const UNITS: Record<Scale, Unit> = {
	day: { count: 14, add: addDays, floor: startOfDay, format: 'EEE d' },
	week: {
		count: 12,
		add: addWeeks,
		floor: (date) => {
			const locale = getDateFNSLocale();
			return startOfWeek(date, locale ? { locale } : {});
		},
		format: 'd MMM',
	},
	month: { count: 12, add: addMonths, floor: startOfMonth, format: 'MMM' },
	quarter: { count: 8, add: addQuarters, floor: startOfQuarter, format: 'QQQ yyyy' },
};

/** `viewStart` comes from a preset, so it can be anything; what is not a date shows the period of today. */
export function getPeriod(scale: Scale, viewStart: unknown, now = new Date()): Period {
	const saved = typeof viewStart === 'string' ? parseISO(viewStart) : null;
	const { add, count, floor } = UNITS[scale];
	const start = floor(saved && isValid(saved) ? saved : now);
	return { start, end: add(start, count) };
}

export function shiftPeriod(scale: Scale, { start }: Period, direction: -1 | 1): Date {
	const { add, count } = UNITS[scale];
	return add(start, direction * count);
}

export function getTicks(scale: Scale, { start }: Period): Tick[] {
	const { add, count, format } = UNITS[scale];

	return Array.from({ length: count }, (_, index) => {
		const date = add(start, index);
		return { date, label: localizedFormat(date, format) };
	});
}
