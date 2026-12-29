// Ported from DR: packages/types/src/items.ts
import type { Knex } from 'knex';
import type { BackofficeError } from './error.js';
import type { EventContext } from './events.js';
import type { PermissionsAction } from './permissions.js';
import type { UserIntegrityCheckFlag } from './users.js';

export type Item = Record<string, any>;

export type PrimaryKey = string | number;

export type Alterations<T extends Item = Item, K extends keyof T | undefined = undefined> = {
	create: Partial<T>[];
	update: (K extends keyof T ? Partial<T> & Pick<T, K> : Partial<T>)[];
	delete: (K extends keyof T ? T[K] : PrimaryKey)[];
};

export type ActionEventParams = {
	event: string | string[];
	meta: Record<string, any>;
	context: EventContext;
};

export type MutationTracker = {
	trackMutations: (count: number) => void;
	getCount: () => number;
};

export type QueryOptions = {
	stripNonRequested?: boolean;
	permissionsAction?: PermissionsAction;
	emitEvents?: boolean;
};

export type DefaultOverwrite = {
	_user: string;
	_date: string;
	[key: string]: DefaultOverwrite | DefaultOverwrite[] | any;
};

export type MutationOptions = {
	/**
	 * Callback function that's fired whenever a item is made in the mutation
	 */
	onItemCreate?: ((collection: string, pk: PrimaryKey) => void) | undefined;

	/**
	 * Callback function that's fired whenever a revision is made in the mutation
	 */
	onRevisionCreate?: ((pk: PrimaryKey) => void) | undefined;

	/**
	 * Flag to disable the auto purging of the cache. Is ignored when CACHE_AUTO_PURGE isn't enabled.
	 */
	autoPurgeCache?: false | undefined;

	/**
	 * Flag to disable the auto purging of the system cache.
	 */
	autoPurgeSystemCache?: false | undefined;

	/**
	 * Allow disabling the emitting of hooks. Useful if a custom hook is fired (like files.upload)
	 */
	emitEvents?: boolean | undefined;

	/**
	 * To bypass the emitting of action events if emitEvents is enabled
	 * Can be used to queue up the nested events from item service's create, update and delete
	 */
	bypassEmitAction?: ((params: ActionEventParams) => void) | undefined;

	/**
	 * To bypass limits so that functions would work as intended
	 */
	bypassLimits?: boolean | undefined;

	/**
	 * Skips the creation of accountability and revision entries
	 */
	skipTracking?: boolean | undefined;

	/**
	 * Skips the overwriting of defaults like user-created
	 */
	overwriteDefaults?: DefaultOverwrite | undefined;

	/**
	 * To keep track of mutation limits
	 */
	mutationTracker?: MutationTracker | undefined;

	/*
	 * The validation error to throw right before the mutation takes place
	 */
	// Backoffice (spec 035, D-218.1, research R3): a list when a password breaks several password policy rules (one error
	// per rule); the error handler answers every element in `errors`.
	preMutationError?: BackofficeError<unknown> | BackofficeError<unknown>[] | undefined;

	/**
	 * Backoffice (spec 035, FR-058, research R13): set by the password reset, so the user of the token is not held by the
	 * Min Age Days rule of the password policies even when the request carries that user's own session.
	 */
	bypassPasswordMinAge?: boolean | undefined;

	/**
	 * Backoffice (spec 009, D-264): set by the Update Data operation of a flow, so an e-mail sent back unchanged ends no
	 * session: a flow that syncs the users sends it at every run. `PATCH /users` and the SSO logins end them, as DR does.
	 */
	sameEmailKeepsSessions?: boolean | undefined;

	/**
	 * Backoffice (spec 005, D-229): read the keys of `updateByQuery`/`deleteByQuery` without the caller's read permission,
	 * like DR 11. Set by the cascades whose filter the server builds (role delete, nested o2m, field, collection and
	 * extension cleanup); a query sent by the client is read with the caller's read permission.
	 */
	bypassKeysReadCheck?: boolean | undefined;

	/**
	 * Backoffice (D-260 of spec 010, D-261 of spec 008): runs in the transaction of `updateMany` once the rows are written.
	 */
	onUpdated?: ((knex: Knex) => Promise<void>) | undefined;

	bypassAutoIncrementSequenceReset?: boolean;

	/**
	 * Indicate that the top level mutation needs to perform a user integrity check before commiting the transaction
	 * This is a combination of flags
	 * @see UserIntegrityCheckFlag
	 */
	userIntegrityCheckFlags?: UserIntegrityCheckFlag;

	/**
	 * Callback function that is called whenever a mutation requires a user integrity check to be made
	 */
	onRequireUserIntegrityCheck?: ((flags: UserIntegrityCheckFlag) => void) | undefined;
};

export type FieldMutationOptions = MutationOptions & {
	attemptConcurrentIndex?: boolean;
};
