// Ported from DR: api/src/services/operations.ts
import type { AbstractServiceOptions, Item, MutationOptions, OperationRaw, PrimaryKey } from '@backoffice/types';
import { getFlowManager } from '../flows.js';
import { afterCommit } from '../utils/after-commit.js';
import { ItemsService } from './items.service.js';

export class OperationsService extends ItemsService<OperationRaw> {
	constructor(options: AbstractServiceOptions) {
		super('directus_operations', options);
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
		const result = await super.deleteMany(keys, opts);

		await afterCommit(this.knex, () => getFlowManager().reload());

		return result;
	}
}
