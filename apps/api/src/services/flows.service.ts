// Ported from DR: api/src/services/flows.ts
import type { AbstractServiceOptions, FlowRaw, Item, MutationOptions, PrimaryKey } from '@backoffice/types';
import { getFlowManager } from '../flows.js';
import { validateAccess } from '../permissions/modules/validate-access/validate-access.js';
import { afterCommit } from '../utils/after-commit.js';
import { ItemsService } from './items.service.js';

export class FlowsService extends ItemsService<FlowRaw> {
	constructor(options: AbstractServiceOptions) {
		super('directus_flows', options);
	}

	override async createOne(data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey> {
		const result = await super.createOne(data, opts);

		await afterCommit(this.knex, () => getFlowManager().reload());

		return result;
	}

	override async updateMany(keys: PrimaryKey[], data: Partial<Item>, opts?: MutationOptions): Promise<PrimaryKey[]> {
		const result = await super.updateMany(keys, data, opts);

		await afterCommit(this.knex, () => getFlowManager().reload());

		return result;
	}

	override async deleteMany(keys: PrimaryKey[], opts?: MutationOptions): Promise<PrimaryKey[]> {
		// Backoffice: DR writes before the access check of super.deleteMany, so a refused delete left its mark (DR 12 PR 27800)
		if (this.accountability) {
			await validateAccess(
				{ accountability: this.accountability, action: 'delete', collection: 'directus_flows', primaryKeys: keys },
				{ knex: this.knex, schema: this.schema },
			);
		}

		// this is to prevent foreign key constraint error on directus_operations resolve/reject during cascade deletion
		await this.knex('directus_operations').update({ resolve: null, reject: null }).whereIn('flow', keys);

		const result = await super.deleteMany(keys, opts);

		await afterCommit(this.knex, () => getFlowManager().reload());

		return result;
	}
}
