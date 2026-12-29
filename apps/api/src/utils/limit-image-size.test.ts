// Backoffice (D-259, spec 007): sharp reads the steps, and the sizes are compared with the images it really makes.
import sharp, { type Metadata, type Sharp } from 'sharp';
import { describe, expect, test } from 'vitest';
import { getImageSizes, limitImageSize, type SharpState } from './limit-image-size.js';

type Steps = unknown[][];

/** As the assets service calls sharp. */
function apply(steps: Steps, input?: Buffer): Sharp & { options: SharpState } {
	const transformer: any = sharp(...(input ? [input] : []));
	if (!steps.some(([method]) => method === 'rotate')) transformer.rotate();
	for (const [method, ...args] of steps) transformer[method as string](...args);
	return transformer;
}

type Source = Pick<Metadata, 'width' | 'height' | 'orientation'>;

const sizes = (steps: Steps, source: Source, trimmed?: Source) => getImageSizes(source, apply(steps).options, trimmed);

const region = (width: number, height: number) => ({ left: 0, top: 0, width, height });
const named = (cases: Steps[]) => cases.map((steps) => [JSON.stringify(steps), steps] as const);

describe('the size of the image sharp makes, for every EXIF orientation', async () => {
	const SOURCE = { width: 60, height: 20 };
	const image = sharp({ create: { ...SOURCE, channels: 3, background: '#fff' } });
	// TIFF: sharp has no shrink-on-load for it, which rounds a size here and there
	const photos = await Promise.all(
		[1, 2, 3, 4, 5, 6, 7, 8].map(async (orientation) => ({
			orientation,
			data: await image.clone().withMetadata({ orientation }).tiff({ compression: 'none' }).toBuffer(),
		})),
	);

	const fits = ['cover', 'contain', 'fill', 'inside', 'outside'];
	const guards = [{}, { withoutEnlargement: true }, { withoutReduction: true }];
	const boxes = [{ width: 90 }, { height: 90 }, { width: 90, height: 90 }, { width: 10, height: 30 }, { width: 10 }];

	const cases: Steps[] = [
		...boxes.flatMap((box) => fits.flatMap((fit) => guards.map((guard) => [['resize', { ...box, fit, ...guard }]]))),
		[['resize', { width: 90, height: 90, position: 'entropy' }]],
		// Only one resize runs, with what the calls before it left behind
		[
			['resize', { width: 5, height: 5, fit: 'outside' }],
			['resize', { height: 90 }],
		],
		// The first extract without a resize before it cuts the source, the last of the others the result
		[
			['resize', {}],
			['extract', region(20, 2)],
			['extract', region(9, 1)],
			['resize', { height: 9 }],
			['extract', region(3, 4)],
			['extend', 5],
		],
		[['extend', { top: 50, left: 3 }], ['extend', { left: 0 }], ['resize', { width: 10 }], ['flip']],
		[['rotate', 90], ['rotate']],
		[
			['rotate', -90],
			['resize', { width: 90 }],
		],
		// `contain` fills the box up after the turn
		[
			['resize', { width: 90, height: 2, fit: 'contain' }],
			['rotate', 90],
		],
		[
			['rotate', 30],
			['resize', { width: 90, height: 40, fit: 'inside' }],
		],
		[
			['resize', { width: 90, height: 4, fit: 'fill' }],
			['rotate', 45],
			['extend', { bottom: 5 }],
		],
		[
			['rotate', 45],
			['extract', region(9, 9)],
			['resize', { width: 90 }],
		],
	];

	test.each(named(cases))('%s', async (_, steps) => {
		for (const { orientation, data } of photos) {
			const made = await sharp(await apply(steps, data).png().toBuffer()).metadata();
			const { width, height, largest } = sizes(steps, { ...SOURCE, orientation });
			// The box of an image turned by a free angle is a pixel larger or smaller here and there
			const tolerance = steps.some(([method, angle]) => method === 'rotate' && Number(angle ?? 0) % 90 !== 0) ? 1 : 0;

			expect(Math.abs(width - made.width), `width, orientation ${orientation}`).toBeLessThanOrEqual(tolerance);
			expect(Math.abs(height - made.height), `height, orientation ${orientation}`).toBeLessThanOrEqual(tolerance);
			expect(largest).toBeGreaterThanOrEqual(width * height);
		}
	});
});

test('what a crop takes off counts only when sharp needs the whole image', () => {
	const logo = { width: 930, height: 200 };
	const cover = ['resize', { width: 4000, height: 4000 }];
	const [crop, whole] = [4000 * 4000, 18600 * 4000];
	const largest = (steps: Steps, source = logo) => sizes(steps, source).largest;

	expect(largest([cover])).toBe(crop);
	// The way of a focal point
	expect(
		largest([
			['resize', 18600, 4000, { fit: 'fill' }],
			['extract', region(4000, 4000)],
		]),
	).toBe(crop);
	// A turn before the resize takes the source, `trim` copies it, and a mirror from left to right needs no copy
	expect(largest([['rotate', 180], cover])).toBe(crop);
	expect(sizes([['trim'], cover, ['flip']], logo, logo).largest).toBe(crop);
	expect(largest([cover, ['flop']])).toBe(crop);

	expect(largest([cover, ['flip']])).toBe(whole);
	expect(largest([cover, ['rotate', 180]])).toBe(whole);

	for (const position of ['entropy', 'attention', 16, 17]) {
		expect(largest([['resize', { width: 4000, height: 4000, position }]])).toBe(whole);
	}

	// Turned by its EXIF orientation: 1 and 2 are not
	const turned = [1, 2, 3, 4].map((orientation) => largest([cover], { ...logo, orientation } as typeof logo));
	expect(turned).toEqual([crop, crop, whole, whole]);
	expect(largest([cover], { width: 200, height: 930, orientation: 6 } as typeof logo)).toBe(whole);

	// The box that `contain` fills up is copied for a free angle
	const box = [
		['resize', { width: 9000, height: 9000, fit: 'contain' }],
		['rotate', 45],
		['extract', region(9, 9)],
	];
	expect(largest(box)).toBe(9000 ** 2);
});

describe('limitImageSize', () => {
	const strip = { width: 6000, height: 6 };

	/** Resolves to whether the source is turned before the resize. */
	const limit = async (steps: Steps, source: Source = { width: 6000, height: 4000 }, input?: Buffer) => {
		const transformer = apply(steps, input);
		await limitImageSize(transformer, source as Metadata, 6000 ** 2);
		return transformer.options.orientBefore;
	};

	const refusal = expect.objectContaining({ code: 'ILLEGAL_ASSET_TRANSFORMATION' });

	const allowed: Steps[] = [
		[],
		[
			['resize', { width: 6000, height: 6000, fit: 'fill' }],
			['rotate', 90],
		],
		[
			['rotate', 180],
			['resize', { width: 5000 }],
		],
		[['rotate'], ['resize', { width: 5000 }]],
		[
			['rotate', 45],
			['resize', { width: 800 }],
		],
		[['toFormat', 'webp', { quality: 80 }], ['blur', 45], ['flip'], ['normalise']],
	];

	test.each(named(allowed))('allows %s', async (_, steps) => expect(await limit(steps)).toBe(false));

	const over32Bits = 2 ** 32;
	const none = { top: 0, bottom: 0, left: 0, right: 0 };

	// What sharp makes of the arguments counts: it takes an array for a name or for an object, and its C++ reads 32 bits
	const refused: Steps[] = [
		[['resize', { width: 60000 }]],
		[['resize', { width: 66000, height: 1, fit: 'fill' }]],
		[['extend', { top: 40000 }]],
		[['resize', { width: 7000, height: 30000, fit: ['fill'] }]],
		[
			['resize', 9000, 10, { fit: 'fill' }],
			['resize', [], 9000],
		],
		[['resize', 9000, 9000, [], { width: 1, height: 1 }]],
		[['resize', JSON.parse('{ "__proto__": { "withoutEnlargement": true }, "width": 9000 }')]],
		[
			['extend', 9000],
			['extend', [], none],
		],
		[
			['resize', 9000, 9000],
			['extract', { ...region(1, 1), top: over32Bits - 1 }],
		],
		[
			['resize', 9000, 9000],
			['extend', { left: over32Bits - 9000 }],
		],
		[
			['resize', { width: 100000, height: 3, fit: 'fill' }],
			['rotate', 45],
		],
		[['rotate', Infinity]],
	];

	test.each(named(refused))('refuses %s', async (_, steps) => {
		await expect(limit(steps)).rejects.toThrowError(refusal);
	});

	const box = { width: 600, height: 600 };

	const refusedForStrip: Steps[] = [
		[['resize', { ...box, position: ['entropy'] }]],
		// The turn copies the source, the crop still looks at all of the enlarged image
		[
			['rotate', 180],
			['resize', { ...box, position: 'attention' }],
		],
		// A multiple of 90 that is 14 in 32 bits turns nothing, so `flip` copies the enlarged image
		[['resize', box], ['rotate', over32Bits + 14], ['flip']],
	];

	test.each(named(refusedForStrip))('refuses %s for a thin image', async (_, steps) => {
		await expect(limit(steps, strip)).rejects.toThrowError(refusal);
	});

	test('refuses a free angle for a source that is longer than its row says', async () => {
		await expect(
			limit(
				[
					['rotate', 45],
					['resize', { width: 9 }],
				],
				{ width: 3e6, height: 10 },
			),
		).rejects.toThrow();
	});

	test('turns a photo before a large crop', async () => {
		// sharp knows the option: an upgrade that renames it fails here
		expect(sharp()).toMatchObject({ options: { orientBefore: false } });
		expect(await limit([['resize', box]], strip)).toBe(false);
		expect(await limit([['resize', box]], { ...strip, orientation: 3 })).toBe(true);
	});

	describe('with trim what is left counts', async () => {
		// A line of 40 x 1 in a picture of 60 x 20; without `lineArt` sharp takes it for noise
		const line = { create: { width: 40, height: 1, channels: 3, background: '#000' } } as const;
		const picture = await sharp({ create: { width: 60, height: 20, channels: 3, background: '#fff' } })
			.composite([{ input: line, left: 5, top: 9 }])
			.png()
			.toBuffer();

		test.each([
			[1, 0],
			[3, 180],
			[6, 270],
		])('orientation %i', async (orientation, turn) => {
			const input = await sharp(picture)
				.rotate(turn)
				.withMetadata({ orientation })
				.tiff({ compression: 'none' })
				.toBuffer();

			const trim = async (...steps: Steps) =>
				limit([['trim', { lineArt: true }], ...steps], await sharp(input).metadata(), input).then(
					() => 'allowed',
					(error) => error.code,
				);

			expect(await trim(['resize', { width: 5000 }])).toBe('allowed');
			expect(await trim(['resize', { width: 5000 }], ['rotate', 90])).toBe('allowed');
			expect(await trim(['resize', { width: 2000, height: 2000 }], ['flip'])).toBe('allowed');

			// 80000 x 2000 before the crop
			for (const options of [{ fit: 'outside' }, { position: 'entropy' }]) {
				const refusal = await trim(['resize', { width: 2000, height: 2000, ...options }]);
				expect(refusal, JSON.stringify(options)).toBe('ILLEGAL_ASSET_TRANSFORMATION');
			}

			// `rotate` with an angle leaves the EXIF orientation out: 5000 x 200000, or 5000 x 125 for the one stored upright
			const upright = await trim(['rotate', 90], ['resize', { width: 5000 }]);
			expect(upright).toBe(orientation === 6 ? 'allowed' : 'ILLEGAL_ASSET_TRANSFORMATION');
		});
	});
});
