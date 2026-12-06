// Backoffice (spec 040, D-224.2, research R17–R19): the status of every instance. The instance that answers
// GET /backoffice/status asks the others on the shared bus and waits up to 6 s; each one reads its own nine sections in
// the system context and answers on the bus. The instance list in Redis (registry.ts) names the ones that stay silent.
// Only the filtered status of readStatus travels on the bus (FR-019). Without Redis there is nobody to ask.
import { hostname } from 'node:os';
import { processId } from '@backoffice/utils/node';
import { nanoid } from 'nanoid';
import { useBus } from '../bus/index.js';
import getDatabase from '../database/index.js';
import { redisConfigAvailable } from '../redis/index.js';
import { getSchema } from '../schema/get-database-schema.js';
import { onServerShutdown } from '../shutdown.js';
import { BACKOFFICE_VERSION } from '../version.js';
import { HEARTBEAT_MS, type InstanceEntry, listEntries, removeEntry, writeEntry } from './registry.js';
import { type Level, readStatus, type StatusContext, worst } from './status.js';

export const PEER_WAIT_MS = 6000;
export const ASK_CHANNEL = 'backoffice-status:ask';
export const ANSWER_CHANNEL = 'backoffice-status:answer';

const ID = /^[A-Za-z0-9_-]{1,32}$/;
const LEVELS = new Set<unknown>(['ok', 'warn', 'error']);
const SEEN_MAX = 100;

type Status = Awaited<ReturnType<typeof readStatus>>;

interface Ask {
	id: string;
	origin: string;
}

interface Answer {
	id: string;
	from: string;
	name: string;
	version: string;
	data: Status;
}

interface Peers {
	entries: InstanceEntry[];
	answers: Map<string, Answer>;
	unreachable: boolean;
}

const isId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

const isAsk = (message: unknown): message is Ask =>
	isId((message as Ask | null)?.id) && typeof (message as Ask).origin === 'string';

function isAnswer(message: unknown): message is Answer {
	const answer = message as Answer | null;

	return (
		isId(answer?.id) &&
		isId(answer.from) &&
		typeof answer.name === 'string' &&
		typeof answer.version === 'string' &&
		LEVELS.has(answer.data?.status) &&
		typeof answer.data.sections === 'object' &&
		answer.data.sections !== null
	);
}

const seen: string[] = [];
const pending = new Map<string, (answer: Answer) => void>();

/** Answers a question of another instance once; an instance that cannot read its status stays silent. */
async function onAsk(message: unknown) {
	if (!isAsk(message) || message.origin === processId() || seen.includes(message.id)) return;
	seen.push(message.id);
	if (seen.length > SEEN_MAX) seen.shift();

	try {
		const data = await readStatus({ knex: getDatabase(), schema: await getSchema(), accountability: null });

		await useBus().publish<Answer>(ANSWER_CHANNEL, {
			id: message.id,
			from: processId(),
			name: hostname(),
			version: BACKOFFICE_VERSION,
			data,
		});
	} catch {
		// The asking instance shows this one as not answering.
	}
}

function onAnswer(message: unknown) {
	if (isAnswer(message)) pending.get(message.id)?.(message);
}

/** R19: entry in the instance list and the two bus channels; only with Redis (one instance otherwise). */
export function startStatusPeers(): void {
	if (!redisConfigAvailable()) return;

	void writeEntry();
	const timer = setInterval(() => void writeEntry(), HEARTBEAT_MS);
	timer.unref();

	const bus = useBus();
	// A failed subscription leaves this instance silent, which the page shows as not answering.
	bus.subscribe(ASK_CHANNEL, onAsk).catch(() => undefined);
	bus.subscribe(ANSWER_CHANNEL, onAnswer).catch(() => undefined);

	onServerShutdown(async () => {
		clearInterval(timer);
		await removeEntry();
	});
}

/** Asks the other instances; one 6 s limit covers the list read and the wait, done early when every listed one answered. */
async function askPeers(): Promise<Peers> {
	const self = processId();
	const id = nanoid();
	const answers = new Map<string, Answer>();
	let entries: InstanceEntry[] | undefined;
	let unreachable = false;
	let finish!: () => void;
	const done = new Promise<void>((resolve) => (finish = resolve));
	const timer = setTimeout(finish, PEER_WAIT_MS);

	const check = () => {
		if (entries?.every((entry) => entry.id === self || answers.has(entry.id))) finish();
	};

	// Registered before the question goes out, so an early answer is not lost.
	pending.set(id, (answer) => {
		if (answer.from === self || answers.has(answer.from)) return;
		answers.set(answer.from, answer);
		check();
	});

	Promise.all([listEntries(), useBus().publish<Ask>(ASK_CHANNEL, { id, origin: self })])
		.then(([list]) => {
			entries = list;
			check();
		})
		.catch(() => {
			unreachable = true;
			finish();
		});

	try {
		await done;
	} finally {
		clearTimeout(timer);
		pending.delete(id);
	}

	// Without the list the silent instances are unknown: only this one is shown.
	if (unreachable || entries === undefined) return { entries: [], answers: new Map(), unreachable: true };
	return { entries, answers, unreachable: false };
}

function assemble(own: Status, peers: Peers) {
	const self = processId();
	const base = (id: string, name: string, version: string, coordinator: boolean) => ({
		id,
		name,
		version,
		coordinator,
	});

	const answered = [
		{
			...base(self, hostname(), BACKOFFICE_VERSION, true),
			answered: true as const,
			status: own.status,
			sections: own.sections,
		},
		...[...peers.answers.values()].map((answer) => ({
			...base(answer.from, answer.name, answer.version, false),
			answered: true as const,
			status: answer.data.status,
			sections: answer.data.sections,
		})),
	];

	const silent = peers.entries
		.filter((entry) => entry.id !== self && !peers.answers.has(entry.id))
		.map((entry) => ({
			...base(entry.id, entry.name, entry.version, false),
			answered: false as const,
			status: 'error' as Level,
			last_seen_ms: entry.last_seen_ms,
		}));

	const instances = [...answered, ...silent].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

	return {
		...own,
		status: peers.unreachable ? ('error' as Level) : worst(instances.map((instance) => instance.status)),
		peers_unreachable: peers.unreachable,
		instances,
	};
}

/** GET /backoffice/status (D-224.2): this instance's status plus every instance's, read at the same time. */
export async function readClusterStatus(context: StatusContext) {
	const none: Peers = { entries: [], answers: new Map(), unreachable: false };
	const [own, peers] = await Promise.all([readStatus(context), redisConfigAvailable() ? askPeers() : none]);
	return assemble(own, peers);
}
