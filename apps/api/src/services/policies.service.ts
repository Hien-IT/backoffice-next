// Ported from directus/api/src/services/policies.ts
import { InvalidPayloadError } from '@backoffice/errors';
import type { AbstractServiceOptions, MutationOptions, Policy, PrimaryKey } from '@backoffice/types';
import { UserIntegrityCheckFlag } from '@backoffice/types';
import { getMatch } from 'ip-matching';
import { clearSystemCache } from '../cache.js';
import { reloadDefinitions } from '../custom-api/definitions.js';
import { clearCache as clearPermissionsCache } from '../permissions/cache.js';
import { transaction } from '../utils/transaction.js';
import { removePolicies } from './backoffice-endpoints.service.js';
import { ItemsService } from './items.service.js';

export class PoliciesService extends ItemsService<Policy> {
	constructor(options: AbstractServiceOptions) {
		super('directus_policies', options);
	}

	private async clearCaches(opts?: MutationOptions) {
		await clearSystemCache({ autoPurgeCache: opts?.autoPurgeCache });

		if (this.cache && opts?.autoPurgeCache !== false) {
			await this.cache.clear();
		}
	}

	private isIpAccessValid(value?: any[] | null): boolean {
		if (value === undefined) return false;
		if (value === null) return true;
		if (Array.isArray(value) && value.length === 0) return true;

		for (const ip of value) {
			if (typeof ip !== 'string' || ip.includes('*')) return false;

			try {
				const match = getMatch(ip);
				if (match.type == 'IPMask') return false;
			} catch {
				return false;
			}
		}

		return true;
	}

	private assertValidIpAccess(partialItem: Partial<Policy>): void {
		if ('ip_access' in partialItem && !this.isIpAccessValid(partialItem['ip_access'])) {
			throw new InvalidPayloadError({
				reason: 'IP Access contains an incorrect value. Valid values are: IP addresses, IP ranges and CIDR blocks',
			});
		}
	}

	override async createOne(data: Partial<Policy>, opts: MutationOptions = {}): Promise<PrimaryKey> {
		this.assertValidIpAccess(data);

		// A policy has been created, but the attachment to a user/role happens in the AccessService,
		// so no need to check user integrity

		const result = await super.createOne(data, opts);

		// TODO is this necessary? Since the attachment should be handled in the AccessService
		// A new policy has created, clear the permissions cache
		await clearPermissionsCache();

		return result;
	}

	override async updateMany(
		keys: PrimaryKey[],
		data: Partial<Policy>,
		opts: MutationOptions = {},
	): Promise<PrimaryKey[]> {
		this.assertValidIpAccess(data);

		if ('admin_access' in data) {
			let flags = UserIntegrityCheckFlag.RemainingAdmins;

			if (data['admin_access'] === true) {
				// Only need to perform a full user count if the policy allows admin access
				flags |= UserIntegrityCheckFlag.All;
			}

			opts.userIntegrityCheckFlags = (opts.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None) | flags;
		}

		if ('app_access' in data) {
			opts.userIntegrityCheckFlags =
				(opts.userIntegrityCheckFlags ?? UserIntegrityCheckFlag.None) | UserIntegrityCheckFlag.UserLimits;
		}

		if (opts.userIntegrityCheckFlags) opts.onRequireUserIntegrityCheck?.(opts.userIntegrityCheckFlags);

		const result = await super.updateMany(keys, data, opts);

		if ('admin_access' in data || 'app_access' in data || 'ip_access' in data || 'enforce_tfa' in data) {
			// Some relevant properties on policies have been updated, clear the caches
			await this.clearCaches(opts);
		}

		return result;
	}

	override async deleteMany(keys: PrimaryKey[], opts: MutationOptions = {}): Promise<PrimaryKey[]> {
		opts.userIntegrityCheckFlags = UserIntegrityCheckFlag.All;
		opts.onRequireUserIntegrityCheck?.(opts.userIntegrityCheckFlags);

		// Backoffice (spec 042, D-237, R11): the ids also leave the `policies` list of every Custom API endpoint, in the
		// same transaction as the delete (the DR delete runs through ItemsService on that transaction); the definitions
		// reload on every replica after the commit.
		let endpointsChanged = 0;

		const result = await transaction(this.knex, async (trx) => {
			endpointsChanged = await removePolicies(trx, keys);

			const service = new ItemsService<Policy>('directus_policies', {
				knex: trx,
				schema: this.schema,
				accountability: this.accountability,
			});

			return service.deleteMany(keys, opts);
		});

		if (endpointsChanged > 0) await reloadDefinitions();

		// Backoffice (spec 025, FR-021): the import/export permission rows of the policies (no foreign key cascades them;
		// the table is there once start passed, test databases may lack it).
		if (await this.knex.schema.hasTable('backoffice_permissions')) {
			await this.knex('backoffice_permissions').whereIn('policy', keys).delete();
		}

		// TODO is this necessary? Since the detachment should be handled in the AccessService
		// Some policies have been deleted, clear the permissions cache
		await this.clearCaches(opts);

		return result;
	}
}
