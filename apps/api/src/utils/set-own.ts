import { toPath } from 'lodash-es';

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * lodash `set` for paths a client chose (`deep`, CSV headers, GraphQL aliases). lodash walks inherited members, so a
 * path such as `toString.call` writes onto `Object.prototype.toString` for the whole process (DR 12 PR 27992). This
 * one only reads and creates own properties; like lodash it leaves `__proto__`, `constructor`, `prototype` alone.
 */
export function setOwn<T extends object>(object: T, path: string | string[], value: unknown): T {
	const keys = toPath(path);

	if (keys.length === 0 || keys.some((key) => UNSAFE_KEYS.has(key))) return object;

	let current: any = object;

	keys.forEach((key, index) => {
		let next = value;

		if (index < keys.length - 1) {
			next = Object.hasOwn(current, key) ? current[key] : undefined;

			// Same rule as lodash: an index as the next key makes an array
			if (next === null || typeof next !== 'object') next = /^(?:0|[1-9]\d*)$/.test(keys[index + 1]!) ? [] : {};
		}

		Object.defineProperty(current, key, { value: next, writable: true, enumerable: true, configurable: true });
		current = next;
	});

	return object;
}
