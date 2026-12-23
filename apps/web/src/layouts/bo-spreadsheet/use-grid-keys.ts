// Backoffice (spec 043, FR-043, research R6.7): the keys of the grid while no cell is edited. The body of the grid is one
// Tab stop: every focus target has `tabindex="-1"` and `data-grid-col`, the current one gets `tabindex="0"`. That is set
// on the DOM, not through the state, so that moving with the arrows draws no row again.
import type { Ref } from 'vue';

const TARGET = '[data-grid-col]';

export function useGridKeys(
	root: Ref<HTMLElement | null>,
	startEdit: (cell: HTMLElement) => boolean,
	/** Typing in the cell edits it, as Enter does. */
	editsOnTyping: (cell: HTMLElement) => boolean,
) {
	const targets = (parent: Element) => [...parent.querySelectorAll<HTMLElement>(TARGET)];
	const currentCell = () => root.value?.querySelector<HTMLElement>(`tbody ${TARGET}[tabindex="0"]`) ?? null;

	function setCurrent(cell: HTMLElement) {
		for (const other of root.value!.querySelectorAll<HTMLElement>(`${TARGET}[tabindex="0"]`)) other.tabIndex = -1;
		cell.tabIndex = 0;
	}

	/** After each render: one Tab stop, and none for the links and buttons a display draws. */
	function syncTabStop() {
		if (!root.value) return;

		for (const inner of root.value.querySelectorAll<HTMLElement>(`td${TARGET} :is(a[href], button)`)) {
			if (!inner.closest('[data-grid-editor]')) inner.tabIndex = -1;
		}

		if (currentCell()) return;
		const first = root.value.querySelector<HTMLElement>(`tbody td${TARGET}`);
		if (first) first.tabIndex = 0;
	}

	function onFocusin(event: FocusEvent) {
		const target = event.target as HTMLElement;
		if (target.matches(`tbody ${TARGET}`)) setCurrent(target);
	}

	function move(cell: HTMLElement, key: string): HTMLElement | undefined {
		const row = cell.closest('tr')!;
		const cells = targets(row);
		const index = cells.indexOf(cell);
		const rtl = getComputedStyle(cell).direction === 'rtl';

		if (key === 'Home') return cells[0];
		if (key === 'End') return cells.at(-1);
		if (key === 'ArrowLeft' || key === 'ArrowRight') return cells[index + ((key === 'ArrowRight') === rtl ? -1 : 1)];

		const next = key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling;
		if (!next) return undefined;
		// A new row has no checkbox and no link: the first or last cell stands in for them.
		const inNext = targets(next);
		return (
			inNext.find((other) => other.dataset['gridCol'] === cell.dataset['gridCol']) ??
			(index === 0 ? inNext[0] : inNext.at(-1))
		);
	}

	/** Capture phase: a checkbox or a menu button in the grid does not act on the arrows itself. */
	function onKeydown(event: KeyboardEvent) {
		const cell = event.target as HTMLElement;
		if (!cell.matches(`tbody ${TARGET}`) || event.ctrlKey || event.metaKey || event.altKey) return;

		if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
			event.preventDefault();
			event.stopPropagation();
			move(cell, event.key)?.focus();
		} else if (cell.tagName === 'TD' && ['Enter', 'F2'].includes(event.key) && startEdit(cell)) {
			event.preventDefault();
			event.stopPropagation();
		} else if (cell.tagName === 'TD' && event.key.length === 1 && editsOnTyping(cell) && startEdit(cell)) {
			// Not prevented: the editor has the focus by the time the browser enters the character.
			event.stopPropagation();
		}
	}

	/** The next or previous cell that can be edited. */
	function nextEditable(cell: HTMLElement, offset: 1 | -1): HTMLElement | undefined {
		const cells = [...root.value!.querySelectorAll<HTMLElement>(`tbody td${TARGET}[aria-readonly="false"]`)];
		return cells[cells.indexOf(cell) + offset];
	}

	return { onKeydown, onFocusin, syncTabStop, currentCell, nextEditable };
}
