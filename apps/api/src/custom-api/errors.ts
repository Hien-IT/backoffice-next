// Backoffice (spec 042, FR-025, FR-051, contracts/api.md): the two answers of a failed statement. A caller of
// `/api/*` only ever gets the filtered code (admins too); an admin's test run gets the database message.
import { createError, ErrorCode } from '@backoffice/errors';
import type { CustomApiRunError } from './runner.js';

export interface DatabaseCodeExtensions {
	database_code: string;
}

export const CustomApiDatabaseError = createError<DatabaseCodeExtensions>(
	ErrorCode.Internal,
	'An unexpected error occurred.',
	500,
);

const TestRunError = createError<DatabaseCodeExtensions>(ErrorCode.InvalidQuery, 'The statement failed.', 400);

/** 400 INVALID_QUERY with the database message, for the test run only (plan point 7). */
export function testRunError(error: CustomApiRunError): InstanceType<typeof TestRunError> {
	const answer = new TestRunError({ database_code: error.databaseCode });
	answer.message = error.message;
	return answer;
}
