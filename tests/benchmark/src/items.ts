// Benchmark of /items against Directus 11.17.4 (feature 005, FR-048, SC-006, research R11), like permissions.ts: per
// scenario a warm-up, then BENCH_ROUNDS rounds alternating the apps, throughput (50 connections) then p95 at 50% of the
// Directus req/s, compared by compare.ts (10%). Scenarios: a filtered, sorted list with an m2o field, one item by id,
// POST, PATCH by id, DELETE by id (each app its own rows); each as an admin and as a user whose read permission filters
// on status. Reads run fresh (Cache-Control: no-store; CACHE_SKIP_ALLOWED=true in the vendor env) and from the shared
// response cache (no header: HIT after the first request). Needs `benchmark:env-up` first.
import { appendFileSync } from 'node:fs';
import autocannon from 'autocannon';
import {
	compare,
	confirmed,
	cpuOnly,
	createLatencyHistogram,
	gatePasses,
	median,
	percentile,
	recordLatency,
	type Round,
	table,
	type Verdict,
	RATE_SHARE,
} from './compare.ts';
import { PROFILE_DIR, startCpuProfile } from './cpu-profile.ts';
import { cpuPerRequest, snapshot } from './diag.ts';
import { paced } from './paced.ts';
import { flushPermissions, redis } from './redis.ts';
import { db } from './seed-permissions.ts';
import { ARTICLES, cleanup, type ItemsSeed, seed } from './seed-items.ts';

const DIRECTUS = process.env['DIRECTUS_URL'] ?? 'http://127.0.0.1:8155';
const BACKOFFICE = process.env['BACKOFFICE_URL'] ?? 'http://127.0.0.1:8156';
const ROUNDS = Number(process.env['BENCH_ROUNDS'] ?? 3);
const DURATION = Number(process.env['BENCH_DURATION'] ?? 10);
const WARMUP = 5;
const CONNECTIONS = 50;
// Owner 2026-12-05 (FR-113, spec 001 research R18): PATCH and POST fail on CPU alone at x1.06-1.15 in some runs and
// pass at x0.93-1.02 in others with the same write path. The gap is V8 GC work, not JS (profiles of
// benchmark-profile-items). Such a failure up to WRITE_CPU_CEILING above Directus is reported, not blocking; more CPU,
// p95, req/s and errors still block.
const WRITE_CPU_CEILING = 0.2;
const WRITE_CPU_NOT_BLOCKING = 'owner 2026-12-05, R18: CPU only, at most 20% above, V8 GC state per run';

type App = 'directus' | 'backoffice';

interface Scenario {
	name: string;
	method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
	/** The path of the n-th request of `app`. */
	path: (n: number, app: App) => string;
	body?: (n: number) => string;
	user: 'admin' | 'user';
	fresh: boolean;
	/** Another token of `user` (spec 037: a named API token); the user's static token otherwise. */
	token?: string;
}

const LIST = `/items/${ARTICLES}?filter[status][_eq]=published&sort=-date_created&limit=25&fields=id,title,category.name`;

function scenarios(seeded: ItemsSeed): Scenario[] {
	const byId = (n: number) => `/items/${ARTICLES}/${seeded.pool[n % seeded.pool.length]}`;
	const deleteCursor = { directus: 0, backoffice: 0 };
	const out: Scenario[] = [];

	for (const user of ['admin', 'user'] as const) {
		for (const fresh of [true, false]) {
			out.push({ name: 'list', method: 'GET', path: () => LIST, user, fresh });
			out.push({ name: 'by id', method: 'GET', path: byId, user, fresh });
		}
	}

	for (const user of ['admin', 'user'] as const) {
		out.push({
			name: 'create',
			method: 'POST',
			path: () => `/items/${ARTICLES}`,
			body: (n) => JSON.stringify({ title: `bench ${n}`, status: 'published', category: (n % 100) + 1 }),
			user,
			fresh: true,
		});
		out.push({
			name: 'update',
			method: 'PATCH',
			path: byId,
			body: (n) => JSON.stringify({ title: `patched ${n}` }),
			user,
			fresh: true,
		});
		out.push({
			name: 'delete',
			method: 'DELETE',
			// Each app consumes its own rows; a row is never deleted twice.
			path: (_n, app) =>
				`/items/${ARTICLES}/${seeded.deletable[app][deleteCursor[app]++ % seeded.deletable[app].length]}`,
			user,
			fresh: true,
		});
	}

	return out;
}

let profiles = 0;

/** A fixed number of requests on fewer connections, for a request slower than the autocannon timeout under load. */
interface Load {
	connections: number;
	amount: number;
	timeout: number;
}

async function measure(
	seeded: ItemsSeed,
	s: Scenario,
	app: App,
	duration: number,
	rate?: number,
	load?: Load,
): Promise<Round> {
	// Without it the app warmed first keeps the permissions in memory and the other reads Redis on every lookup.
	await flushPermissions();
	// Manual job benchmark-profile-items (cpu-profile.ts): the PATCH latency rounds, whose CPU per request was 11-15%
	// above Directus in some runs (47514545139, 43774337747) and equal in others with the same write path.
	const profiled =
		PROFILE_DIR && rate && s.method === 'PATCH'
			? await startCpuProfile(app, `${++profiles}-${s.method}-${s.name}-${s.user}-${app}`, duration + 1)
			: undefined;
	const before = await snapshot(app);
	const histogram = createLatencyHistogram();
	let next = 0;

	const result = await new Promise<autocannon.Result>((resolve, reject) => {
		const options = {
			url: app === 'directus' ? DIRECTUS : BACKOFFICE,
			connections: load?.connections ?? CONNECTIONS,
			duration,
			...(load ? { amount: load.amount, timeout: load.timeout } : {}),
			requests: [
				{
					method: s.method,
					setupRequest: (req: any) => {
						const n = next++;
						return {
							...req,
							path: s.path(n, app),
							...(s.body ? { body: s.body(n) } : {}),
							headers: {
								...req.headers,
								authorization: `Bearer ${s.token ?? seeded.tokens[s.user]}`,
								...(s.body ? { 'content-type': 'application/json' } : {}),
								...(s.fresh ? { 'cache-control': 'no-store' } : {}),
							},
						};
					},
				},
			],
			...(rate ? { overallRate: rate } : {}),
		};

		const instance = paced(options, (err, res) => (err ? reject(err) : resolve(res)));
		instance.on('response', (_client, _status, _bytes, responseTime) => recordLatency(histogram, responseTime));
	});

	const after = await snapshot(app);
	await profiled?.done;

	return {
		p95: percentile(histogram, 95),
		// One decimal: at a few req/s (GET /fields without cache) a whole request is more than the 10% tolerance.
		rps: Math.round(result.requests.average * 10) / 10,
		errors: result.errors + result.timeouts + result.non2xx,
		cpuMs: cpuPerRequest(before, after, result.requests.total),
	};
}

// Spec 023 (T053, SC-006): a json path filter at Backoffice only (Directus answers 403, D-184), without and with an
// expression index on the exact expression of the app (quickstart.md "Index"); reported, gated on errors only. Without
// the index each request scans the whole table (seconds, CI 40415424870: 50 connections all timed out), so that case
// is the first page time of one connection.
const JSON_PATH_LIST = `/items/${ARTICLES}?filter=${encodeURIComponent(
	JSON.stringify({ 'json(payload, Amount, number)': { _eq: 6000 } }),
)}&limit=25&fields=id,title`;
const JSON_PATH_INDEX = 'bench_articles_payload_amount';
const JSON_PATH_SCAN: Load = { connections: 1, amount: 3, timeout: 120 };
// The WHERE of the app for that key (postgres dialect, parameters bound like knex does).
const JSON_PATH_SQL = `SELECT id, title FROM ${ARTICLES} WHERE CASE WHEN json_typeof("${ARTICLES}"."payload" #> ARRAY[?]::text[]) = 'number' THEN ("${ARTICLES}"."payload" #>> ARRAY[?]::text[])::numeric END = ? LIMIT 25`;

interface JsonPathResult {
	index: boolean;
	connections: number;
	rounds: Round[];
	plan: string;
}

// Spec 030 (FR-024): ?search= at Backoffice only, without and with trigram GIN indexes on lower(<column>) of every
// searchable string column (title, status, body): the search ORs one LIKE per column, so the planner only leaves the
// sequential scan when every arm has an index. Reported, gated on errors only, like the json path case. The term must
// be selective for the planner: "icle 4242" (run 41649731384) holds trigrams of every title ("icl", "cle"), so Postgres
// kept a primary key scan with the indexes; a run of digits ("4242424") makes it pick the BitmapOr over the three
// indexes (checked on 2M rows: 852 ms → 4 ms). ORDER BY id is the default sort the items engine adds.
const SEARCH_TERM = '4242424';
const SEARCH_LIST = `/items/${ARTICLES}?search=${encodeURIComponent(SEARCH_TERM)}&limit=25&fields=id,title`;
const SEARCH_COLUMNS = ['title', 'status', 'body'];
const SEARCH_SQL = `SELECT id, title FROM ${ARTICLES} WHERE ${SEARCH_COLUMNS.map((c) => `LOWER("${c}") LIKE ?`).join(' OR ')} ORDER BY id LIMIT 25`;

async function searchRun(seeded: ItemsSeed, index: boolean): Promise<JsonPathResult> {
	if (index) {
		await db.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');
		for (const column of SEARCH_COLUMNS) {
			await db.raw(`CREATE INDEX ${ARTICLES}_${column}_trgm ON ${ARTICLES} USING gin (lower(${column}) gin_trgm_ops)`);
		}
		await db.raw(`ANALYZE ${ARTICLES}`);
	}

	const explain = await db.raw(
		`EXPLAIN ${SEARCH_SQL}`,
		SEARCH_COLUMNS.map(() => `%${SEARCH_TERM}%`),
	);
	const plan = explain.rows.map((row: Record<string, string>) => row['QUERY PLAN']).join('\n');
	const s: Scenario = { name: 'search', method: 'GET', path: () => SEARCH_LIST, user: 'admin', fresh: true };
	// The load follows the plan, not the index flag: a scan at 50 connections only times out (run 41649731384).
	const load = /Bitmap Index Scan|Index Scan using \w+_trgm/.test(plan) ? undefined : JSON_PATH_SCAN;
	await measure(seeded, s, 'backoffice', WARMUP, undefined, load && { ...load, amount: 1 });
	const rounds: Round[] = [];
	for (let i = 0; i < ROUNDS; i++) rounds.push(await measure(seeded, s, 'backoffice', DURATION, undefined, load));

	return { index, connections: load?.connections ?? CONNECTIONS, rounds, plan };
}

async function jsonPathRun(seeded: ItemsSeed, index: boolean): Promise<JsonPathResult> {
	if (index) {
		await db.raw(
			`CREATE INDEX ${JSON_PATH_INDEX} ON ${ARTICLES} ((CASE WHEN json_typeof(payload #> ARRAY['Amount']) = 'number' THEN (payload #>> ARRAY['Amount'])::numeric END))`,
		);
		await db.raw(`ANALYZE ${ARTICLES}`);
	}

	const explain = await db.raw(`EXPLAIN ${JSON_PATH_SQL}`, ['Amount', 'Amount', 6000]);
	const plan = explain.rows.map((row: Record<string, string>) => row['QUERY PLAN']).join('\n');
	const s: Scenario = { name: 'json path', method: 'GET', path: () => JSON_PATH_LIST, user: 'admin', fresh: true };
	const load = index ? undefined : JSON_PATH_SCAN;
	await measure(seeded, s, 'backoffice', WARMUP, undefined, load && { ...load, amount: 1 });
	const rounds: Round[] = [];
	for (let i = 0; i < ROUNDS; i++) rounds.push(await measure(seeded, s, 'backoffice', DURATION, undefined, load));

	return { index, connections: load?.connections ?? CONNECTIONS, rounds, plan };
}

// Spec 037 (T037): the user's filtered list read with a named API token of that user (Backoffice only: Directus answers
// 401, D-221.1) next to the same read with the user's static token: the cost of the DR static-token query that misses
// plus one lookup on the unique token_hash. Reported, gated on errors only, like the json path case.
interface TokenResult {
	token: 'static' | 'named';
	rounds: Round[];
}

async function namedTokenRuns(seeded: ItemsSeed): Promise<TokenResult[]> {
	const tokens = new URL('/backoffice/users/me/tokens', BACKOFFICE);
	const auth = { authorization: `Bearer ${seeded.tokens.user}` };
	const res = await fetch(tokens, {
		method: 'POST',
		headers: { ...auth, 'content-type': 'application/json' },
		body: JSON.stringify({ name: 'benchmark', expires: null }),
	});
	if (!res.ok) throw new Error(`named token: ${res.status} ${await res.text()}`);
	const { data } = (await res.json()) as { data: { id: string; token: string } };
	const results: TokenResult[] = [];

	try {
		for (const token of ['static', 'named'] as const) {
			const s: Scenario = {
				name: 'list',
				method: 'GET',
				path: () => LIST,
				user: 'user',
				fresh: true,
				...(token === 'named' ? { token: data.token } : {}),
			};
			await measure(seeded, s, 'backoffice', WARMUP);
			const rounds: Round[] = [];
			for (let i = 0; i < ROUNDS; i++) rounds.push(await measure(seeded, s, 'backoffice', DURATION));
			results.push({ token, rounds });
		}
	} finally {
		await fetch(`${tokens}/${data.id}`, { method: 'DELETE', headers: auth });
	}

	return results;
}

function tokenTable(results: TokenResult[]): string {
	const rows = results.map(({ token, rounds }) => {
		const errors = rounds.reduce((sum, r) => sum + r.errors, 0);
		return `| ${token} | ${median(rounds.map((r) => r.rps))} | ${median(rounds.map((r) => r.p95))} | ${errors} |`;
	});

	return ['| token | req/s | p95 ms | errors |', '| --- | --- | --- | --- |', ...rows].join('\n');
}

function jsonPathTable(results: JsonPathResult[]): string {
	const rows = results.map(({ index, connections, rounds, plan }) => {
		const p95 = median(rounds.map((r) => r.p95));
		const rps = median(rounds.map((r) => r.rps));
		const errors = rounds.reduce((sum, r) => sum + r.errors, 0);
		const scan = /Index Scan|Bitmap Index Scan/.test(plan) ? 'index scan' : 'seq scan';
		return `| ${index ? 'with' : 'without'} | ${connections} | ${rps} | ${p95} | ${errors} | ${scan} |`;
	});

	return [
		'| expression index | connections | req/s | p95 ms | errors | plan |',
		'| --- | --- | --- | --- | --- | --- |',
		...rows,
	].join('\n');
}

const seeded = await seed();
process.stdout.write(
	`seed: ${seeded.seconds} s, ${ARTICLES} ${(seeded.bytes / 1024 ** 3).toFixed(2)} GiB with indexes\n`,
);
const verdicts: Verdict[] = [];
const jsonPath: JsonPathResult[] = [];
const search: JsonPathResult[] = [];
const named: TokenResult[] = [];

try {
	for (const s of scenarios(seeded)) {
		await measure(seeded, s, 'directus', WARMUP);
		await measure(seeded, s, 'backoffice', WARMUP);

		const verdict = await confirmed(async () => {
			const throughput = { directus: [] as Round[], backoffice: [] as Round[] };

			for (let i = 0; i < ROUNDS; i++) {
				throughput.directus.push(await measure(seeded, s, 'directus', DURATION));
				throughput.backoffice.push(await measure(seeded, s, 'backoffice', DURATION));
			}

			const rate = Math.max(1, Math.round(RATE_SHARE * median(throughput.directus.map((r) => r.rps))));
			const latency = { directus: [] as Round[], backoffice: [] as Round[] };

			for (let i = 0; i < ROUNDS; i++) {
				latency.directus.push(await measure(seeded, s, 'directus', DURATION, rate));
				latency.backoffice.push(await measure(seeded, s, 'backoffice', DURATION, rate));
			}

			const combine = (t: Round[], l: Round[]) =>
				t.map((r, i) => ({ rps: r.rps, p95: l[i]!.p95, errors: r.errors + l[i]!.errors, cpuMs: l[i]!.cpuMs }));
			const mode = s.method === 'GET' ? (s.fresh ? ', no-store' : ', cached') : '';

			return compare(
				`${s.method} ${s.name} (${s.user}${mode}, p95 at ${rate} req/s)`,
				combine(throughput.directus, latency.directus),
				combine(throughput.backoffice, latency.backoffice),
			);
		});
		verdicts.push(
			(s.method === 'PATCH' || s.method === 'POST') && cpuOnly(verdict, WRITE_CPU_CEILING)
				? { ...verdict, notBlocking: WRITE_CPU_NOT_BLOCKING }
				: verdict,
		);
	}

	for (const index of [false, true]) jsonPath.push(await jsonPathRun(seeded, index));
	for (const index of [false, true]) search.push(await searchRun(seeded, index));
	named.push(...(await namedTokenRuns(seeded)));
} finally {
	await db.raw(`DROP INDEX IF EXISTS ${JSON_PATH_INDEX}`);
	for (const column of SEARCH_COLUMNS) await db.raw(`DROP INDEX IF EXISTS ${ARTICLES}_${column}_trgm`);
	await cleanup(seeded);
	await redis.quit();
}

const report = table(verdicts);
process.stdout.write(`${report}\n`);
const jsonPathReport = jsonPathTable(jsonPath);
process.stdout.write(`\njson path filter (Backoffice only, admin, no-store):\n${jsonPathReport}\n`);
for (const { index, plan } of jsonPath)
	process.stdout.write(`\nEXPLAIN ${index ? 'with' : 'without'} index:\n${plan}\n`);
const searchReport = jsonPathTable(search);
process.stdout.write(`\nsearch with trigram indexes (spec 030, Backoffice only, admin, no-store):\n${searchReport}\n`);
for (const { index, plan } of search)
	process.stdout.write(`\nEXPLAIN search ${index ? 'with' : 'without'} trigram indexes:\n${plan}\n`);
const namedReport = tokenTable(named);
process.stdout.write(
	`\nGET list with a named API token (spec 037, Backoffice only, user, no-store):\n${namedReport}\n`,
);
if (process.env['GITHUB_STEP_SUMMARY'])
	appendFileSync(
		process.env['GITHUB_STEP_SUMMARY'],
		`## Benchmark items\n\nSeed: ${seeded.seconds} s, ${(seeded.bytes / 1024 ** 3).toFixed(2)} GiB.\n\n${report}\n\n### json path filter (spec 023, Backoffice only, reported)\n\n${jsonPathReport}\n\n### search with trigram indexes (spec 030, Backoffice only, reported)\n\n${searchReport}\n\n### GET list with a named API token (spec 037, Backoffice only, reported)\n\n${namedReport}\n`,
	);

const jsonPathErrors = [...jsonPath, ...search, ...named].some(({ rounds }) => rounds.some((r) => r.errors > 0));
process.exit(gatePasses(verdicts) && !jsonPathErrors ? 0 : 1);
