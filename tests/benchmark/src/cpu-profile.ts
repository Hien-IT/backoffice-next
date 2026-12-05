// CPU profiles of the measured app during the latency rounds of permissions.ts when PROFILE_DIR is set (manual job
// benchmark-profile, 2026-12-05). benchmark-permissions measures Backoffice at x1.10-1.17 the CPU per request of
// Directus since 2026-11-23 while both apps run the same SQL statements and Redis commands per request; a 100 req/s
// load alone on the runner gave x0.95-1.05 (run 47503687678), so the profiles come from the suite itself. Docker
// Desktop on Apple Silicon runs these amd64 images with `node --no-opt`, so only runner profiles count. The API process
// is sampled through its inspector by cpu-profile-sampler.mjs inside the container; open the files in Chrome DevTools
// or speedscope.
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DiagApp } from './diag.ts';

export const PROFILE_DIR = process.env['PROFILE_DIR'];

const SAMPLER = fileURLToPath(new URL('./cpu-profile-sampler.mjs', import.meta.url));
const TARGETS: Record<DiagApp, { container: string; process: string }> = {
	// The pm2 child that runs the API: Docker Desktop shows its full command line, the Linux runner the title pm2 gives
	// it (benchmark run 47503138311 found no "ProcessContainer.js").
	directus: { container: 'benchmark-directus-1', process: 'ProcessContainer\\.js|^node /directus' },
	backoffice: { container: 'benchmark-backoffice-api-1', process: 'cli\\.js start' },
};
const copied = new Set<DiagApp>();

/**
 * Starts sampling the API process of `app` for `seconds` into PROFILE_DIR/<name>.cpuprofile; resolves once sampling
 * runs, with `done`, which settles when the file is written.
 */
export async function startCpuProfile(app: DiagApp, name: string, seconds: number): Promise<{ done: Promise<void> }> {
	const { container, process: match } = TARGETS[app];

	if (!copied.has(app)) {
		mkdirSync(PROFILE_DIR!, { recursive: true });
		execFileSync('docker', ['cp', SAMPLER, `${container}:/tmp/cpu-profile-sampler.mjs`]);
		copied.add(app);
	}

	const sampler = spawn('docker', ['exec', container, 'node', '/tmp/cpu-profile-sampler.mjs', match, String(seconds)], {
		stdio: ['ignore', 'pipe', 'inherit'],
	});
	sampler.stdout.pipe(createWriteStream(join(PROFILE_DIR!, `${name}.cpuprofile`)));

	const done = new Promise<void>((resolve, reject) =>
		sampler.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${app} ${name}: sampler exit ${code}`)))),
	);
	done.catch(() => {}); // awaited by the caller after the load; keeps an early failure from being unhandled
	// The sampler opens the inspector and starts sampling within about a second.
	await new Promise((resolve) => setTimeout(resolve, 1500));

	// Wrapped: an async function that returns a promise waits for it (benchmark run 47508855684 sampled the idle app
	// before each load).
	return { done };
}
