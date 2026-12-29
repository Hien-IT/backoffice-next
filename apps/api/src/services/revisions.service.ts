// Ported from DR: api/src/services/revisions.ts
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import { isSystemCollection } from '@backoffice/system-data';
import type { AbstractServiceOptions, Item, MutationOptions, PrimaryKey } from '@backoffice/types';
import { isEqual, pick, pickBy } from 'lodash-es';
import { LOCK_FIELD } from '../auth/password-policy/lockout.js';
import { ItemsService } from './items.service.js';

// A snapshot is read like any item, so it holds the mask or the hash of the first three, not a value to write back; the
// last three are set by the update itself.
const NOT_REVERTED = ['conceal', 'hash', 'encrypt', 'date-updated', 'user-updated', 'role-updated'];

const MASK = '**********';
const NUMBER_TYPES = ['integer', 'bigInteger', 'float', 'decimal'];

/** The revision of a create holds the values as they were sent: `"12"` for the 12 a number field reads. */
function isSame(value: unknown, stored: unknown, isNumber: boolean): boolean {
	if (isEqual(value, stored)) return true;
	if (value === null || stored === null || typeof value === 'object' || typeof stored === 'object') return false;

	// As text: two large numbers can be one JS number. Postgres fills a decimal up with zeros.
	const text = (value: unknown) => (isNumber ? String(value).replace(/\.0+$|(\.\d*[1-9])0+$/, '$1') : String(value));

	return text(value) === text(stored);
}

export class RevisionsService extends ItemsService {
	constructor(options: AbstractServiceOptions) {
		super('directus_revisions', options);
	}

	async revert(pk: PrimaryKey): Promise<void> {
		const revision = await super.readOne(pk);

		if (!revision) throw new ForbiddenError();

		if (!revision['data']) throw new InvalidPayloadError({ reason: `Revision doesn't contain data to revert to` });

		// Backoffice (D-266, DR 12 PR 28526): through the service of the collection and only the fields that differ. DR 11
		// wrote the whole snapshot with a plain ItemsService: the mask of a concealed field became its value, and a caller
		// whose update permission names some fields was refused for the others.
		const { PLAIN_COLLECTIONS } = await import('../operations/get-items-service.js');
		const { getService } = await import('../utils/get-service.js');
		const { accountability, knex, schema } = this;
		const collection: string = revision['collection'];

		// Backoffice: these are written through the services behind their own routes, which cast the row and clear the caches
		if (collection.startsWith('backoffice_') && isSystemCollection(collection)) {
			throw new InvalidPayloadError({ reason: `A revision of "${collection}" can't be reverted` });
		}

		const service = PLAIN_COLLECTIONS.includes(collection)
			? new ItemsService(collection, { accountability, knex, schema })
			: getService(collection, { accountability, knex, schema }, { allowGenericSystemCollections: true });

		// The caller has to read the item. What differs is told by the stored one, not by the part the caller reads, and a
		// filter hook on the read has no say in it.
		await service.readOne(revision['item'], undefined, { emitEvents: false });

		const { fields = {}, primary = '' } = schema.collections[collection] ?? {};

		// The field may be gone, and a field that is not concealed any more has its mask in the snapshot. The JSON of a binary
		// value cannot be written back.
		const names = Object.keys(revision['data']).filter((name) => {
			const field = fields[name];
			if (!field || name === LOCK_FIELD || revision['data'][name] === MASK || field.type === 'binary') return false;

			return !field.special.some((special) => NOT_REVERTED.includes(special));
		});

		// By name: `*` leaves the hidden fields out (D-209). As JSON, like the snapshot.
		const stored = new ItemsService(collection, { knex, schema });
		const query = { fields: [primary, ...names] };
		const current = JSON.parse(JSON.stringify(await stored.readOne(revision['item'], query, { emitEvents: false })));

		const changes = pickBy(
			pick(revision['data'], names),
			(value, name) => !isSame(value, current[name], NUMBER_TYPES.includes(fields[name]!.type)),
		);

		if (Object.keys(changes).length > 0) await service.updateOne(revision['item'], changes);
	}

	private setDefaultOptions(opts?: MutationOptions): MutationOptions {
		if (!opts) {
			return { autoPurgeCache: false, bypassLimits: true };
		}

		if (!('autoPurgeCache' in opts)) {
			opts.autoPurgeCache = false;
		}

		if (!('bypassLimits' in opts)) {
			opts.bypassLimits = true;
		}

		return opts;
	}

	override async createOne(data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey> {
		return super.createOne(data, this.setDefaultOptions(opts));
	}

	override async createMany(data: Partial<Item>[], opts?: MutationOptions): Promise<PrimaryKey[]> {
		return super.createMany(data, this.setDefaultOptions(opts));
	}

	override async updateOne(key: PrimaryKey, data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey> {
		return super.updateOne(key, data, this.setDefaultOptions(opts));
	}

	override async updateMany(keys: PrimaryKey[], data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey[]> {
		return super.updateMany(keys, data, this.setDefaultOptions(opts));
	}
}
