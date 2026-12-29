// Backoffice (D-259, spec 007): DR 11 checks the size of the source image only, so `?width=60000` or
// `transforms=[["extend", 60000]]` could take all the memory of the API.
import { IllegalAssetTransformationError } from '@backoffice/errors';
import type { Metadata, Sharp } from 'sharp';
import { getSharpInstance } from '../services/files/lib/get-sharp-instance.js';

/** The longest side of a transformed image: the limit of JPEG. A very wide one takes far more memory per pixel. */
const MAX_SIDE = 65500;

/** What sharp keeps of the steps it was given. Private to sharp 0.34: the tests fail when an upgrade changes it. */
export interface SharpState {
	input: { autoOrient?: boolean };
	orientBefore: boolean;
	rotateBefore: boolean;
	/** A multiple of 90, else it is `rotationAngle` */
	angle: number;
	rotationAngle: number;
	flip: boolean;
	flop: boolean;
	rotationBackground: unknown;
	trimThreshold: number;
	trimBackground: unknown;
	trimLineArt: boolean;
	timeoutSeconds: number;
	topOffsetPre: number;
	widthPre: number;
	heightPre: number;
	width: number;
	height: number;
	canvas: 'crop' | 'embed' | 'ignore_aspect' | 'max' | 'min';
	position: number;
	withoutEnlargement: boolean;
	withoutReduction: boolean;
	topOffsetPost: number;
	widthPost: number;
	heightPost: number;
	extendTop: number;
	extendBottom: number;
	extendLeft: number;
	extendRight: number;
}

type Size = Pick<Metadata, 'width' | 'height'>;

const stateOf = (transformer: Sharp) => (transformer as unknown as { options: SharpState }).options;

/** Refuses the steps `transformer` was given when an image it makes of `source` has more than `maxPixels`. */
export async function limitImageSize(transformer: Sharp, source: Metadata, maxPixels: number): Promise<void> {
	const state = stateOf(transformer);
	const trimmed = state.trimThreshold >= 0 ? await measureTrim(state) : undefined;

	const fits = () => {
		const { largest, width, height } = getImageSizes(source, state, trimmed);
		return largest <= maxPixels && width <= MAX_SIDE && height <= MAX_SIDE;
	};

	if (fits()) return;

	// sharp turns a photo by its EXIF orientation after the resize, and keeps the whole image for it, also what a crop
	// takes off. It can turn the source instead.
	if (!trimmed) state.orientBefore = true;
	if (trimmed || !fits()) throw new IllegalAssetTransformationError({ invalidTransformations: ['width', 'height'] });
}

/** What `trim` leaves of the source, only sharp knows it: the same steps up to the trim, on the file it holds already. */
async function measureTrim(state: SharpState): Promise<Size> {
	const probe = getSharpInstance();
	const { flip, flop, angle, rotationAngle, rotationBackground, orientBefore, rotateBefore } = state;
	const { input, trimThreshold, trimBackground, trimLineArt, timeoutSeconds } = state;

	Object.assign(stateOf(probe), {
		...{ trimThreshold, trimBackground, trimLineArt, timeoutSeconds, orientBefore },
		...(rotateBefore && { rotateBefore, flip, flop, angle, rotationAngle, rotationBackground }),
		// Else it is turned after the resize
		input: { ...input, autoOrient: input.autoOrient && (orientBefore || turnsBefore(state)) },
	});

	const { info } = await probe.jpeg().toBuffer({ resolveWithObject: true });
	return info;
}

/** The turn by 90, 180 or 270 degrees; there is none when the 32 bits hold another number. */
function rightAngle({ angle }: SharpState): number {
	return (angle | 0) % 90 === 0 ? (angle | 0) % 360 : 0;
}

function turnsBefore(state: SharpState): boolean {
	return state.rotateBefore && (rightAngle(state) !== 0 || state.rotationAngle !== 0 || state.flip || state.flop);
}

/**
 * The size of the result and the pixels of the largest image sharp makes whole, in the order of its C++ source
 * (pipeline.cc), which reads a number as 32 bits. sharp reads the image row by row until a step needs all of it; it
 * copies that one to memory (240 million pixels took 930 MB), and the later steps read the copy. A copy of the source
 * itself is left out, and one turned by a free angle counts half: the largest source has twice its pixels then.
 */
export function getImageSizes(source: Size & Pick<Metadata, 'orientation'>, state: SharpState, trimmed?: Size) {
	let { width, height } = source;
	// From 3 on it turns the picture, from 5 on by 90 or 270 degrees
	let orientation = state.input.autoOrient ? (source.orientation ?? 1) : 1;
	let angle = rightAngle(state);
	let { rotationAngle, flip } = state;
	let isCopied = false;
	let largest = 0;

	const copy = () => {
		if (!isCopied) largest = Math.max(largest, width * height);
		isCopied = true;
	};

	if ((turnsBefore(state) || state.orientBefore) && orientation >= 3) {
		if (orientation >= 5) [width, height] = [height, width];
		orientation = 1;
		isCopied = true;
	}

	if (turnsBefore(state)) {
		[width, height] = turn(...turn(width, height, angle), rotationAngle);
		if (rotationAngle !== 0) largest = (width * height) / 2;
		isCopied ||= angle !== 0 || rotationAngle !== 0 || flip;
		angle = rotationAngle = 0;
		flip = false;
	}

	if (trimmed) {
		({ width, height } = trimmed);
		isCopied = true;
	}

	if ((state.topOffsetPre | 0) !== -1) [width, height] = [state.widthPre | 0, state.heightPre | 0];

	[width, height] = resize(width, height, state, orientation >= 5);

	if (orientation >= 3 || flip || angle !== 0) copy();
	if (orientation >= 5) [width, height] = [height, width];
	[width, height] = turn(width, height, angle);

	const boxWidth = (state.width | 0) > 0 ? state.width | 0 : width;
	const boxHeight = (state.height | 0) > 0 ? state.height | 0 : height;

	if (width !== boxWidth || height !== boxHeight) {
		if (state.canvas === 'embed') [width, height] = [Math.max(width, boxWidth), Math.max(height, boxHeight)];

		if (state.canvas === 'crop') {
			// `entropy` and `attention` look at the whole image, before ASSETS_TRANSFORM_TIMEOUT starts
			if ((state.position | 0) >= 9) largest = Math.max(largest, width * height);
			[width, height] = [Math.min(width, boxWidth), Math.min(height, boxHeight)];
		}
	}

	if (rotationAngle !== 0) {
		copy();
		[width, height] = turn(width, height, rotationAngle);
	}

	if ((state.topOffsetPost | 0) !== -1) [width, height] = [state.widthPost | 0, state.heightPost | 0];

	const [top, bottom] = [state.extendTop | 0, state.extendBottom | 0];
	const [left, right] = [state.extendLeft | 0, state.extendRight | 0];
	if (Math.max(top, bottom, left, right) > 0) [width, height] = [width + left + right, height + top + bottom];

	return { width, height, largest: Math.max(largest, width * height) };
}

function resize(width: number, height: number, state: SharpState, isSideways: boolean): [number, number] {
	const [targetWidth, targetHeight] = isSideways ? [state.height, state.width] : [state.width, state.height];
	// By what each side shrinks, 0 for one that is not given
	let x = (targetWidth | 0) > 0 ? width / (targetWidth | 0) : 0;
	let y = (targetHeight | 0) > 0 ? height / (targetHeight | 0) : 0;

	if (state.canvas === 'ignore_aspect' || (!x && !y)) [x, y] = [x || 1, y || 1];
	else if (!x || !y) x = y = x || y;
	else x = y = state.canvas === 'crop' || state.canvas === 'min' ? Math.min(x, y) : Math.max(x, y);

	if (state.withoutReduction) [x, y] = [Math.min(x, 1), Math.min(y, 1)];
	else if (state.withoutEnlargement) [x, y] = [Math.max(x, 1), Math.max(y, 1)];

	return [Math.max(Math.round(width / x), 1), Math.max(Math.round(height / y), 1)];
}

/** The box around an image turned by `angle` degrees. */
function turn(width: number, height: number, angle: number): [number, number] {
	if (angle % 180 === 0) return [width, height];
	if (angle % 90 === 0) return [height, width];

	const sin = Math.abs(Math.sin((angle * Math.PI) / 180));
	const cos = Math.abs(Math.cos((angle * Math.PI) / 180));

	return [Math.round(width * cos + height * sin), Math.round(width * sin + height * cos)];
}
