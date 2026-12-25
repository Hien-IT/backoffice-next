// Spec 032 "Bổ sung 2026-12-25" (D-214.3, FR-046..FR-054, acceptance scenarios 1 to 5, contracts/tests.md §7, profile
// sync): the source exports the data model of two collections; the target compares and applies within them, and what
// it holds outside them is never a row and never changes.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { FILE_TYPE, rowOf, source, TARGET, target, uuid } from './helpers.js';
import { collectionBody } from './seed.js';

const run = uuid().slice(0, 8);
const orders = `parity_part_orders_${run}`;
const invoices = `parity_part_invoices_${run}`;
const customers = `parity_part_customers_${run}`;
const folder = `parity_part_folder_${run}`;
const own = `parity_part_own_${run}`;
const scope = [invoices, orders].sort();

const folderBody = { collection: folder, meta: { icon: 'folder' }, schema: null };
const ok = (answer: { status: number; body: unknown }) => {
	expect(answer.status, JSON.stringify(answer.body)).toBeLessThan(300);
	return answer.body as any;
};
const post = (path: string, body: Record<string, unknown>) => target('POST', path, body, { type: FILE_TYPE });

/** The data model of the target outside the exported collections. */
async function outside() {
	const snapshot = ok(await target('GET', '/schema/snapshot')).data;
	const keep = (rows: { collection: string }[]) => rows.filter((row) => !scope.includes(row.collection));
	return {
		collections: keep(snapshot.collections),
		fields: keep(snapshot.fields),
		relations: keep(snapshot.relations),
	};
}

describe.skipIf(!TARGET)('profile sync: partial data model export', () => {
	let file: any;

	beforeAll(async () => {
		// Source: orders, and invoices in a folder with a relation to customers. Neither folder nor customers is exported.
		await source('POST', '/collections', folderBody);
		await source('POST', '/collections', collectionBody(orders));
		await source('POST', '/collections', collectionBody(customers));
		await source('POST', '/collections', { ...collectionBody(invoices), meta: { icon: 'sync', group: folder } });
		await source('POST', `/fields/${invoices}`, { field: 'customer', type: 'integer', meta: {}, schema: {} });
		await source('POST', '/relations', { collection: invoices, field: 'customer', related_collection: customers });

		// Target: the folder, orders with a field the source does not have, and a collection of its own.
		ok(await target('POST', '/collections', folderBody));
		ok(await target('POST', '/collections', collectionBody(orders)));
		ok(await target('POST', `/fields/${orders}`, { field: 'note', type: 'string', meta: {}, schema: {} }));
		ok(await target('POST', '/collections', collectionBody(own)));

		file = await source('GET', `/backoffice/sync/state?groups=schema&collections=${orders},${invoices}`);
	}, 180_000);

	afterAll(async () => {
		for (const name of [invoices, orders, own, folder]) await target('DELETE', `/collections/${name}`);

		for (const name of [invoices, customers, orders, folder]) {
			await source('DELETE', `/collections/${name}`).catch(() => undefined);
		}
	}, 180_000);

	test('scenario 1: the file holds the two collections under schema_partial, nothing of another collection', () => {
		const { state } = file.data;
		expect(state).not.toHaveProperty('schema');
		expect(state.schema_partial.scope).toEqual(scope);
		expect(state.schema_partial.collections.map((c: any) => c.collection).sort()).toEqual(scope);

		for (const part of ['fields', 'relations'] as const) {
			expect([...new Set(state.schema_partial[part].map((row: any) => row.collection))].sort()).toEqual(
				part === 'fields' ? scope : [invoices],
			);
		}
	});

	test('scenarios 2 to 5: compared and applied within the file; the rest of the target stays as it was', async () => {
		const before = await outside();
		const compared = ok(await post('/backoffice/sync/diff', { file, groups: ['schema'] })).data;
		const rows: any[] = compared.rows;

		// Scenario 2: the answer names the scope; nothing outside it is a row.
		expect(compared.schema_scope).toEqual(scope);
		expect(rows.filter((r) => !scope.some((name) => r.key === name || r.key.startsWith(`${name}.`)))).toEqual([]);

		// Scenario 3: inside the scope a field the source does not have is offered for deletion.
		const note = rowOf(rows, `schema/field:${orders}.note`);
		expect(note).toMatchObject({ state: 'target_only', selectable: true });

		// Scenario 4: the relation to a collection outside the file that the target lacks is blocked; its collection,
		// in a folder outside the file that the target has, is not.
		const relation = rowOf(rows, `schema/relation:${invoices}.customer`);
		expect(relation).toMatchObject({
			state: 'source_only',
			selectable: false,
			reason: 'sync_needs_row',
			missing: [`schema/collection:${customers}`],
		});
		const collection = rowOf(rows, `schema/collection:${invoices}`);
		expect(collection).toMatchObject({ state: 'source_only', selectable: true });

		const refused = await post('/backoffice/sync/apply', {
			file,
			hash: compared.hash,
			groups: ['schema'],
			selected: [relation.id],
		});
		expect(refused.status).toBe(400);

		const applied = ok(
			await post('/backoffice/sync/apply', {
				file,
				hash: compared.hash,
				groups: ['schema'],
				selected: [collection.id, note.id],
			}),
		).data;
		expect(applied.created).toEqual({ schema: 1 });
		expect(applied.deleted).toEqual({ schema: 1 });

		// The new collection sits in the folder (applyDiff saw the whole target data model) with its fields.
		expect(ok(await target('GET', `/collections/${invoices}`)).data.meta.group).toBe(folder);
		const fields = async (name: string) => ok(await target('GET', `/fields/${name}`)).data.map((f: any) => f.field);
		expect(await fields(invoices)).toEqual(expect.arrayContaining(['id', 'title', 'customer']));
		expect(await fields(orders)).not.toContain('note');
		ok(await target('POST', `/items/${invoices}`, { title: 'applied' }));

		// Scenario 5 (FR-049): outside the scope the data model of the target is the same before and after.
		expect(await outside()).toEqual(before);

		// Compared again, what was taken is the same. The field of the blocked relation differs only by the foreign key
		// the relation would add (as with a whole export applied without its relation).
		const again = ok(await post('/backoffice/sync/diff', { file, groups: ['schema'] })).data;
		const left = again.rows.filter((r: any) => r.state !== 'same');
		expect(left.map((r: any) => r.id).sort()).toEqual([`schema/field:${invoices}.customer`, relation.id]);
		expect(left[0].changes.map((c: any) => c.path)).toEqual(['schema.foreign_key_table', 'schema.foreign_key_column']);

		// FR-053: a change outside the scope at the target keeps the comparison valid; one inside it does not (FR-022).
		ok(await target('PATCH', `/collections/${own}`, { meta: { note: 'outside the file' } }));
		expect(ok(await post('/backoffice/sync/diff', { file, groups: ['schema'] })).data.hash).toBe(again.hash);

		ok(await target('PATCH', `/collections/${orders}`, { meta: { note: 'inside the file' } }));
		const stale = await post('/backoffice/sync/apply', {
			file,
			hash: again.hash,
			groups: ['schema'],
			selected: [left[0].id],
		});
		expect(stale.status).toBe(400);
		expect(stale.body.errors[0].extensions.reason).toBe('The comparison is out of date, compare again');
	}, 240_000);

	test('FR-054: a file edited by hand is refused and nothing is compared', async () => {
		const partial = file.data.state.schema_partial;
		const edited = (schema_partial: unknown, extra: Record<string, unknown> = {}) =>
			post('/backoffice/sync/diff', {
				file: { data: { ...file.data, state: { schema_partial, ...extra } } },
				groups: ['schema'],
			});

		for (const answer of [
			await edited(partial, { schema: { ...partial, scope: undefined } }),
			await edited({ ...partial, scope: [orders] }),
			await edited({ ...partial, scope: [...scope, customers] }),
		]) {
			expect(answer.status).toBe(400);
			expect(answer.body.errors[0].extensions.reason).toBe('The file is not an environment export');
		}
	}, 120_000);
});
