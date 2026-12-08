// autocannon with the requests of a fixed rate spread over each second (FR-113, research R18 of spec 001, owner
// 2026-10-23). With `overallRate`, autocannon 8 gives each connection a budget per second that every connection
// refills at the same moment, so a rate of 42 req/s arrives as 42 simultaneous requests at the start of each second and
// the p95 measures how long a burst takes to drain (schema user no-store, benchmark run 39823743161). Here the rate
// is `overallRate` instances of one connection at 1 req/s each, started 1000 / rate ms apart: one request every
// 1000 / rate ms. Without `overallRate` it is plain autocannon. Same call shape as autocannon: (options, callback),
// returning an emitter of `response` events; the result keeps the fields the suites read.
import { EventEmitter } from 'node:events';
import autocannon from 'autocannon';
import * as hdr from 'hdr-histogram-js';

type Callback = (err: Error | null, result: autocannon.Result) => void;

/** Requests of each instance when `amount` is split over `count` instances (the first ones take the remainder). */
export function splitAmount(amount: number, count: number): number[] {
	return Array.from({ length: count }, (_, i) => Math.floor(amount / count) + (i < amount % count ? 1 : 0));
}

/** The fields of several autocannon results that the suites read, summed. */
export function mergeResults(results: autocannon.Result[]): autocannon.Result {
	const statusCodeStats: Record<string, { count: number }> = {};

	for (const r of results) {
		for (const [code, stats] of Object.entries(r.statusCodeStats ?? {})) {
			statusCodeStats[code] = { count: (statusCodeStats[code]?.count ?? 0) + (stats?.count ?? 0) };
		}
	}

	const sum = (pick: (r: autocannon.Result) => number) => results.reduce((total, r) => total + pick(r), 0);

	return {
		requests: { total: sum((r) => r.requests.total), average: sum((r) => r.requests.average) },
		errors: sum((r) => r.errors),
		timeouts: sum((r) => r.timeouts),
		non2xx: sum((r) => r.non2xx),
		statusCodeStats,
	} as unknown as autocannon.Result;
}

const KEEP_WARM_INTERVAL_MS = 100;

/**
 * While one app is measured, the other gets GET /server/info (public, no-store) about every 100 ms until the returned
 * stop is called (owner 2026-12-07, research R18 (7) of spec 001). Idle for the whole round of the other app, an app had
 * its heap shrunk by V8's memory reducer and then ran its own round with a major GC every few seconds on the V8
 * platform threads: files-upload at x1.30 the Directus CPU per request (run 47764502463), x0.97 with the Backoffice API
 * on `--no-memory-reducer` (run 47773687627); Directus fell into the same state in other runs. Both apps get the same
 * load, so neither waits idle. URLs other than the two apps get none; the Redis GET counts of diag.ts include these.
 */
export function keepOtherWarm(url: string): () => void {
	const origin = new URL(url).origin;
	const [directus, backoffice] = [
		process.env['DIRECTUS_URL'] ?? 'http://127.0.0.1:8155',
		process.env['BACKOFFICE_URL'] ?? 'http://127.0.0.1:8156',
	].map((app) => new URL(app).origin);
	const other = origin === directus ? backoffice : origin === backoffice ? directus : undefined;
	let stopped = false;

	if (other) {
		void (async () => {
			while (!stopped) {
				await fetch(`${other}/server/info`, { headers: { 'cache-control': 'no-store' } })
					.then((res) => res.arrayBuffer())
					.catch(() => undefined);
				await new Promise((resolve) => setTimeout(resolve, KEEP_WARM_INTERVAL_MS));
			}
		})();
	}

	return () => {
		stopped = true;
	};
}

export function paced(options: autocannon.Options, measured: Callback): EventEmitter {
	const stop = keepOtherWarm(String(options.url));
	const callback: Callback = (err, result) => {
		stop();
		measured(err, result);
	};

	if (!options.overallRate) return autocannon(options, callback) as unknown as EventEmitter;

	const rate = Math.max(1, Math.round(options.overallRate));
	const { overallRate: _rate, connections: _connections, ...rest } = options;
	const amounts = options.amount ? splitAmount(options.amount, rate) : Array.from({ length: rate }, () => undefined);
	const starts = amounts.map((amount, i) => ({ amount, delay: (i * 1000) / rate })).filter((s) => s.amount !== 0);

	const events = new EventEmitter();
	const results: autocannon.Result[] = [];
	let failed = false;
	// autocannon builds three WebAssembly histograms per instance (2.4 MB, never freed while it runs); past ~1775
	// instances at once the 4 GB WebAssembly memory runs out ("RuntimeError: unreachable", /server/ping of the weekly
	// runs since 2026-11-15). The suites read latency from `response` events, so the instances share one plain JS
	// latency histogram and get plain JS ones for the per-instance request and byte counts mergeResults reads.
	const histogram = (highestTrackableValue: number, numberOfSignificantValueDigits: 3 | 5) =>
		hdr.build({ bitBucketSize: 64, autoResize: true, highestTrackableValue, numberOfSignificantValueDigits });
	const latencies = histogram(10_000, 5);

	for (const { amount, delay } of starts) {
		setTimeout(() => {
			if (failed) return;

			const instance = autocannon(
				{
					...rest,
					connections: 1,
					connectionRate: 1,
					...(amount !== undefined ? { amount } : {}),
					histograms: { latencies, requests: histogram(1_000_000, 3), throughput: histogram(100_000_000_000, 3) },
				} as autocannon.Options,
				(err, result) => {
					if (failed) return;
					if (err) {
						failed = true;
						callback(err, result);
						return;
					}

					results.push(result);
					if (results.length === starts.length) callback(null, mergeResults(results));
				},
			);

			instance.on('response', (...args: unknown[]) => events.emit('response', ...args));
		}, delay);
	}

	return events;
}
