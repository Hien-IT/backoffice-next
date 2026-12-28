import { set } from 'lodash-es';
import { describe, expect, test } from 'vitest';
import { setOwn } from './set-own.js';

describe('setOwn', () => {
	test.each([
		[['a', 'b'], 1],
		['a.b.c', 'x'],
		['tags[0].name', 'x'],
		['tags.1', 'x'],
		[['a'], { b: 1 }],
	])('gives what lodash set gives for %j', (path, value) => {
		const start = () => ({ a: { z: true }, tags: [{ id: 1 }] });
		expect(setOwn(start(), path, value)).toEqual(set(start(), path, value));
	});

	test('a path of built-in member names stays on the object', () => {
		const object: Record<string, any> = {};

		setOwn(object, ['toString', 'call'], { _limit: 1 });
		setOwn(object, 'hasOwnProperty.x', 1);

		expect(typeof Object.prototype.toString.call).toBe('function');
		expect(Object.hasOwn(Object.prototype.hasOwnProperty, 'x')).toBe(false);
		expect(Object.hasOwn(object, 'toString')).toBe(true);
		expect(object['toString']).toEqual({ call: { _limit: 1 } });
	});

	test.each(['__proto__.polluted', 'a.constructor.prototype.polluted', 'a.prototype.x'])('leaves %s alone', (path) => {
		const object = { a: {} };

		setOwn(object, path, 'yes');

		expect(object).toEqual({ a: {} });
		expect(({} as any).polluted).toBeUndefined();
	});
});
