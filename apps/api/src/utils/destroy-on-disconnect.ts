// Backoffice (DR 12 #28076): a stream opened while the request awaited storage holds a storage connection until it is
// read or destroyed. A `close` of the response that fired during that await is not replayed to a listener added
// afterwards, so check the response first.
import type { Response } from 'express';

/**
 * Runs `destroy` when the client leaves before the response is fully written. Returns true when the client is
 * already gone (`destroy` has run): the caller must not pipe into the response.
 */
export function destroyOnDisconnect(res: Response, destroy: () => void): boolean {
	if (res.closed || res.destroyed) {
		destroy();
		return true;
	}

	res.on('close', () => {
		if (!res.writableEnded) destroy();
	});

	return false;
}
