// Backoffice (D-262): a user who reads the settings by app access gets fewer fields here than at DR, but the response
// cache shared with DR keys GET /settings the same way at both apps. That read then skips the shared cache both ways, so
// the DR app never gets the short answer; the answers to admins are the same at both apps and stay cached.
import url from 'url';
import type { RequestHandler } from 'express';

const settingsCacheGuard: RequestHandler = (req, res, next) => {
	const { app, admin } = req.accountability ?? {};

	// The routes take a slash at the end and any case, and the cache key holds the path as sent
	if (app && !admin && req.method === 'GET' && /^\/settings\/?$/i.test(url.parse(req.originalUrl).pathname ?? '')) {
		res.locals['skipCacheRead'] = true;
		res.locals['skipCacheWrite'] = true;
	}

	next();
};

export default settingsCacheGuard;
