// Ported from DR: api/src/utils/redact-object.ts
import type { UnknownObject } from '@backoffice/types';
import { isObject } from '@backoffice/utils';
import { uniqBy } from 'lodash-es';

type Keys = string[][];
type Values = Record<string, any>;
type Replacement = (key?: string) => string;

/** The key paths open at one depth; `below` keeps what each key met there leads to (null: its value is redacted). */
type Level = { paths: Keys; below: Map<string, Level | null>; named: Set<string>; levelOf: LevelFactory };
type LevelFactory = (paths: Keys) => Level;

/** Stands for every key that no path names: they all lead to the same. */
const OTHER_KEY = '\u0000other';

/**
 * One level per set of paths, and one entry in it for all the keys no path names. With a level for each place in the
 * document a webhook body of 1 MB with many keys took 3 GB.
 */
function levelFactory(keys: Keys): LevelFactory {
	const levels = new Map<string, Level>();
	const named = new Set(keys.flat());

	const levelOf: LevelFactory = (paths) => {
		const id = paths.join('|');
		if (!levels.has(id)) levels.set(id, { paths, below: new Map(), named, levelOf });
		return levels.get(id)!;
	};

	return levelOf;
}

/**
 * Redact values in an object.
 *
 * @param input Input object in which values should be redacted.
 * @param redact The key paths at which and values itself which should be redacted.
 * @param redact.keys Nested array of key paths at which values should be redacted. (Supports `*` for shallow matching, `**` for deep matching.)
 * @param redact.values Value names and the corresponding values that should be redacted.
 * @param replacement Replacement function with which the values are redacted.
 * @returns Redacted object.
 */
export function redactObject(
	input: UnknownObject,
	redact: {
		keys?: Keys;
		values?: Values;
	},
	replacement: Replacement,
): UnknownObject {
	const clone = JSON.parse(JSON.stringify(input, getReplacer(replacement, redact.values)));

	if (redact.keys) redactKeys(clone, levelFactory(redact.keys)(redact.keys), replacement());

	return clone;
}

/**
 * Backoffice (D-265, DR 12 PR 28486): DR 11 skips arrays and takes matched paths out of the caller's list. An array is
 * no step of a path, its items are checked like the value itself. What a key leads to is kept per depth, because the
 * rows a flow reads share their keys (10,000 rows: 280 ms with the paths checked for each row, 8 ms this way).
 */
function redactKeys(value: unknown, level: Level, text: string): void {
	if (Array.isArray(value)) {
		for (const item of value) redactKeys(item, level, text);
		return;
	}

	if (!isObject(value)) return;

	for (const key of Object.keys(value)) {
		// The keys `*` and `**` of a document match an escaped star of a path, see follow()
		const name = level.named.has(key) || key === '*' || key === '**' ? key : OTHER_KEY;
		let below = level.below.get(name);

		if (below === undefined) {
			const paths = uniqBy(
				level.paths.flatMap((path) => follow(path, name)),
				String,
			);

			below = paths.some((path) => path.length === 0) ? null : level.levelOf(paths);
			level.below.set(name, below);
		}

		if (below === null) value[key] = text;
		else redactKeys(value[key], below, text);
	}
}

/** What is left of a key path after `key`: no path when it does not match, an empty one when it ends here. */
function follow([current, ...rest]: string[], key: string): Keys {
	if (current === '**') return rest.length === 0 ? [[]] : [[current, ...rest], ...follow(rest, key)];

	const escapedKey = key === '*' || key === '**' ? `\\${key}` : key;

	return current === '*' || current === escapedKey ? [rest] : [];
}

/**
 * Replace values and extract Error objects for use with JSON.stringify()
 */
export function getReplacer(replacement: Replacement, values?: Values) {
	const filteredValues = values
		? Object.entries(values).filter(([_k, v]) => typeof v === 'string' && v.length > 0)
		: [];

	const replacer = (seen: WeakSet<object>) => {
		return function (_key: string, value: unknown) {
			if (value instanceof Error) {
				return {
					name: value.name,
					message: value.message,
					stack: value.stack,
					cause: value.cause,
				};
			}

			if (value !== null && typeof value === 'object') {
				if (seen.has(value)) {
					return '[Circular]';
				}

				seen.add(value);

				const newValue: any = Array.isArray(value) ? [] : {};

				for (const [key2, value2] of Object.entries(value)) {
					if (typeof value2 === 'string') {
						newValue[key2] = value2;
					} else {
						newValue[key2] = replacer(seen)(key2, value2);
					}
				}

				seen.delete(value);

				return newValue;
			}

			if (!values || filteredValues.length === 0 || typeof value !== 'string') return value;

			let finalValue = value;

			for (const [redactKey, valueToRedact] of filteredValues) {
				if (finalValue.includes(valueToRedact)) {
					const regexp = new RegExp(escapeRegexString(valueToRedact), 'g');
					finalValue = finalValue.replace(regexp, replacement(redactKey));
				}
			}

			return finalValue;
		};
	};

	const seen = new WeakSet();
	return replacer(seen);
}

function escapeRegexString(string: string): string {
	return string.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}
