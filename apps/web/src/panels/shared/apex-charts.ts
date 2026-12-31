// Backoffice (spec 018 FR-109, research R1): ApexCharts 4.7.0 (the DR version) loaded on demand, so the chart
// library and its theme overrides stay in a lazy chunk; DR imports it statically in each chart panel.
import type ApexChartsType from 'apexcharts';
import '../../styles/apexcharts.css';

let loader: Promise<typeof ApexChartsType> | null = null;

export function loadApexCharts(): Promise<typeof ApexChartsType> {
	loader ??= import('apexcharts').then((module) => module.default);
	return loader;
}

/**
 * The DR theme variables the chart panels pass to ApexCharts, as the theme-token variables of
 * styles/apexcharts.css (D-108: the default chart color is the brand token).
 */
export const THEME = {
	primary: 'var(--chart-primary)',
	foreground: 'var(--chart-foreground)',
	foregroundSubdued: 'var(--chart-foreground-subdued)',
	borderColor: 'var(--chart-border)',
	borderColorSubdued: 'var(--chart-border-subdued)',
	background: 'var(--chart-background)',
	fontFamily: 'var(--chart-font)',
} as const;

/** The month names of the app language for a date axis (D-276); ApexCharts and DR only have the English ones. */
export function chartLocale(locale: string) {
	// With the day, the form a date has ("1 thg 12"); alone a month reads "Tháng 12"
	const months = (month: 'long' | 'short') => {
		const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month });
		return Array.from(
			{ length: 12 },
			(_, index) => format.formatToParts(new Date(2000, index)).find((part) => part.type === 'month')!.value,
		);
	};

	return {
		locales: [{ name: locale, options: { months: months('long'), shortMonths: months('short') } }],
		defaultLocale: locale,
	};
}

/** Whether the user asked for less motion (charts then render without animation). */
export function prefersReducedMotion(): boolean {
	return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
