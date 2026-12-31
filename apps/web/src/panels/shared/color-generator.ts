// Ported from DR: app/src/panels/pie-chart/color-generator.ts
// Backoffice: `color` (already a dependency, feature 013) instead of chroma-js. D-276: DR darkens step by step down to
// black, so from the third shade on they look the same and vanish on a dark tile. Here the shades share a lightness range
// that keeps 3:1 against the tile (recipe Q-35), and a light one follows a dark one.
import Color from 'color';

/** Lab lightness of the shades on a light and on a dark tile. */
const LIGHT_TILE = { min: 20, max: 60 };
const DARK_TILE = { min: 45, max: 90 };

export function monoThemeGenerator(baseColor: string, length: number, darkTile = false): string[] {
	const [lightness, a, b] = Color(baseColor).lab().array() as [number, number, number];
	const { min, max } = darkTile ? DARK_TILE : LIGHT_TILE;
	const steps = Array.from({ length }, (_, index) => min + ((max - min) * index) / Math.max(length - 1, 1));

	// The base color takes the place of the step nearest to it
	const distances = steps.map((step) => Math.abs(step - lightness));
	steps.splice(distances.indexOf(Math.min(...distances)), 1);

	// Start at the end farthest from the base color, then take one of each half in turn
	if (lightness < (min + max) / 2) steps.reverse();
	const half = Math.ceil(steps.length / 2);
	const alternated = steps.map((_, index) => steps[index % 2 ? half + (index - 1) / 2 : index / 2]!);

	return [baseColor, ...alternated.map((step) => Color.lab(step, a, b).hex().toLowerCase())];
}
