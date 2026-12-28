// Ported from DR: api/src/services/revisions.ts
import { ForbiddenError, InvalidPayloadError } from '@backoffice/errors';
import type { AbstractServiceOptions, Item, MutationOptions, PrimaryKey } from '@backoffice/types';
import { isEqual, pickBy } from 'lodash-es';
import { LOCK_FIELD } from '../auth/password-policy/lockout.js';
import { ItemsService } from './items.service.js';

// A snapshot is read like any item, so it holds the mask or the hash of the first three, not a value to write back; the
// last three are set by the update itself.
const NOT_REVERTED = ['conceal', 'hash', 'encrypt', 'date-updated', 'user-updated', 'role-updated'];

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
		const { getService } = await import('../utils/get-service.js');

		const service = getService(
			revision['collection'],
			{ accountability: this.accountability, knex: this.knex, schema: this.schema },
			{ allowGenericSystemCollections: true },
		);

		const fields = this.schema.collections[revision['collection']]?.fields;
		const current = await service.readOne(revision['item']);

		const changes = pickBy(
			revision['data'],
			(value, field) =>
				field !== LOCK_FIELD &&
				!fields?.[field]?.special.some((special) => NOT_REVERTED.includes(special)) &&
				!isEqual(value, current[field]),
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
