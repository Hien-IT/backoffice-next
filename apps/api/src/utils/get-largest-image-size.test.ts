// Backoffice (D-259, spec 007): compared with the images sharp really makes.
import type { Transformation } from '@backoffice/types';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { getLargestImageSize } from './get-largest-image-size.js';

const SOURCE = { width: 60, height: 20 };
const image = await sharp({ create: { ...SOURCE, channels: 3, background: '#fff' } })
	.png()
	.toBuffer();
const turnedImage = await sharp(image).rotate(90).withMetadata({ orientation: 6 }).png().toBuffer();

async function pixels(transforms: unknown[][], buffer = image) {
	const transformer: any = sharp(buffer);
	if (!transforms.some(([method]) => method === 'rotate')) transformer.rotate();
	for (const [method, ...args] of transforms) transformer[method as string](...args);
	const { info } = await transformer.toBuffer({ resolveWithObject: true });
	return info.width * info.height;
}

const region = (width: number, height: number) => ({ left: 0, top: 0, width, height });

describe('never less than the image sharp makes', () => {
	const fits = ['cover', 'contain', 'fill', 'inside', 'outside'];
	const guards = [{}, { withoutEnlargement: true }, { withoutReduction: true }];
	const boxes = [{ width: 90 }, { height: 90 }, { width: 90, height: 90 }, { width: 10, height: 30 }, { width: 10 }];

	const cases: unknown[][][] = [
		...boxes.flatMap((box) => fits.flatMap((fit) => guards.map((guard) => [['resize', { ...box, fit, ...guard }]]))),
		[['resize', 90, 40]],
		[['resize', null, 90]],
		[['resize', 10, 2, { width: 90 }]],
		[['resize', { width: 5 }, 90]],
		[
			['resize', { width: 90, height: 5 }],
			['resize', {}],
		],
		[
			['resize', { width: 5, height: 5, fit: 'outside' }],
			['resize', { height: 90 }],
		],
		[
			['resize', { width: 5, height: 5 }],
			['resize', { height: 90 }],
		],
		[
			['extract', region(60, 2)],
			['resize', { height: 90 }],
		],
		[
			['extract', region(60, 2)],
			['extract', region(2, 2)],
			['resize', { height: 9 }],
		],
		[
			['resize', { width: 90 }],
			['extract', region(9, 9)],
		],
		[['extend', 50]],
		[
			['extend', { top: 50, left: 3 }],
			['resize', { width: 10 }],
		],
		[
			['extend', 50],
			['extend', { top: 1 }],
		],
		[
			['rotate', 90],
			['resize', { width: 90 }],
		],
		[
			['rotate', 0],
			['resize', { width: 90 }],
		],
	];

	test.each(cases.map((transforms) => [JSON.stringify(transforms), transforms] as const))(
		'%s',
		async (_, transforms) => {
			const largest = getLargestImageSize(SOURCE, transforms as unknown as Transformation[]);
			// sharp rounds each side to a whole pixel
			expect(largest * 1.05 + 10).toBeGreaterThanOrEqual(await pixels(transforms));
			expect(largest * 1.05 + 10).toBeGreaterThanOrEqual(await pixels(transforms, turnedImage));
		},
	);
});

test('common requests are not counted larger than they are', () => {
	const largest = (transforms: unknown[][]) =>
		getLargestImageSize({ width: 600, height: 400 }, transforms as unknown as Transformation[]);

	expect(largest([])).toBe(240_000);
	expect(largest([['resize', { width: 300 }]])).toBe(240_000);
	expect(largest([['resize', { width: 1200 }]])).toBe(960_000);
	expect(largest([['resize', { width: 5000, withoutEnlargement: true }]])).toBe(240_000);
	expect(largest([['resize', { width: 5000, height: 5000, fit: 'inside', withoutEnlargement: true }]])).toBe(240_000);
	expect(
		largest([
			['toFormat', 'webp', { quality: 80 }],
			['blur', 45],
		]),
	).toBe(240_000);
	expect(largest([['resize', { width: 'a' }]])).toBe(240_000);
});
