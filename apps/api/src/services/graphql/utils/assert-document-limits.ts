// Backoffice (D-255, spec 011): the size and single-use limits of a GraphQL document, checked before the schema is
// built and before DR's validation rules run.
import { useEnv } from '@backoffice/env';
import type { DocumentNode, FieldNode, SelectionSetNode } from 'graphql';
import { getOperationAST, GraphQLError, Kind } from 'graphql';
import { GraphQLValidationError } from '../errors/validation.js';

/** Open to callers without a login, and each call hashes, mails, creates a user or counts a login attempt. */
const SINGLE_USE_MUTATIONS = [
	'auth_login',
	'auth_password_request',
	'auth_password_reset',
	'users_invite_accept',
	'users_register',
];

type CountSet = (set: SelectionSetNode) => number;

/** Counts a selection set with its fragments expanded; each fragment is walked once, so the time is linear. */
function counter(document: DocumentNode, ofField: (field: FieldNode, countSet: CountSet) => number): CountSet {
	const fragments = new Map(
		document.definitions.flatMap((node) =>
			node.kind === Kind.FRAGMENT_DEFINITION ? [[node.name.value, node.selectionSet] as const] : [],
		),
	);

	const known = new Map<string, number>();

	const countSet: CountSet = (set) =>
		set.selections.reduce((total, node) => {
			if (node.kind === Kind.FIELD) return total + ofField(node, countSet);
			if (node.kind === Kind.INLINE_FRAGMENT) return total + countSet(node.selectionSet);

			const name = node.name.value;

			if (!known.has(name)) {
				known.set(name, 0); // a cycle ends here; NoFragmentCycles refuses it
				if (fragments.has(name)) known.set(name, countSet(fragments.get(name)!));
			}

			return total + known.get(name)!;
		}, 0);

	return countSet;
}

/**
 * - Fields: with its fragments expanded a query may select as many fields as a query without fragments can have
 *   tokens (`GRAPHQL_QUERY_TOKEN_LIMIT`); fragments that spread fragments grow exponentially otherwise.
 * - Mutations: aliases must not turn one request into many login attempts, mails or users.
 */
export function assertDocumentLimits(document: DocumentNode, operationName?: string | null): void {
	const operation = getOperationAST(document, operationName);
	if (!operation) return; // validate and execute give the error

	const errors: GraphQLError[] = [];
	const limit = Number(useEnv()['GRAPHQL_QUERY_TOKEN_LIMIT']);

	const fields = counter(document, (field, countSet) => 1 + (field.selectionSet ? countSet(field.selectionSet) : 0));

	try {
		if (fields(operation.selectionSet) > limit) {
			errors.push(new GraphQLError(`The query selects more than ${limit} fields with its fragments expanded.`));
		}

		if (operation.operation === 'mutation') {
			for (const name of SINGLE_USE_MUTATIONS) {
				const uses = counter(document, (field) => (field.name.value === name ? 1 : 0));

				if (uses(operation.selectionSet) > 1) {
					errors.push(new GraphQLError(`"${name}" can only be used once in a request.`));
				}
			}
		}
	} catch (error) {
		// About 1,500 levels, only possible with fragments that spread each other: too deep for the stack
		if (!(error instanceof RangeError)) throw error;
		errors.push(new GraphQLError('The query is nested too deeply.'));
	}

	if (errors.length > 0) throw new GraphQLValidationError({ errors });
}
