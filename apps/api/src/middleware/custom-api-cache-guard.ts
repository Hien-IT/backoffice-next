// Backoffice (spec 042, FR-054, research R12): while Custom API is on, `/api/*` and `/backoffice/custom-apis*` never go
// through the response cache shared with DR, read or write (`res.locals.cache = false` of the controllers only stops the
// write, and the read runs before them). Off: nothing changes, so an extension named `api` keeps its cache (SC-015).
import url from 'url';
import type { RequestHandler } from 'express';
import { isCustomApiEnabled } from '../custom-api/enabled.js';

export const isCustomApiPath = (pathname: string | null | undefined): boolean =>
	!!pathname && (pathname === '/api' || pathname.startsWith('/api/') || pathname.startsWith('/backoffice/custom-apis'));

const customApiCacheGuard: RequestHandler = (req, res, next) => {
	if (isCustomApiEnabled() && isCustomApiPath(url.parse(req.originalUrl).pathname)) {
		res.locals['skipCacheRead'] = true;
		res.locals['skipCacheWrite'] = true;
	}

	next();
};

export default customApiCacheGuard;
