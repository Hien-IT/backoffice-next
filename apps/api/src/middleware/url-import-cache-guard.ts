// Backoffice (D-236): while the import of files from a URL is off, GET /server/info says so (`files.importFromUrl`), but
// the response cache shared with DR keys it the same way at both apps, and DR answers without that flag. The read then
// skips the shared cache both ways, with the headers of a cached answer (like uploaded-extensions-cache-guard).
import url from 'url';
import type { RequestHandler } from 'express';
import { isUrlImportEnabled } from '../utils/url-import.js';

const urlImportCacheGuard: RequestHandler = (req, res, next) => {
	if (req.method === 'GET' && url.parse(req.originalUrl).pathname === '/server/info' && !isUrlImportEnabled()) {
		res.locals['skipCacheRead'] = true;
		res.locals['skipCacheWrite'] = true;
	}

	next();
};

export default urlImportCacheGuard;
