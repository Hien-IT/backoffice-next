// Backoffice (spec 042, FR-025, FR-051, contracts/api.md): the answers of a failed statement. A caller of `/api/*`
// only ever gets the filtered code (admins too); an admin's test run gets the database message.
import { createError, ErrorCode, isBackofficeError } from '@backoffice/errors';
import type { Knex } from 'knex';
import { translateDatabaseError } from '../database/errors/translate.js';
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

// Plan point 5 (approved 2026-12-19): code and status of the DR error, without the collection, field and value it names.
const NotUniqueError = createError(ErrorCode.RecordNotUnique, 'Value has to be unique.', 400);
const ForeignKeyError = createError(ErrorCode.InvalidForeignKey, 'Invalid foreign key.', 400);

/**
 * The answer of `/api/*` for a failed statement (R13): a unique or foreign key violation as the 400 of the other routes
 * without names, any other error as the 500 with the filtered code only. `translated` tells the caller which one, so the
 * database message is logged only for the 500.
 */
export async function callerError(
	error: CustomApiRunError,
	knex: Knex,
): Promise<{ answer: Error; translated: boolean }> {
	const result = await translateDatabaseError(error.cause as any, {}, knex).catch(() => null);
	// D-210.4: a composite unique index gives one error per field.
	const first = Array.isArray(result) ? result[0] : result;

	if (isBackofficeError(first, ErrorCode.RecordNotUnique)) return { answer: new NotUniqueError(), translated: true };
	if (isBackofficeError(first, ErrorCode.InvalidForeignKey)) return { answer: new ForeignKeyError(), translated: true };

	return { answer: new CustomApiDatabaseError({ database_code: error.databaseCode }), translated: false };
}
