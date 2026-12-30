// Spec 045 US1 (FR-002 to FR-010, FR-012, contracts/duplicate.md): the copy of a flow is one POST /flows built from the
// flow read again from the API. The operations of the copy have new ids and stand in the body with the child before its
// parent (the API saves them in this order and a link needs its target), the links and the first operation point into the
// copy, the copy is inactive, and only the fields of the contract are sent. Nothing is written when the flow cannot be
// read whole.
import type { FlowRaw } from '@directus/types';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ref } from 'vue';
import { replaceQueue } from '../../../../api/sdk.ts';
import { resetNotices, useNotices } from '../../../../composables/use-notices.ts';
import { calls, json, mockApi } from '../../../../test-utils/fetch.ts';
import { duplicateBody, useDuplicate } from './use-duplicate.ts';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type Row = Record<string, any>;

const operation = (id: string, extra: Row = {}): Row => ({
	id,
	name: `Name ${id}`,
	key: `key_${id}`,
	type: 'log',
	position_x: 19,
	position_y: 1,
	options: { message: `{{ $trigger.${id} }} $t:text` },
	resolve: null,
	reject: null,
	flow: 'flow-1',
	date_created: '2026-12-01T00:00:00Z',
	user_created: 'someone',
	bo_custom: 'not copied',
	...extra,
});

/** a resolves to b, a rejects to c, b resolves to d; e stands alone. The parents come first, as the API may give them. */
const flow = (extra: Row = {}): FlowRaw =>
	({
		id: 'flow-1',
		name: '$t:low_stock',
		icon: 'inventory',
		color: '#6644FF',
		description: '$t:low_stock_note',
		status: 'active',
		trigger: 'schedule',
		accountability: 'activity',
		options: { cron: '0 0 * * *' },
		operation: 'a',
		date_created: '2026-12-01T00:00:00Z',
		user_created: 'someone',
		bo_custom: 'not copied',
		operations: [
			operation('a', { resolve: 'b', reject: 'c', position_x: 1 }),
			operation('b', { resolve: 'd', position_y: 17 }),
			operation('c', { type: 'trigger', options: { flow: 'flow-9' } }),
			operation('d', { type: 'trigger', options: { flow: 'flow-1' } }),
			operation('e', { options: null }),
		],
		...extra,
	}) as unknown as FlowRaw;

/** The flow as `GET /flows/<id>` answers it; Postgres gives a count as text. */
const answer = (extra: Row = {}, count?: number) => {
	const row = flow(extra);
	return { ...row, operations_count: String(count ?? row.operations.length) };
};

const created = (body: Record<string, any>): Row[] => body['operations'].create;
const byKey = (body: Record<string, any>, id: string) => created(body).find((o) => o['key'] === `key_${id}`)!;

describe('duplicateBody', () => {
	test('the fields of the flow as they are stored, the given name, always inactive', () => {
		const { operation: _operation, operations: _operations, ...fields } = duplicateBody(flow(), 'Copy') as Row;

		expect(fields).toEqual({
			name: 'Copy',
			status: 'inactive',
			icon: 'inventory',
			color: '#6644FF',
			description: '$t:low_stock_note',
			accountability: 'activity',
			trigger: 'schedule',
			options: { cron: '0 0 * * *' },
		});
	});

	test('every operation with its own fields and a new id; nothing of the original beyond the contract', () => {
		const body = duplicateBody(flow(), 'Copy') as Row;

		expect(Object.keys(body['operations'])).toEqual(['create', 'update', 'delete']);
		expect(created(body)).toHaveLength(5);

		for (const row of created(body)) {
			expect(Object.keys(row).sort()).toEqual(
				['id', 'key', 'name', 'options', 'position_x', 'position_y', 'reject', 'resolve', 'type'].sort(),
			);
			expect(row['id']).toMatch(UUID_V4);
		}

		expect(new Set(created(body).map((row) => row['id'])).size).toBe(5);
		expect(byKey(body, 'b')).toMatchObject({ name: 'Name b', type: 'log', position_x: 19, position_y: 17 });
		expect(byKey(body, 'b')['options']).toEqual({ message: '{{ $trigger.b }} $t:text' });
		expect(byKey(body, 'e')).toMatchObject({ options: null, resolve: null, reject: null });
	});

	test('the links and the first operation point into the copy, each child stands before its parent', () => {
		const body = duplicateBody(flow(), 'Copy') as Row;
		const position = (id: string) => created(body).indexOf(byKey(body, id));

		expect(body['operation']).toBe(byKey(body, 'a')['id']);
		expect(byKey(body, 'a')).toMatchObject({ resolve: byKey(body, 'b')['id'], reject: byKey(body, 'c')['id'] });
		expect(byKey(body, 'b')).toMatchObject({ resolve: byKey(body, 'd')['id'], reject: null });
		expect(position('d')).toBeLessThan(position('b'));
		expect(position('b')).toBeLessThan(position('a'));
		expect(position('c')).toBeLessThan(position('a'));
	});

	test('a "Trigger Flow" operation keeps its target, also when that is the original flow', () => {
		const body = duplicateBody(flow(), 'Copy') as Row;
		expect(byKey(body, 'c')['options']).toEqual({ flow: 'flow-9' });
		expect(byKey(body, 'd')['options']).toEqual({ flow: 'flow-1' });
	});

	test('a flow without operations or trigger; a first operation that is gone', () => {
		expect(duplicateBody(flow({ operations: [], operation: null, trigger: null }), 'Copy')).toMatchObject({
			trigger: null,
			operation: null,
			operations: { create: [], update: [], delete: [] },
		});
		expect(duplicateBody(flow({ operation: 'gone' }), 'Copy')).toMatchObject({ operation: null });
	});

	test('a link to an operation the answer does not hold: the list was cut, no copy', () => {
		expect(() => duplicateBody(flow({ operations: [operation('a', { resolve: 'b' })] }), 'Copy')).toThrow();
	});

	test('a cycle in the data does not run forever', () => {
		const operations = [operation('a', { resolve: 'b' }), operation('b', { resolve: 'a' })];
		expect(created(duplicateBody(flow({ operations }), 'Copy') as Row)).toHaveLength(2);
	});
});

describe('useDuplicate', () => {
	beforeEach(async () => {
		setActivePinia(createPinia());
		resetNotices();
		await replaceQueue();
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	const bodies = (fetch: ReturnType<typeof mockApi>) =>
		fetch.mock.calls.filter(([, init]) => init?.method === 'POST').map(([, init]) => JSON.parse(String(init!.body)));

	test('reads the flow with every operation, then one POST with the trimmed name', async () => {
		const operations = Array.from({ length: 150 }, (_, i) => operation(`o${i}`));
		const fetch = mockApi({
			'GET /flows/flow-1': answer({ operations, operation: 'o0' }),
			'POST /flows': { id: 'new' },
		});
		const onSuccess = vi.fn();
		const { duplicate, duplicating } = useDuplicate({ source: ref({ id: 'flow-1' }), name: ref('  Copy '), onSuccess });

		const run = duplicate();
		expect(duplicating.value).toBe(true);
		await run;

		// Without `deep` both APIs answer 100 operations (research R2).
		expect(calls(fetch)).toEqual([
			'GET /flows/flow-1?fields=*,operations.*,count(operations)&deep={"operations":{"_limit":-1}}',
			'POST /flows?fields=id',
		]);
		expect(bodies(fetch)[0]).toMatchObject({ name: 'Copy', status: 'inactive' });
		expect(created(bodies(fetch)[0])).toHaveLength(150);
		expect(onSuccess).toHaveBeenCalledExactlyOnceWith('Copy');
		expect(duplicating.value).toBe(false);
	});

	test('the flow cannot be read: the error dialog, no POST', async () => {
		const fetch = mockApi({
			'GET /flows/flow-1': () => json({ errors: [{ message: 'No', extensions: { code: 'FORBIDDEN' } }] }, 403),
		});
		const onSuccess = vi.fn();
		await useDuplicate({ source: ref({ id: 'flow-1' }), name: ref('Copy'), onSuccess }).duplicate();

		expect(calls(fetch)).toHaveLength(1);
		expect(useNotices().dialogs.value).toMatchObject([{ code: 'FORBIDDEN' }]);
		expect(onSuccess).not.toHaveBeenCalled();
	});

	// `QUERY_LIMIT_MAX` cuts the operations also with `_limit: -1`, at both APIs (research, Phase 11).
	test.each([
		['the first operation and a parent', [operation('b', { resolve: 'd' }), operation('d')]],
		['an operation without links', flow().operations.slice(0, 4)],
		['the target of a link', flow().operations.slice(0, 1)],
		['every operation', []],
	])('the answer lacks %s: the error dialog, no POST', async (_name, operations) => {
		const fetch = mockApi({ 'GET /flows/flow-1': answer({ operations }, 5), 'POST /flows': { id: 'new' } });
		const onSuccess = vi.fn();
		await useDuplicate({ source: ref({ id: 'flow-1' }), name: ref('Copy'), onSuccess }).duplicate();

		expect(calls(fetch)).toHaveLength(1);
		expect(useNotices().dialogs.value).toHaveLength(1);
		expect(onSuccess).not.toHaveBeenCalled();
	});

	test('a whole answer is copied, also with a first operation that is gone or without operations', async () => {
		for (const extra of [{ operation: 'gone' }, { operations: [], operation: null }]) {
			const fetch = mockApi({ 'GET /flows/flow-1': answer(extra), 'POST /flows': { id: 'new' } });
			await useDuplicate({ source: ref({ id: 'flow-1' }), name: ref('Copy'), onSuccess: vi.fn() }).duplicate();
			expect(bodies(fetch)).toMatchObject([{ operation: null }]);
		}
	});

	// US1/AC8: the dialog is closed (the page sets the source to null), also when it is opened again for the same flow.
	test.each([
		['closed', null],
		['closed and opened again', { id: 'flow-1' }],
	])('the dialog is %s while the flow is read: nothing is written', async (_name, next) => {
		let give!: (response: Response) => void;
		const fetch = mockApi({
			'GET /flows/flow-1': () => new Promise<Response>((resolve) => (give = resolve)),
			'POST /flows': { id: 'new' },
		});
		const source = ref<{ id: string } | null>({ id: 'flow-1' });
		const onSuccess = vi.fn();
		const { duplicate, duplicating } = useDuplicate({ source, name: ref('Copy'), onSuccess });
		const run = duplicate();
		await vi.waitFor(() => expect(give).toBeDefined());
		source.value = next;
		give(json({ data: answer() }));
		await run;

		expect(calls(fetch)).toHaveLength(1);
		expect(onSuccess).not.toHaveBeenCalled();
		expect(useNotices().dialogs.value).toEqual([]);
		expect(duplicating.value).toBe(false);
	});

	test('after the copy its dialog is closed, not one opened for another flow while it was written', async () => {
		let give!: () => void;
		mockApi({
			'GET /flows/flow-1': answer(),
			'POST /flows': () => new Promise<Response>((resolve) => (give = () => resolve(json({ data: { id: 'new' } })))),
		});
		const source = ref<{ id: string } | null>({ id: 'flow-1' });
		const onSuccess = vi.fn();
		const { duplicate } = useDuplicate({ source, name: ref('Copy'), onSuccess });

		for (const [opened, left] of [
			[null, null],
			[{ id: 'flow-2' }, { id: 'flow-2' }],
		]) {
			source.value = { id: 'flow-1' };
			give = undefined as never;
			const run = duplicate();
			await vi.waitFor(() => expect(give).toBeDefined());
			if (opened) source.value = opened;
			give();
			await run;
			expect(source.value).toEqual(left);
		}

		expect(onSuccess).toHaveBeenCalledTimes(2);
	});

	test('the API refuses the copy: the error dialog, no other request, ready to try again', async () => {
		const fetch = mockApi({
			'GET /flows/flow-1': answer(),
			'POST /flows': () => json({ errors: [{ message: 'Long', extensions: { code: 'VALUE_TOO_LONG' } }] }, 400),
		});
		const onSuccess = vi.fn();
		const { duplicate, duplicating } = useDuplicate({ source: ref({ id: 'flow-1' }), name: ref('Copy'), onSuccess });
		await duplicate();

		expect(calls(fetch).map((call) => call.split('?')[0])).toEqual(['GET /flows/flow-1', 'POST /flows']);
		expect(useNotices().dialogs.value).toMatchObject([{ code: 'VALUE_TOO_LONG' }]);
		expect(onSuccess).not.toHaveBeenCalled();
		expect(duplicating.value).toBe(false);
	});

	test('a second press while it runs, an empty name or no flow sends nothing', async () => {
		const fetch = mockApi({ 'GET /flows/flow-1': answer(), 'POST /flows': { id: 'new' } });
		const options = { source: ref({ id: 'flow-1' }), name: ref('Copy'), onSuccess: vi.fn() };
		const { duplicate } = useDuplicate(options);
		await Promise.all([duplicate(), duplicate()]);
		expect(bodies(fetch)).toHaveLength(1);

		await useDuplicate({ ...options, name: ref('   ') }).duplicate();
		await useDuplicate({ ...options, source: ref(null) }).duplicate();
		expect(bodies(fetch)).toHaveLength(1);
	});
});
