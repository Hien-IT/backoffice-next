// Ported from DR: api/src/request/is-denied-ip.ts
import { isIPv6 } from 'node:net';
import { useEnv } from '@backoffice/env';
import { IpBlocklist } from '@backoffice/utils/node';
import { useLogger } from '../logger/index.js';

export function isDeniedIp(ip: string): boolean {
	const env = useEnv();
	const logger = useLogger();

	const ipDenyList = env['IMPORT_IP_DENY_LIST'] as string[];
	if (ipDenyList.length === 0) return false;

	const blockList = new IpBlocklist();
	let blockNetworkInterfaces = false;

	try {
		for (const blockNetworkRaw of ipDenyList) {
			const blockNetwork = blockNetworkRaw.trim();

			if (blockNetwork === '0.0.0.0') {
				blockNetworkInterfaces = true;
				continue;
			}

			if (blockNetwork.includes('-')) {
				blockList.parseRange(blockNetwork);
				continue;
			}

			if (blockNetwork.includes('/')) {
				blockList.parseSubnet(blockNetwork);
				continue;
			}

			blockList.parseAddress(blockNetwork);
		}

		if (blockNetworkInterfaces) {
			blockList.addLocalNetworkInterfaces();

			// Backoffice (D-248): connecting to the unspecified address reaches this machine too (DR 12 PR 27606)
			blockList.parseSubnet('0.0.0.0/8');
			blockList.parseAddress('::');
		}
	} catch (error) {
		// error adding blocked ranges to the blocklist
		logger.warn(`Cannot verify IP address due to invalid "IMPORT_IP_DENY_LIST" config`);
		logger.warn(error);
		return true;
	}

	const embedded = isIPv6(ip) ? getEmbeddedIpv4(ip) : null;

	return blockList.checkAddress(ip) || (embedded !== null && blockList.checkAddress(embedded));
}

/**
 * Backoffice (D-248): the IPv4 address inside an IPv4-compatible (`::a.b.c.d`), NAT64 (`64:ff9b::/96`) or 6to4
 * (`2002::/16`) address, so the IPv4 rules cover these forms too (DR 12 PR 27698). Node maps `::ffff:a.b.c.d` itself. Not in
 * IpBlocklist: that class is also the allow list of `ip_access`, which must not grow.
 */
function getEmbeddedIpv4(address: string): string | null {
	// The URL parser writes every form as hex groups
	const [head = '', tail] = new URL(`http://[${address.split('%')[0]}]`).hostname.slice(1, -1).split('::');
	const left = head ? head.split(':') : [];
	const right = tail ? tail.split(':') : [];
	const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right].map((g) => parseInt(g, 16));

	const prefix = groups.slice(0, 6).join(':');
	const nat64 = [0x64, 0xff9b, 0, 0, 0, 0].join(':');

	let pair: number[];
	if (prefix === '0:0:0:0:0:0' || prefix === nat64) pair = groups.slice(6);
	else if (groups[0] === 0x2002) pair = groups.slice(1, 3);
	else return null;

	return pair.flatMap((group) => [group >> 8, group & 0xff]).join('.');
}
