// Backoffice (spec 045, D-251, FR-014): the keyword search of the Flows page, on the flows already loaded. Every word must
// be in the shown name or the description, without case and Vietnamese diacritics.
import { fold } from '../../../../utils/fold.ts';

export function searchFlows<T extends { name: string; description: string | null }>(
	rows: T[],
	query: string | null,
): T[] {
	const words = fold(query ?? '')
		.split(/\s+/)
		.filter(Boolean);
	if (words.length === 0) return rows;

	return rows.filter(({ name, description }) => {
		const text = fold(`${name}\n${description ?? ''}`);
		return words.every((word) => text.includes(word));
	});
}
