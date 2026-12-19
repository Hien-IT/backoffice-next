// Backoffice (spec 042, T022): path format, shape and match (FR-007..FR-012, FR-008, FR-011a).
import { describe, expect, test } from 'vitest';
import { isValidPath, matchPath, pathParamNames, pathShape } from './path.js';

describe('isValidPath', () => {
	test.each(['/orders', '/orders/:id', '/a-b/c1/:x_2', '/reports/2026/sales'])('valid: %s', (path) => {
		expect(isValidPath(path)).toBe(true);
	});

	test.each([
		'',
		'/',
		'orders',
		'/orders/',
		'/orders//x',
		'/Orders',
		'/orders/:Id',
		'/orders/:1x',
		'/orders/:',
		'/or_ders',
		'/orders/a:b',
		'/orders?x=1',
		'/' + 'a'.repeat(255),
		null,
		42,
	])('invalid: %s', (path) => {
		expect(isValidPath(path)).toBe(false);
	});
});

test('param names and shape (data-model backoffice_endpoints.path_shape)', () => {
	expect(pathParamNames('/orders/:status/items/:id')).toEqual(['status', 'id']);
	expect(pathParamNames('/orders')).toEqual([]);
	expect(pathShape('/orders/:status/items/:id')).toBe('/orders/:/items/:');
	expect(pathShape('/a/:x')).toBe(pathShape('/a/:y'));
	expect(pathShape('/orders/recent')).toBe('/orders/recent');
});

describe('matchPath', () => {
	const e = (path: string, over: Record<string, string> = {}) => ({ method: 'GET', path, status: 'active', ...over });

	test('trailing slash ignored, case kept, path values decoded', () => {
		const list = [e('/orders/:status')];

		expect(matchPath(list, 'GET', '/orders/paid/')).toEqual({ endpoint: list[0], params: { status: 'paid' } });
		expect(matchPath(list, 'GET', '/orders/a%20b%2Fc')!.params).toEqual({ status: 'a b/c' });
		expect(matchPath(list, 'GET', '/Orders/paid')).toBeNull();
		expect(matchPath(list, 'GET', '/orders/%E0%A4%A')).toBeNull();
		expect(matchPath(list, 'GET', '/orders')).toBeNull();
		expect(matchPath(list, 'GET', '/orders/paid/x')).toBeNull();
		expect(matchPath(list, 'GET', '')).toBeNull();
		expect(matchPath(list, 'POST', '/orders/paid')).toBeNull();
	});

	test('FR-011a: a literal segment beats a :name, whatever the order', () => {
		const recent = e('/orders/recent');
		const byId = e('/orders/:id');

		for (const list of [
			[recent, byId],
			[byId, recent],
		]) {
			expect(matchPath(list, 'GET', '/orders/recent')!.endpoint).toBe(recent);
			expect(matchPath(list, 'GET', '/orders/42')!.endpoint).toBe(byId);
		}

		const a = e('/a/:x/c');
		const b = e('/a/b/:y');
		expect(matchPath([a, b], 'GET', '/a/b/c')!.endpoint).toBe(b);
		expect(matchPath([b, a], 'GET', '/a/b/c')!.endpoint).toBe(b);
	});

	test('FR-008: an inactive endpoint takes no part; the request falls to an active one', () => {
		const recent = e('/orders/recent', { status: 'inactive' });
		const byId = e('/orders/:id');

		expect(matchPath([recent, byId], 'GET', '/orders/recent')).toEqual({ endpoint: byId, params: { id: 'recent' } });
		expect(matchPath([recent], 'GET', '/orders/recent')).toBeNull();
	});
});
