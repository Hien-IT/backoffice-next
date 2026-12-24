import { expect, test } from 'vitest';
import { stackTiles } from './stack-tiles.ts';

test('one column in reading order, heights kept, one empty row between, input unchanged', () => {
	const tiles = [
		{ id: 'below', x: 1, y: 9, width: 30, height: 6 },
		{ id: 'right', x: 13, y: 1, width: 12, height: 8, borderRadius: [false, true, true, false] },
		{ id: 'left', x: 1, y: 1, width: 12, height: 4 },
	];
	const before = structuredClone(tiles);

	expect(stackTiles(tiles, 18).map(({ id, x, y, width, height }) => [id, x, y, width, height])).toEqual([
		['left', 1, 1, 18, 4],
		['right', 1, 6, 18, 8],
		['below', 1, 15, 18, 6],
	]);
	expect(stackTiles(tiles, 18).map((tile) => tile['panelWidth'])).toEqual([12, 12, 18]);
	expect(stackTiles(tiles, 18)[1]!['borderRadius']).toEqual([true, true, true, true]);
	expect(tiles).toEqual(before);
});
