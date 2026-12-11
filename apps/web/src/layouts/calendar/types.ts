// Ported from directus/app/src/layouts/calendar/types.ts
export type LayoutOptions = {
	template?: string;
	startDateField?: string;
	endDateField?: string;
	/** Backoffice (D-233): a `select-color` field that colors the events. */
	colorField?: string;
	firstDay?: number;
	viewInfo?: {
		type: string;
		startDateStr: string;
	};
};
