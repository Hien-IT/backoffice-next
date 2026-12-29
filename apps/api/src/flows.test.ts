// Ported from DR: api/src/flows.test.ts
import type { Flow } from '@backoffice/types';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@backoffice/env', () => ({
	useEnv: vi.fn().mockReturnValue({
		EMAIL_TEMPLATES_PATH: './templates',
		STORAGE_LOCATIONS: ['local'],
		REDIS_ENABLED: false,
		EXTENSIONS_PATH: './extensions',
	}),
}));

vi.mock('./logger/index.js', () => ({
	useLogger: vi.fn().mockReturnValue({
		warn: vi.fn(),
		info: vi.fn(),
		debug: vi.fn(),
		error: vi.fn(),
	}),
}));

vi.mock('./bus/index.js', () => ({
	useBus: vi.fn().mockReturnValue({
		subscribe: vi.fn(),
		publish: vi.fn(),
	}),
}));

vi.mock('./database/index.js', () => ({
	default: vi.fn(),
}));

vi.mock('./schema/get-database-schema.js', () => ({
	getSchema: vi.fn().mockResolvedValue({}),
}));

vi.mock('./services/flows.service.js', () => ({
	FlowsService: vi.fn().mockImplementation(() => ({
		readByQuery: vi.fn().mockResolvedValue([]),
	})),
}));

vi.mock('./utils/schedule.js', () => ({
	scheduleSynchronizedJob: vi.fn(),
	validateCron: vi.fn().mockReturnValue(true),
}));

vi.mock('./emitter.js', () => ({
	default: {
		onAction: vi.fn(),
		onFilter: vi.fn(),
		offAction: vi.fn(),
		offFilter: vi.fn(),
	},
}));

vi.mock('./cache.js', () => ({
	getCache: vi.fn().mockReturnValue({ cache: null, systemCache: null, lockCache: null }),
	getCacheValue: vi.fn(),
	setCacheValue: vi.fn(),
	clearSystemCache: vi.fn(),
}));

vi.mock('./redis/utils/redis-config-available.js', () => ({
	redisConfigAvailable: vi.fn().mockReturnValue(false),
}));

vi.mock('./services/notifications.service.js', () => ({
	NotificationsService: vi.fn(),
}));

vi.mock('./permissions/cache.js', () => ({
	withCache: vi.fn((fn: any) => fn),
}));

vi.mock('./permissions/lib/fetch-permissions.js', () => ({
	fetchPermissions: vi.fn().mockResolvedValue([]),
}));

vi.mock('./permissions/lib/fetch-policies.js', () => ({
	fetchPolicies: vi.fn().mockResolvedValue([]),
}));

vi.mock('./services/activity.service.js', () => ({
	ActivityService: vi.fn(),
}));

vi.mock('./services/revisions.service.js', () => ({
	RevisionsService: vi.fn(),
}));

vi.mock('./services/index.js', () => ({}));

vi.mock('./utils/get-service.js', () => ({
	getService: vi.fn(),
}));

vi.mock('./utils/redact-object.js', () => ({
	redactObject: vi.fn((obj: any) => obj),
}));

vi.mock('./utils/construct-flow-tree.js', () => ({
	constructFlowTree: vi.fn((flow: Flow) => flow),
}));

describe('FlowManager', () => {
	let getFlowManager: typeof import('./flows.js').getFlowManager;

	beforeEach(async () => {
		vi.resetModules();
		const module = await import('./flows.js');
		getFlowManager = module.getFlowManager;
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	test('getFlow returns undefined when no flows are loaded', () => {
		const manager = getFlowManager();
		expect(manager.getFlow('nonexistent')).toBeUndefined();
	});

	test('getFlow returns flow after load populates it', async () => {
		const mockFlow = {
			id: 'test-flow-id',
			name: 'Test Flow',
			status: 'active',
			trigger: 'manual',
			operations: [],
			options: {},
		} as unknown as Flow;

		const { FlowsService } = await import('./services/flows.service.js');

		vi.mocked(FlowsService).mockImplementation(
			() =>
				({
					readByQuery: vi.fn().mockResolvedValue([mockFlow]),
				}) as any,
		);

		const manager = getFlowManager();

		await manager.initialize();

		expect(manager.getFlow('test-flow-id')).toEqual(mockFlow);
	});

	// Backoffice (D-256): DR 11 runs the flow for a caller without a login.
	describe('a manual flow needs a login', () => {
		const nobody = { user: null, role: null, roles: [], admin: false, app: false, ip: null };

		const trigger = async (accountability: any) => {
			const { FlowsService } = await import('./services/flows.service.js');
			const flow = { id: 'm', status: 'active', trigger: 'manual', operation: null, accountability: null };
			const options = { collections: ['articles'], requireSelection: false };

			vi.mocked(FlowsService).mockImplementation(
				() => ({ readByQuery: vi.fn().mockResolvedValue([{ ...flow, options }]) }) as any,
			);

			const manager = getFlowManager();
			await manager.initialize();

			return manager.runWebhookFlow(
				'POST-m',
				{ body: { collection: 'articles' } },
				{ accountability, schema: {} as any },
			);
		};

		test.each([undefined, nobody, { ...nobody, share: 's' }])('%o: 403', async (accountability) => {
			await expect(trigger(accountability)).rejects.toMatchObject({ code: 'FORBIDDEN' });
		});

		// As admin: the read access of the others is checked after this. The last one is signed in by an `authenticate` hook
		test.each([{ user: 'u' }, { role: 'r' }, {}])('%o as admin: runs', async (caller) => {
			await expect(trigger({ ...nobody, admin: true, ...caller })).resolves.toBeDefined();
		});
	});

	// Backoffice (D-264): a blocking flow writes in the transaction of the item it runs for.
	test('only the steps that write items leave the storage to the commit', async () => {
		const { hasToWait } = await import('./utils/after-commit.js');
		const database = { isTransaction: true };
		const waits = vi.fn((_options, { database }) => hasToWait(database));
		const manager = getFlowManager();

		for (const type of ['item-create', 'item-update', 'item-delete', 'item-read', 'my-operation']) {
			manager.addOperation(type, waits as any);
			const operation = { type, options: {}, resolve: null, reject: null };
			await (manager as any).executeOperation(operation, {}, { database });
		}

		expect(waits.mock.results.map(({ value }) => value)).toEqual([true, true, true, false, false]);
	});

	test('loadedCount: 0 before initialize, the active flows after load, waits for a pending reload, 0 after unload (spec 040, R10)', async () => {
		const flow = (id: string) =>
			({ id, status: 'active', trigger: 'manual', operations: [], options: {} }) as unknown as Flow;
		const { FlowsService } = await import('./services/flows.service.js');

		vi.mocked(FlowsService).mockImplementation(
			() => ({ readByQuery: vi.fn().mockResolvedValue([flow('a'), flow('b')]) }) as any,
		);

		const manager = getFlowManager();
		expect(await manager.loadedCount()).toBe(0);

		await manager.initialize();
		expect(await manager.loadedCount()).toBe(2);

		(manager as any).reloadQueue.add(async () => {
			await new Promise((r) => setTimeout(r, 5));
			(manager as any).flows['c'] = flow('c');
		});
		expect(await manager.loadedCount()).toBe(3);

		await manager.unload();
		expect(await manager.loadedCount()).toBe(0);
	});
});
