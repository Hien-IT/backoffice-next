// Feature 008, US2 (spec FR-036, contracts/versions.md §6): an item read with `?version=` at both apps, the delta
// applied in a rolled back transaction (nested fields, o2m created only for the read) or merged raw (`versionRaw`),
// `main`, a list (the parameter is ignored), a singleton, a missing version and a user who cannot read versions.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHostDb, hostDb } from '../auth/db-effects.js';
import { urls } from '../auth/fixtures.js';
import { scenario } from '../auth/scenario.js';
import { appRequest } from '../directus-api.js';
import { fixture, multipart } from '../files/helpers.js';
import { listObjects } from '../files/storage-capture.js';
import { cleanup, createField, createUser, createUserCollection, type TestUser } from '../permissions/fixtures.js';
import type { Captured } from '../parity.js';
import { admin, call, historyCollection, idsOf, same, VERSION_READS } from './helpers.js';

const run = Math.random().toString(16).slice(2, 10);
const POSTS = `parity_vr_posts_${run}`;
const LINKS = `parity_vr_links_${run}`;
const AUTHORS = `parity_vr_authors_${run}`;
const SINGLE = `parity_vr_single_${run}`;
const json = (value: unknown) => encodeURIComponent(JSON.stringify(value));

let item: string;
let reader: TestUser;

beforeAll(async () => {
	await createUserCollection(AUTHORS, [{ field: 'name', type: 'string' }], { primaryKey: 'uuid' });
	await historyCollection(POSTS, { versioning: true }, [
		{ field: 'author', type: 'uuid', meta: { special: ['m2o'], interface: 'select-dropdown-m2o' } },
	]);
	await appRequest('directus', 'POST', '/relations', {
		collection: POSTS,
		field: 'author',
		related_collection: AUTHORS,
	});
	await createField(POSTS, { field: 'links', type: 'alias', meta: { special: ['o2m'], interface: 'list-o2m' } });
	await createUserCollection(
		LINKS,
		[
			{ field: 'url', type: 'string' },
			{ field: 'post', type: 'uuid' },
		],
		{ primaryKey: 'uuid' },
	);
	await appRequest('directus', 'POST', '/relations', {
		collection: LINKS,
		field: 'post',
		related_collection: POSTS,
		meta: { one_field: 'links' },
		schema: { on_delete: 'SET NULL' },
	});
	await historyCollection(SINGLE, { versioning: true }).then(() =>
		appRequest('directus', 'PATCH', `/collections/${SINGLE}`, { meta: { singleton: true } }),
	);

	const author = (await appRequest('directus', 'POST', `/items/${AUTHORS}`, { name: 'Ann' })).data.id;
	item = (
		await appRequest('directus', 'POST', `/items/${POSTS}`, {
			title: 'main',
			author,
			links: [{ url: 'https://a.example' }],
		})
	).data.id;
	const link = (await appRequest('directus', 'GET', `/items/${LINKS}?filter=${json({ post: { _eq: item } })}`)).data[0]
		.id;

	const version = (
		await appRequest('directus', 'POST', '/versions', { key: 'draft', name: null, collection: POSTS, item })
	).data.id;
	await appRequest('directus', 'POST', `/versions/${version}/save`, {
		title: 'draft title',
		author: { name: 'Bo' },
		links: { create: [{ url: 'https://b.example' }], update: [{ id: link, url: 'https://a2.example' }], delete: [] },
	});

	await appRequest('directus', 'PATCH', `/items/${SINGLE}`, { title: 'single main' });
	const singleId = (await appRequest('directus', 'GET', `/items/${SINGLE}`)).data.id;
	const singleVersion = (
		await appRequest('directus', 'POST', '/versions', { key: 'draft', name: null, collection: SINGLE, item: singleId })
	).data.id;
	await appRequest('directus', 'POST', `/versions/${singleVersion}/save`, { title: 'single draft' });

	reader = await createUser('directus', 'vr-reader', { role: null } as any);
}, 300_000);

afterAll(async () => {
	await cleanup();
	await closeHostDb();
}, 120_000);

/** The o2m keys of `data.links` sorted (null last) and no ETag, which hashes the body. */
function sortLinks(captured: Captured): Captured {
	const data = (captured.json as any)?.data;
	if (!Array.isArray(data?.links)) return captured;
	const links = [...data.links].sort((a, b) => (a === null ? 1 : b === null ? -1 : String(a).localeCompare(String(b))));
	const { etag: _etag, ...headers } = captured.headers;
	return { ...captured, headers, json: { ...(captured.json as object), data: { ...data, links } } };
}

describe('?version= at both apps', () => {
	const itReads = it.skipIf(!VERSION_READS);

	itReads('the delta applied: plain, nested m2o created for the read, o2m changed and created', async () => {
		const headers = await admin();
		const deep = json({ links: { _sort: ['url'] } });

		// Each read creates its own temporary link (random uuid) and returns the o2m keys in primary key order, so the
		// null of that link and the kept key come in either order, at Directus too: compare them sorted.
		await same({ path: `/items/${POSTS}/${item}?version=draft`, headers, normalize: sortLinks });
		await same({
			path: `/items/${POSTS}/${item}?version=draft&fields=id,title,author.name,links.url&deep=${deep}`,
			headers,
		});

		// Rows created only for the read are rolled back: no author "Bo", no link "b" after both reads.
		const authors = await hostDb()(AUTHORS).where({ name: 'Bo' });
		const links = await hostDb()(LINKS).where({ url: 'https://b.example' });
		expect([authors.length, links.length]).toEqual([0, 0]);
	});

	it('versionRaw merges the stored delta into the item', async () => {
		const headers = await admin();

		await same({ path: `/items/${POSTS}/${item}?version=draft&versionRaw`, headers });
		await same({ path: `/items/${POSTS}/${item}?version=draft&versionRaw=true&fields=id,title`, headers });
	});

	it('main, a list, a singleton, a missing version, a user who cannot read the item', async () => {
		const headers = await admin();

		await same({ path: `/items/${POSTS}/${item}?version=main`, headers });
		await same({ path: `/items/${POSTS}?version=draft&filter=${json({ id: { _eq: item } })}`, headers });
		if (VERSION_READS) await same({ path: `/items/${SINGLE}?version=draft`, headers });
		await same({ path: `/items/${POSTS}/${item}?version=nope`, headers });
		await same({ path: `/items/${POSTS}/${item}?version=draft`, headers: { authorization: `Bearer ${reader.token}` } });
	});
});

describe.skipIf(!VERSION_READS)('a draft that drops a file (D-264 of spec 009)', () => {
	it('reading the item with it keeps the stored file at Backoffice, Directus deletes the object', async () => {
		const ALBUMS = await historyCollection(`parity_vr_albums_${run}`, { versioning: true });
		const album = `parity_vr_album_${run}`;
		await createField('directus_files', { field: album, type: 'uuid' });
		await createField(ALBUMS, { field: 'files', type: 'alias', meta: { special: ['o2m'] } });
		await appRequest('directus', 'POST', '/relations', {
			collection: 'directus_files',
			field: album,
			related_collection: ALBUMS,
			meta: { one_field: 'files', one_deselect_action: 'delete' },
			schema: { on_delete: 'SET NULL' },
		});

		try {
			const answers = await scenario(urls(), async (ctx) => {
				const send = async (path: string, body: Record<string, unknown>) =>
					(await appRequest('directus', 'POST', path, body)).data;

				const { body, headers } = multipart([
					{ name: 'storage', value: 'local' },
					{ name: 'file', data: fixture('image-8bit.png'), filename: 'album.png', contentType: 'image/png' },
				]);
				const upload = { method: 'POST', path: '/files', headers: { ...(await admin()), ...headers }, body };
				const [file] = idsOf(await call(ctx, upload));

				const { id } = await send(`/items/${ALBUMS}`, { title: 'album', files: [file] });
				const version = await send('/versions', { key: 'draft', name: null, collection: ALBUMS, item: id });
				await send(`/versions/${version.id}/save`, { files: { create: [], update: [], delete: [file] } });

				const read = await call(ctx, { path: `/items/${ALBUMS}/${id}?version=draft`, headers: await admin() });

				const out = {
					read: read.status,
					rows: (await hostDb()('directus_files').where({ id: file })).length,
					objects: (await listObjects('local', file!)).length,
				};

				await appRequest('directus', 'DELETE', `/files/${file}`);
				return out;
			});

			expect(answers).toEqual({
				directus: { read: 200, rows: 1, objects: 0 },
				backoffice: { read: 200, rows: 1, objects: 1 },
			});
		} finally {
			await appRequest('directus', 'DELETE', `/fields/directus_files/${album}`);
		}
	});
});
