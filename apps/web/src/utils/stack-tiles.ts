import type { AppTile } from '../components/workspace/BoWorkspaceTile.vue';

/** D-243 (recipe Q-64): the tiles under each other in one column of `columns` cells, in reading order (top to bottom,
 * then left to right), one empty row between two tiles. Heights stay, and `panelWidth` keeps the saved width where it is
 * the smaller one: a meter draws itself by its width and would not fit the height of a wider tile. */
export function stackTiles(tiles: AppTile[], columns: number): AppTile[] {
	let y = 1;

	return [...tiles]
		.sort((a, b) => a.y - b.y || a.x - b.x)
		.map((tile) => {
			const stacked = {
				...tile,
				x: 1,
				y,
				width: columns,
				panelWidth: Math.min(tile.width, columns),
				borderRadius: [true, true, true, true],
			};
			y += tile.height + 1;
			return stacked;
		});
}
