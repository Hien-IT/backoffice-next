// Ported from DR: api/src/flows.ts
import { Action } from '@backoffice/constants';
import { useEnv } from '@backoffice/env';
import { ForbiddenError } from '@backoffice/errors';
import { isSystemCollection } from '@backoffice/system-data';
import type {
	Accountability,
	ActionHandler,
	FilterHandler,
	Flow,
	Operation,
	OperationHandler,
	PrimaryKey,
	SchemaOverview,
} from '@backoffice/types';
import { applyOptionsData, deepMap, getRedactedString, isValidJSON, parseJSON, toArray } from '@backoffice/utils';
import type { Knex } from 'knex';
import { pick } from 'lodash-es';
import { get } from 'micromustache';
import PQueue from 'p-queue';
import { useBus } from './bus/index.js';
import getDatabase from './database/index.js';
import emitter from './emitter.js';
import { useLogger } from './logger/index.js';
import { fetchPermissions } from './permissions/lib/fetch-permissions.js';
import { fetchPolicies } from './permissions/lib/fetch-policies.js';
import { ActivityService } from './services/activity.service.js';
import { FlowsService } from './services/flows.service.js';
import * as services from './services/index.js';
import { RevisionsService } from './services/revisions.service.js';
import type { EventHandler } from './types/index.js';
import { operations } from './operations/index.js';
import { getSchema } from './schema/get-database-schema.js';
import { writeProvisionally } from './utils/after-commit.js';
import { constructFlowTree } from './utils/construct-flow-tree.js';
import { getService } from './utils/get-service.js';
import { redactObject } from './utils/redact-object.js';
import { scheduleSynchronizedJob, validateCron } from './utils/schedule.js';

let flowManager: FlowManager | undefined;

export function getFlowManager(): FlowManager {
	if (flowManager) {
		return flowManager;
	}

	flowManager = new FlowManager();

	return flowManager;
}

type TriggerHandler = {
	id: string;
	events: EventHandler[];
};

const WRITE_OPERATIONS = ['item-create', 'item-update', 'item-delete'];

const TRIGGER_KEY = '$trigger';
const ACCOUNTABILITY_KEY = '$accountability';
const LAST_KEY = '$last';
const ENV_KEY = '$env';

// Backoffice (D-265, DR 12 PR 28486): the key paths redacted in the run log (its step options too) and for the Log
// operation. A webhook puts the request body under `body`, and a client decides how deep in it a secret stands; DR 11
// only looks right below `payload`.
const SECRET_KEYS = [
	['**', 'headers', 'authorization'],
	['**', 'headers', 'cookie'],
	['**', 'query', 'access_token'],
	...['payload', 'body'].flatMap((root) =>
		[
			'password',
			'token',
			'tfa_secret',
			'external_identifier',
			'auth_data',
			'credentials',
			'ai_openai_api_key',
			'ai_anthropic_api_key',
			'ai_google_api_key',
			'ai_openai_compatible_api_key',
		].map((key) => ['**', root, '**', key]),
	),
];

interface FlowMessage {
	type: 'reload';
}

class FlowManager {
	private isLoaded = false;

	private flows: Record<string, Flow> = {};
	private operations: Map<string, OperationHandler> = new Map();

	private triggerHandlers: TriggerHandler[] = [];
	private operationFlowHandlers: Record<string, any> = {};
	private webhookFlowHandlers: Record<string, any> = {};

	private reloadQueue = new PQueue({ concurrency: 1 });
	private envs: Record<string, any>;

	constructor() {
		const env = useEnv();

		this.envs = env['FLOWS_ENV_ALLOW_LIST'] ? pick(env, toArray(env['FLOWS_ENV_ALLOW_LIST'] as string)) : {};

		const messenger = useBus();
		const logger = useLogger();

		messenger.subscribe<FlowMessage>('flows', (event) => {
			if (event.type === 'reload') {
				this.reloadQueue.add(async () => {
					if (this.isLoaded) {
						await this.unload();
						await this.load();
					} else {
						logger.warn('Flows have to be loaded before they can be reloaded');
					}
				});
			}
		});
	}

	public async initialize(): Promise<void> {
		// Backoffice: DR registers its built-in operations in ExtensionManager.initialize(), which runs right
		// before this and does the same here since spec 020; registering them here too keeps this manager usable on its
		// own (feature 009 research R2).
		for (const operation of operations) this.addOperation(operation.id, operation.handler);

		if (!this.isLoaded) {
			await this.load();
		}
	}

	public async reload(): Promise<void> {
		const messenger = useBus();

		messenger.publish<FlowMessage>('flows', { type: 'reload' });
	}

	public addOperation(id: string, operation: OperationHandler): void {
		this.operations.set(id, operation);
	}

	public removeOperation(id: string): void {
		this.operations.delete(id);
	}

	public async runOperationFlow(id: string, data: unknown, context: Record<string, unknown>): Promise<unknown> {
		if (this.reloadQueue.pending > 0) await this.reloadQueue.onIdle();

		const logger = useLogger();

		if (!(id in this.operationFlowHandlers)) {
			logger.warn(`Couldn't find operation triggered flow with id "${id}"`);
			return null;
		}

		const handler = this.operationFlowHandlers[id];

		return handler(data, context);
	}

	public async runWebhookFlow(
		id: string,
		data: unknown,
		context: { schema: SchemaOverview; accountability: Accountability | undefined } & Record<string, unknown>,
	): Promise<{ result: unknown; cacheEnabled?: boolean }> {
		if (this.reloadQueue.pending > 0) await this.reloadQueue.onIdle();

		const logger = useLogger();

		if (!(id in this.webhookFlowHandlers)) {
			logger.warn(`Couldn't find webhook or manual triggered flow with id "${id}"`);
			throw new ForbiddenError();
		}

		const handler = this.webhookFlowHandlers[id];

		return handler(data, context);
	}

	public getFlow(id: string): Flow | undefined {
		return this.flows[id];
	}

	// Backoffice (spec 040, R10): read-only count of the flows this instance has loaded, for the status page; waits
	// for a queued reload like runOperationFlow.
	public async loadedCount(): Promise<number> {
		if (this.reloadQueue.pending > 0) await this.reloadQueue.onIdle();

		return Object.keys(this.flows).length;
	}

	private async load(): Promise<void> {
		const logger = useLogger();

		const flowsService = new FlowsService({ knex: getDatabase(), schema: await getSchema() });

		const flows = await flowsService.readByQuery({
			filter: { status: { _eq: 'active' } },
			fields: ['*', 'operations.*'],
			limit: -1,
		});

		const flowTrees = flows.map((flow) => constructFlowTree(flow));

		for (const flow of flowTrees) {
			this.flows[flow.id] = flow;

			if (flow.trigger === 'event') {
				let events: string[] = [];

				if (flow.options?.['scope']) {
					events = toArray(flow.options['scope'])
						.map((scope: string) => {
							if (['items.create', 'items.update', 'items.delete'].includes(scope)) {
								if (!flow.options?.['collections']) return [];

								return toArray(flow.options['collections']).map((collection: string) => {
									if (isSystemCollection(collection)) {
										const action = scope.split('.')[1];
										return collection.substring(9) + '.' + action;
									}

									return `${collection}.${scope}`;
								});
							}

							return scope;
						})
						.flat();
				}

				if (flow.options['type'] === 'filter') {
					const handler: FilterHandler = (payload, meta, context) =>
						this.executeFlow(
							flow,
							{ payload, ...meta },
							{
								accountability: context['accountability'],
								database: context['database'],
								getSchema: context['schema'] ? () => context['schema'] : getSchema,
							},
						);

					events.forEach((event) => emitter.onFilter(event, handler));

					this.triggerHandlers.push({
						id: flow.id,
						events: events.map((event) => ({ type: 'filter', name: event, handler })),
					});
				} else if (flow.options['type'] === 'action') {
					const handler: ActionHandler = (meta, context) =>
						this.executeFlow(flow, meta, {
							accountability: context['accountability'],
							database: getDatabase(),
							getSchema: context['schema'] ? () => context['schema'] : getSchema,
						});

					events.forEach((event) => emitter.onAction(event, handler));

					this.triggerHandlers.push({
						id: flow.id,
						events: events.map((event) => ({ type: 'action', name: event, handler })),
					});
				}
			} else if (flow.trigger === 'schedule') {
				if (validateCron(flow.options['cron'])) {
					const job = scheduleSynchronizedJob(flow.id, flow.options['cron'], async () => {
						try {
							await this.executeFlow(flow);
						} catch (error: any) {
							logger.error(error);
						}
					});

					this.triggerHandlers.push({ id: flow.id, events: [{ type: flow.trigger, job }] });
				} else {
					logger.warn(`Couldn't register cron trigger. Provided cron is invalid: ${flow.options['cron']}`);
				}
			} else if (flow.trigger === 'operation') {
				const handler = (data: unknown, context: Record<string, unknown>) => this.executeFlow(flow, data, context);

				this.operationFlowHandlers[flow.id] = handler;
			} else if (flow.trigger === 'webhook') {
				const method = flow.options?.['method'] ?? 'GET';

				const handler = async (data: unknown, context: Record<string, unknown>) => {
					let cacheEnabled = true;

					if (method === 'GET') {
						cacheEnabled = flow.options['cacheEnabled'] !== false;
					}

					if (flow.options['async']) {
						this.executeFlow(flow, data, context);
						return { result: undefined, cacheEnabled };
					} else {
						return { result: await this.executeFlow(flow, data, context), cacheEnabled };
					}
				};

				// Default return to $last for webhooks
				flow.options['return'] = flow.options['return'] ?? '$last';

				this.webhookFlowHandlers[`${method}-${flow.id}`] = handler;
			} else if (flow.trigger === 'manual') {
				const handler = async (data: unknown, context: Record<string, unknown>) => {
					const enabledCollections = flow.options?.['collections'] ?? [];
					const requireSelection = flow.options?.['requireSelection'] ?? true;
					const targetCollection = (data as Record<string, any>)?.['body'].collection;
					const targetKeys = (data as Record<string, any>)?.['body'].keys;

					if (!targetCollection) {
						logger.warn(`Manual trigger requires "collection" to be specified in the payload`);
						throw new ForbiddenError();
					}

					if (enabledCollections.length === 0) {
						logger.warn(`There is no collections configured for this manual trigger`);
						throw new ForbiddenError();
					}

					if (!enabledCollections.includes(targetCollection)) {
						logger.warn(`Specified collection must be one of: ${enabledCollections.join(', ')}.`);
						throw new ForbiddenError();
					}

					if (requireSelection && (!targetKeys || !Array.isArray(targetKeys))) {
						logger.warn(`Manual trigger requires "keys" to be specified in the payload`);
						throw new ForbiddenError();
					}

					if (requireSelection && targetKeys.length === 0) {
						logger.warn(`Manual trigger requires at least one key to be specified in the payload`);
						throw new ForbiddenError();
					}

					const accountability = context?.['accountability'] as Accountability | undefined;

					// Backoffice (D-256, spec 009): a request without a login carries the default accountability, never
					// undefined, so DR's `!accountability` alone let it through. An `authenticate` hook may sign in an admin
					// without a user.
					if (!accountability || (!accountability.user && !accountability.role && !accountability.admin)) {
						logger.warn(`Manual flows are only triggerable when authenticated`);
						throw new ForbiddenError();
					}

					if (accountability.admin === false) {
						const database = (context['database'] as Knex) ?? getDatabase();
						const schema = (context['schema'] as SchemaOverview) ?? (await getSchema({ database }));

						const policies = await fetchPolicies(accountability, { schema, knex: database });

						const permissions = await fetchPermissions(
							{
								policies,
								accountability,
								action: 'read',
								collections: [targetCollection],
							},
							{ schema, knex: database },
						);

						if (permissions.length === 0) {
							logger.warn(`Triggering ${targetCollection} is not allowed`);
							throw new ForbiddenError();
						}

						if (Array.isArray(targetKeys) && targetKeys.length > 0) {
							const service = getService(targetCollection, { schema, accountability, knex: database });
							const primaryField = schema.collections[targetCollection]!.primary;

							const keys = await service.readMany(
								targetKeys,
								{ fields: [primaryField] },
								{
									emitEvents: false,
								},
							);

							const allowedKeys: PrimaryKey[] = keys.map((key) => String(key[primaryField]));

							if (targetKeys.some((key: PrimaryKey) => !allowedKeys.includes(String(key)))) {
								logger.warn(`Triggering keys ${targetKeys} is not allowed`);
								throw new ForbiddenError();
							}
						}
					}

					if (flow.options['async']) {
						this.executeFlow(flow, data, context);
						return { result: undefined };
					} else {
						return { result: await this.executeFlow(flow, data, context) };
					}
				};

				// Default return to $last for manual
				flow.options['return'] = '$last';

				this.webhookFlowHandlers[`POST-${flow.id}`] = handler;
			}
		}

		// Backoffice: the clock of the scheduled flows is only shared through Redis; with the memory store every
		// instance of either app runs each tick (spec FR-011, plan Complexity Tracking IV).
		if (
			useEnv()['SYNCHRONIZATION_STORE'] !== 'redis' &&
			this.triggerHandlers.some((trigger) => trigger.events.some((event) => event.type === 'schedule'))
		) {
			logger.warn('Backoffice: SYNCHRONIZATION_STORE is not redis; scheduled flows run on every instance');
		}

		this.isLoaded = true;
	}

	// Backoffice: public so that app.ts stops the cron jobs on SIGTERM (spec FR-010); DR relies on pm2.
	public async unload(): Promise<void> {
		for (const trigger of this.triggerHandlers) {
			for (const event of trigger.events) {
				switch (event.type) {
					case 'filter':
						emitter.offFilter(event.name, event.handler);
						break;
					case 'action':
						emitter.offAction(event.name, event.handler);
						break;
					case 'schedule':
						await event.job.stop();
						break;
				}
			}
		}

		this.flows = {};
		this.triggerHandlers = [];
		this.operationFlowHandlers = {};
		this.webhookFlowHandlers = {};

		this.isLoaded = false;
	}

	private async executeFlow(flow: Flow, data: unknown = null, context: Record<string, unknown> = {}): Promise<unknown> {
		const database = (context['database'] as Knex) ?? getDatabase();
		const schema = (context['schema'] as SchemaOverview) ?? (await getSchema({ database }));

		const keyedData: Record<string, unknown> = {
			[TRIGGER_KEY]: data,
			[LAST_KEY]: data,
			[ACCOUNTABILITY_KEY]: context?.['accountability'] ?? null,
			[ENV_KEY]: this.envs,
		};

		context['flow'] ??= flow;

		let nextOperation = flow.operation;
		let lastOperationStatus: 'resolve' | 'reject' | 'unknown' = 'unknown';

		const steps: {
			operation: string;
			key: string;
			status: 'resolve' | 'reject' | 'unknown';
			options: Record<string, any> | null;
		}[] = [];

		while (nextOperation !== null) {
			const { successor, data, status, options } = await this.executeOperation(nextOperation, keyedData, context);

			keyedData[nextOperation.key] = data;
			keyedData[LAST_KEY] = data;
			lastOperationStatus = status;
			steps.push({ operation: nextOperation!.id, key: nextOperation.key, status, options });

			nextOperation = successor;
		}

		if (flow.accountability !== null) {
			const activityService = new ActivityService({
				knex: database,
				schema: schema,
			});

			const accountability = context?.['accountability'] as Accountability | undefined;

			const activity = await activityService.createOne({
				action: Action.RUN,
				user: accountability?.user ?? null,
				collection: 'directus_flows',
				ip: accountability?.ip ?? null,
				user_agent: accountability?.userAgent ?? null,
				origin: accountability?.origin ?? null,
				item: flow.id,
			});

			if (flow.accountability === 'all') {
				const revisionsService = new RevisionsService({
					knex: database,
					schema: schema,
				});

				await revisionsService.createOne({
					activity: activity,
					collection: 'directus_flows',
					item: flow.id,
					data: {
						steps: steps.map((step) => redactObject(step, { keys: SECRET_KEYS, values: this.envs }, getRedactedString)),
						data: redactObject(keyedData, { keys: SECRET_KEYS, values: this.envs }, getRedactedString),
					},
				});
			}
		}

		if (
			(flow.trigger === 'manual' || flow.trigger === 'webhook') &&
			flow.options['async'] !== true &&
			flow.options['error_on_reject'] === true &&
			lastOperationStatus === 'reject'
		) {
			throw keyedData[LAST_KEY];
		}

		if (flow.trigger === 'event' && flow.options['type'] === 'filter' && lastOperationStatus === 'reject') {
			throw keyedData[LAST_KEY];
		}

		if (flow.options['return'] === '$all') {
			return keyedData;
		} else if (flow.options['return']) {
			return get(keyedData, flow.options['return']);
		}

		return undefined;
	}

	private async executeOperation(
		operation: Operation,
		keyedData: Record<string, unknown>,
		context: Record<string, unknown> = {},
	): Promise<{
		successor: Operation | null;
		status: 'resolve' | 'reject' | 'unknown';
		data: unknown;
		options: Record<string, any> | null;
	}> {
		const logger = useLogger();

		if (!this.operations.has(operation.type)) {
			logger.warn(`Couldn't find operation ${operation.type}`);

			return { successor: null, status: 'unknown', data: null, options: null };
		}

		const handler = this.operations.get(operation.type)!;

		let optionData = keyedData;

		if (operation.type === 'log') {
			optionData = redactObject(keyedData, { keys: SECRET_KEYS }, getRedactedString);
		}

		let options = operation.options;

		try {
			options = applyOptionsData(options, optionData);

			const run = async () =>
				handler(options, {
					services,
					env: useEnv(),
					database: getDatabase(),
					logger,
					getSchema,
					data: keyedData,
					accountability: null,
					...context,
				});

			// Backoffice (D-264): a blocking flow writes in the transaction of the item it runs for, which can still be refused
			let result = await (WRITE_OPERATIONS.includes(operation.type) ? writeProvisionally(run) : run());

			// Validate that the operations result is serializable and thus catching the error inside the flow execution
			JSON.stringify(result ?? null);

			// JSON structures don't allow for undefined values, so we need to replace them with null
			// Otherwise the applyOptionsData function will not work correctly on the next operation
			if (typeof result === 'object' && result !== null) {
				result = deepMap(result, (value) => (value === undefined ? null : value));
			}

			return { successor: operation.resolve, status: 'resolve', data: result ?? null, options };
		} catch (error) {
			let data;

			if (error instanceof Error) {
				// Don't expose the stack trace to the next operation
				delete error.stack;
				data = error;
			} else if (typeof error === 'string') {
				// If the error is a JSON string, parse it and use that as the error data
				data = isValidJSON(error) ? parseJSON(error) : error;
			} else {
				// If error is plain object, use this as the error data and otherwise fallback to null
				data = error ?? null;
			}

			return {
				successor: operation.reject,
				status: 'reject',
				data,
				options,
			};
		}
	}
}
