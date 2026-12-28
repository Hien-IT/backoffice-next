// Backoffice (D-259, spec 007): DR 11 checks the size of the source image only, so `?width=60000` or
// `transforms=[["extend", 60000]]` could take all the memory of the API.
import type { Transformation } from '@backoffice/types';
import { isObject } from '@backoffice/utils';

type Size = { width: number; height: number };

/**
 * The pixels of the largest image that sharp makes on the way through `transforms`; may be more than the real count,
 * not less. sharp keeps one state for the whole chain: a later resize overrides the earlier one key by key, only the
 * first extract without a resize before it crops the source, and extend always comes last.
 *
 * shortcut: trusts the stored width and height of the file, and `trim` counts as no change (a thin line left by it
 * scales further than this says); there only ASSETS_TRANSFORM_TIMEOUT ends the work.
 */
export function getLargestImageSize(source: Size, transforms: Transformation[]): number {
	// With `rotate` sharp does not apply the EXIF orientation, so the sides of the source may be the other way round
	const turned = transforms.some(([method]) => method === 'rotate');
	const state: Record<string, unknown> = {};
	const pad: Record<string, number> = {};

	let input = source;
	let size = source;
	let largest = source.width * source.height;

	for (const [method, ...args] of transforms as readonly (readonly [string, ...unknown[]])[]) {
		const options = args.find(isObject) ?? {};

		if (method === 'resize') {
			if (!isObject(args[0])) state['width'] = args[0];
			state['height'] = args[1];

			for (const [key, value] of Object.entries(options)) if (value !== null && value !== undefined) state[key] = value;

			size = resize(input, state, turned);
		}

		if (method === 'extract') {
			size = { width: toNumber(options['width']), height: toNumber(options['height']) };
			if (input === source && Object.keys(state).length === 0) input = size;
		}

		if (method === 'extend') {
			for (const side of ['top', 'bottom', 'left', 'right']) {
				pad[side] = toNumber(args[0]) || toNumber(options[side]) || pad[side] || 0;
			}
		}

		const width = size.width + (pad['left'] ?? 0) + (pad['right'] ?? 0);
		const height = size.height + (pad['top'] ?? 0) + (pad['bottom'] ?? 0);

		largest = Math.max(largest, size.width * size.height, width * height);
	}

	return largest;
}

function resize(input: Size, state: Record<string, unknown>, turned: boolean): Size {
	const width = toNumber(state['width']);
	const height = toNumber(state['height']);
	const fit = state['fit'] ?? 'cover';
	const withoutReduction = state['withoutReduction'] === true;
	const withoutEnlargement = state['withoutEnlargement'] === true && !withoutReduction;

	if (!width && !height) return input;

	// One factor for both sides. `cover` makes the image that covers the box first and crops it after that; `contain`
	// fills the box up with a border, also when the image itself is not enlarged
	if (!width || !height || fit === 'cover' || fit === 'outside') {
		const short = Math.min(input.width, input.height);
		let scale = Math.max(width / (turned ? short : input.width), height / (turned ? short : input.height));

		if (withoutEnlargement) scale = Math.min(scale, 1);
		if (withoutReduction) scale = Math.max(scale, 1);

		const scaled = { width: input.width * scale, height: input.height * scale };
		if (fit !== 'contain') return scaled;

		return { width: Math.max(width, scaled.width), height: Math.max(height, scaled.height) };
	}

	if (withoutReduction) return { width: Math.max(width, input.width), height: Math.max(height, input.height) };

	if (withoutEnlargement && fit !== 'contain') {
		return { width: Math.min(width, input.width), height: Math.min(height, input.height) };
	}

	return { width, height };
}

/** sharp refuses everything that is no positive integer, with its own error. */
function toNumber(value: unknown): number {
	return typeof value === 'number' && value > 0 ? value : 0;
}
