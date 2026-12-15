// Backoffice (owner 2026-12-16, D-236): the import of a file from a URL makes the server call any address a user gives,
// so it is off unless BACKOFFICE_FILES_IMPORT_URL_ENABLED is true (DR always has it). Checked where a client asks for it (POST
// /files/import and the GraphQL import_file); FilesService.importOne stays open to extensions, which are server code.
import { useEnv } from '@backoffice/env';
import { ForbiddenError } from '@backoffice/errors';

export const isUrlImportEnabled = (): boolean => useEnv()['BACKOFFICE_FILES_IMPORT_URL_ENABLED'] === true;

export function assertUrlImportEnabled(): void {
	if (!isUrlImportEnabled()) throw new ForbiddenError({ reason: 'Importing files from a URL is turned off.' });
}
