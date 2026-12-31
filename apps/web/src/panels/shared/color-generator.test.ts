import Color from 'color';
import { expect, test } from 'vitest';
import { monoThemeGenerator } from './color-generator.ts';

const lightness = (color: string) => Color(color).lab().array()[0]!;

test('starts with the base color and returns distinct colors', () => {
	const theme = monoThemeGenerator('#465fff', 5);

	expect(theme).toHaveLength(5);
	expect(theme[0]).toBe('#465fff');
	expect(new Set(theme).size).toBe(5);
	for (const color of theme.slice(1)) expect(color).toMatch(/^#[0-9a-f]{6}$/);
});

test.each([
	['light', '#ffffff', false],
	['dark', '#101828', true],
] as const)('D-276: every shade keeps 3:1 against the %s tile and differs from the one beside it', (_, tile, dark) => {
	for (const base of ['#465fff', '#12b76a', '#b42318', '#101828', '#f2f4f7']) {
		for (const length of [2, 3, 4, 5, 8]) {
			const theme = monoThemeGenerator(base, length, dark);
			const message = `${base} ${theme.join(' ')}`;
			expect(new Set(theme).size, message).toBe(length);

			theme.slice(1).forEach((color, index) => {
				expect(Color(color).contrast(Color(tile)), message).toBeGreaterThanOrEqual(3);
				expect(Math.abs(lightness(color) - lightness(theme[index]!)), message).toBeGreaterThan(6);
			});
		}
	}
});

test('one color is the base color only', () => {
	expect(monoThemeGenerator('#12b76a', 1)).toEqual(['#12b76a']);
});
