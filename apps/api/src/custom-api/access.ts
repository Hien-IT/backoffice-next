// Backoffice (spec 042, FR-050, research R10): who may call an endpoint. Admins always; anyone else needs one of the
// endpoint's access policies among their own, filtered by IP like everywhere else (fetchPolicies, cached per user,
// roles and IP by the shared permissions cache).
import type { Accountability } from '@backoffice/types';
import { fetchPolicies } from '../permissions/lib/fetch-policies.js';
import type { Context } from '../permissions/types.js';
import type { Endpoint } from './types.js';

export async function canCall(endpoint: Pick<Endpoint, 'policies'>, accountability: Accountability, context: Context) {
	if (accountability.admin) return true;
	if (endpoint.policies.length === 0) return false;

	const policies = await fetchPolicies(accountability, context);
	return endpoint.policies.some((id) => policies.includes(id));
}
