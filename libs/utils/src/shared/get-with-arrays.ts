// Ported from DR: packages/utils/shared/get-with-arrays.ts
/**
 * Basically the same as `get` from `lodash`, but will convert nested array values to arrays, so for example:
 *
 * @example
 * ```js
 * const obj = { value: [{ example: 1 }, { example: 2 }]}
 * get(obj, 'value.example');
 * // => [1, 2]
 * ```
 */
export function get(object: Record<string, any> | any[], path: string, defaultValue?: unknown): any {
	let result: any = object;

	// Backoffice: a loop, DR splits and joins the rest of the path at every level (DR 12 PR 28521)
	for (const part of path.split('.')) {
		const key = part.split(':')[0]!;

		result = Array.isArray(result) ? getArrayResult(result, key) : result?.[key];

		if (result === undefined) return defaultValue;
	}

	return result ?? defaultValue;
}

function getArrayResult(object: unknown[], key: string): unknown[] | undefined {
	const result = object.map((entry) => entry?.[key as keyof unknown]).filter((entry) => entry);

	return result.length > 0 ? result.flat() : undefined;
}
