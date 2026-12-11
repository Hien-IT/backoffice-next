// UI invariants (owner 2026-12-11): checks that catch the kinds of UI bugs found by eye on 2026-12-11 without a
// screenshot baseline: a menu or popup cut off by an ancestor or the window, an icon font that is not loaded (the icon
// name shows as text), a window-covering layer you can see the page through, text contrast inside an open layer,
// and a dialog whose height jumps between its tabs. Each check returns problems as short strings.
import axe from 'axe-core';

/** Open layers: dialogs and drawers, menus, listboxes, popovers, Editor.js and TinyMCE menus and dialogs. */
const LAYERS = [
	'[role="dialog"]',
	'[role="alertdialog"]',
	'[role="menu"]',
	'[role="listbox"]',
	'[data-reka-popper-content-wrapper] > *',
	'.ce-popover--opened .ce-popover__container',
	'.tox-menu',
	'.tox-dialog',
].join(', ');

/**
 * Waits for the finite animations of the page (Editor.js fades every block in for 0.3 s, layers fade and grow): axe
 * and the hit tests read the colors and boxes mid-animation otherwise. Infinite ones (spinners) are left running.
 */
export async function animationsDone() {
	const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
	await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
}

const visible = (el: Element) => {
	const rect = el.getBoundingClientRect();
	const style = getComputedStyle(el);
	return rect.width > 4 && rect.height > 4 && style.visibility !== 'hidden' && style.display !== 'none';
};

export const describe = (el: Element) => {
	const label = el.getAttribute('aria-label') ?? el.getAttribute('role') ?? '';
	const cls = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 3).join('.') : '';
	return `<${el.tagName.toLowerCase()}${label ? ` "${label}"` : ''}${cls ? ` .${cls}` : ''}>`;
};

export function openLayers(): HTMLElement[] {
	return [...new Set(document.querySelectorAll<HTMLElement>(LAYERS))].filter(visible);
}

/**
 * A layer is cut off when a point just inside one of its corners (or its centre) hits something that is neither the
 * layer nor a layer opened above it: an ancestor with overflow clipped it, or it reaches out of the window.
 */
export function clippedLayers(layers = openLayers()): string[] {
	const problems: string[] = [];

	for (const layer of layers) {
		const rect = layer.getBoundingClientRect();
		// Edge midpoints: a corner point would fall in the rounded corner, outside the box (it hits what is below).
		const inset = 4;
		const points: [string, number, number][] = [
			['top', rect.left + rect.width / 2, rect.top + inset],
			['bottom', rect.left + rect.width / 2, rect.bottom - inset],
			['start', rect.left + inset, rect.top + rect.height / 2],
			['end', rect.right - inset, rect.top + rect.height / 2],
		];

		for (const [where, x, y] of points) {
			if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
				problems.push(`${describe(layer)} ${where} edge is outside the window`);
				continue;
			}

			const hit = document.elementFromPoint(x, y);
			// Another open layer may cover it (a menu over a dialog), but not the layer it sits in: that one clips it.
			const ok =
				hit &&
				(layer.contains(hit) ||
					layers.some((other) => other !== layer && !other.contains(layer) && other.contains(hit)));
			if (!ok)
				problems.push(`${describe(layer)} ${where} edge is covered or cut off by ${hit ? describe(hit) : 'nothing'}`);
		}
	}

	return problems;
}

const ICON_NAME = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

/**
 * An icon font family that is not loaded draws the ligature name as text (the 'Material Symbols' family of DR, the
 * app ships 'Material Symbols Rounded'); an icon slot that shows a ligature name in a text font is the same bug.
 */
export function iconFontProblems(root: ParentNode = document): string[] {
	const loaded = new Set([...document.fonts].map((face) => face.family.replace(/^["']|["']$/g, '')));
	const problems: string[] = [];

	for (const el of root.querySelectorAll<HTMLElement>('*')) {
		if (!visible(el) || el.closest('svg')) continue;
		const first = getComputedStyle(el)
			.fontFamily.split(',')[0]!
			.trim()
			.replace(/^["']|["']$/g, '');
		const text = el.childElementCount === 0 ? (el.textContent ?? '').trim() : '';

		if (/Material Symbols/i.test(first) && text && !loaded.has(first)) {
			problems.push(`${describe(el)} "${text}" uses the font "${first}", which is not loaded`);
		} else if (
			!/Material Symbols/i.test(first) &&
			text.length > 2 &&
			ICON_NAME.test(text) &&
			text.includes('_') &&
			/icon/i.test(`${el.className} ${el.parentElement?.className ?? ''}`)
		) {
			problems.push(`${describe(el)} shows the icon name "${text}" as text (font "${first}")`);
		}
	}

	return problems;
}

/** A fixed layer that covers the window and holds content must hide the page under it (overlays have no content). */
export function seeThroughLayers(): string[] {
	const problems: string[] = [];

	for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
		if (el.childElementCount === 0) continue;
		const rect = el.getBoundingClientRect();
		if (rect.width < innerWidth * 0.95 || rect.height < innerHeight * 0.95) continue;
		const style = getComputedStyle(el);
		if (style.position !== 'fixed' || style.pointerEvents === 'none' || !visible(el)) continue;

		const alpha = style.backgroundColor.match(/rgba?\([^)]*?,\s*([\d.]+)\)$/)?.[1];
		const transparent = style.backgroundColor === 'transparent' || (alpha !== undefined && Number(alpha) < 1);
		// Wrappers that only position a smaller box (flex centring of a dialog) are not what the user sees.
		const box = el.firstElementChild!.getBoundingClientRect();
		const wrapper = el.childElementCount === 1 && (box.width < rect.width * 0.95 || box.height < rect.height * 0.95);
		if (transparent && !wrapper) problems.push(`${describe(el)} covers the window with a see-through background`);
	}

	return problems;
}

/** Serious and critical axe color-contrast results inside `layers` (the open ones by default), minus inline data colors (Q-C). */
export async function layerContrast(layers: Element[] = openLayers()): Promise<string[]> {
	if (!layers.length) return [];
	const results = await axe.run(
		{ include: layers },
		{
			runOnly: { type: 'rule', values: ['color-contrast'] },
		},
	);

	return results.violations
		.filter((v) => v.impact === 'serious' || v.impact === 'critical')
		.flatMap((v) =>
			v.nodes
				.filter((n) => {
					const el = document.querySelector(String(n.target[0]));
					for (let node = el; node && node !== document.body; node = node.parentElement) {
						if (/(^|;)\s*(color|background(-color)?)\s*:/.test(node.getAttribute('style') ?? '')) return false;
					}
					return true;
				})
				.map((n) => `color-contrast: ${n.target.join(' ')} ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`),
		);
}

/** A dialog with tabs keeps one height: choosing a tab must not resize it (D-226, permission detail). */
export async function tabHeightJumps(click: (el: HTMLElement) => Promise<void>, wait: () => Promise<void>) {
	const problems: string[] = [];

	for (const dialog of openLayers().filter((layer) => layer.matches('[role="dialog"]'))) {
		const tabs = [...dialog.querySelectorAll<HTMLElement>('[role="tab"]')];
		if (tabs.length < 2) continue;
		const heights: string[] = [];

		for (const tab of tabs) {
			await click(tab);
			await wait();
			heights.push(`${(tab.textContent ?? '').trim()}=${Math.round(dialog.getBoundingClientRect().height)}`);
		}

		if (new Set(heights.map((h) => h.split('=')[1])).size > 1)
			problems.push(`${describe(dialog)} changes height between tabs: ${heights.join(', ')}`);
	}

	return problems;
}
