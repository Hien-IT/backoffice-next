import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import { describe, expect, test, vi } from 'vitest';
import { destroyOnDisconnect } from './destroy-on-disconnect.js';

type FakeResponse = EventEmitter & { closed: boolean; destroyed: boolean; writableEnded: boolean };

const response = (state: Partial<FakeResponse> = {}): FakeResponse =>
	Object.assign(new EventEmitter(), { closed: false, destroyed: false, writableEnded: false, ...state });

const asResponse = (res: FakeResponse) => res as unknown as Response;

describe('destroyOnDisconnect', () => {
	test('destroys at once and answers true when the client left during the await', () => {
		const destroy = vi.fn();

		expect(destroyOnDisconnect(asResponse(response({ closed: true })), destroy)).toBe(true);
		expect(destroyOnDisconnect(asResponse(response({ destroyed: true })), destroy)).toBe(true);
		expect(destroy).toHaveBeenCalledTimes(2);
	});

	test('destroys when the client leaves before the end', () => {
		const destroy = vi.fn();
		const res = response();

		expect(destroyOnDisconnect(asResponse(res), destroy)).toBe(false);
		expect(destroy).not.toHaveBeenCalled();

		res.emit('close');
		expect(destroy).toHaveBeenCalledOnce();
	});

	test('leaves a fully written response alone', () => {
		const destroy = vi.fn();
		const res = response();

		destroyOnDisconnect(asResponse(res), destroy);
		res.writableEnded = true;
		res.emit('close');

		expect(destroy).not.toHaveBeenCalled();
	});
});
