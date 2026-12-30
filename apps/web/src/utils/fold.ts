// Backoffice (spec 033 FR-050, spec 045): text for a search without case and Vietnamese diacritics ("tai len" finds
// "tải lên"), used by the documentation and the Flows page.
export const fold = (text: string): string =>
	text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
