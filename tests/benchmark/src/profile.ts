// CPU profiles of both apps under the load of benchmark-permissions (manual job benchmark-profile, 2026-12-05). That job
// measures Backoffice at x1.10-1.17 the CPU per request of Directus since 2026-11-23 while both apps run the same SQL
// statements and Redis commands per request; Docker Desktop on Apple Silicon runs these amd64 images with
// `node --no-opt`, where the gap does not show, so the profiles are taken on the CI runner. For each endpoint and app:
// 5 s warm-up, permissions cache flushed (as in permissions.ts), then the API process is sampled through its inspector
// (cpu-profile-sampler.mjs inside the container) during PROFILE_SECONDS of paced load at PROFILE_RATE req/s with the
// static tokens of the 2,000 seeded users. Files: PROFILE_DIR/<endpoint>-<app>.cpuprofile (Chrome DevTools, speedscope).
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type autocannon from 'autocannon';
import { cpuPerRequest, type DiagApp, snapshot } from './diag.ts';
import { paced } from './paced.ts';
import { flushPermissions, redis } from './redis.ts';
import { cleanup, type Seed, seed } from './seed-permissions.ts';

const RATE = Number(process.env['PROFILE_RATE'] ?? 100);
const SECONDS = Number(process.env['PROFILE_SECONDS'] ?? 30);
const DIR = process.env['PROFILE_DIR'] ?? join(tmpdir(), 'benchmark-profiles');
const SAMPLER = fileURLToPath(new URL('./cpu-profile-sampler.mjs', import.meta.url));
const ENDPOINTS = ['/users/me', '/permissions/me', '/users?filter[status][_eq]=active&limit=25'];
const APPS: { app: DiagApp; url: string; container: string; process: string }[] = [
	{
		app: 'directus',
		url: process.env['DIRECTUS_URL'] ?? 'http://127.0.0.1:8155',
		container: 'benchmark-directus-1',
		// The pm2 child that runs the API: Docker Desktop shows its full command line, the Linux runner the title pm2
		// gives it (benchmark run 47503138311 found no "ProcessContainer.js").
		process: 'ProcessContainer\\.js|^node /directus',
	},
	{
		app: 'backoffice',
		url: process.env['BACKOFFICE_URL'] ?? 'http://127.0.0.1:8156',
		container: 'benchmark-backoffice-api-1',
		process: 'cli\\.js start',
	},
];

function load(seeded: Seed, url: string, path: string, duration: number): Promise<autocannon.Result> {
	let next = 0;

	return new Promise((resolve, reject) => {
		paced(
			{
				url,
				duration,
				overallRate: RATE,
				requests: [
					{
						method: 'GET' as const,
						path,
						setupRequest: (req: any) => ({
							...req,
							headers: {
								...req.headers,
								'cache-control': 'no-store',
								authorization: `Bearer ${seeded.tokens[next++ % seeded.tokens.length]}`,
							},
						}),
					},
				],
			},
			(err, res) => (err ? reject(err) : resolve(res)),
		);
	});
}

mkdirSync(DIR, { recursive: true });
for (const { container } of APPS) execFileSync('docker', ['cp', SAMPLER, `${container}:/tmp/cpu-profile-sampler.mjs`]);

const seeded = await seed();

for (const path of ENDPOINTS) {
	for (const { app, url, container, process: match } of APPS) {
		await load(seeded, url, path, 5);
		await flushPermissions();

		const file = join(DIR, `${path.replace(/[^a-z]+/gi, '-').replace(/^-|-$/g, '')}-${app}.cpuprofile`);
		const sampler = spawn(
			'docker',
			['exec', container, 'node', '/tmp/cpu-profile-sampler.mjs', match, String(SECONDS + 1)],
			{ stdio: ['ignore', 'pipe', 'inherit'] },
		);
		sampler.stdout.pipe(createWriteStream(file));
		const sampled = new Promise<number | null>((resolve) => sampler.on('close', resolve));
		// The sampler opens the inspector and starts within about a second; the load stops before it does.
		await new Promise((resolve) => setTimeout(resolve, 1500));

		const before = await snapshot(app);
		const result = await load(seeded, url, path, SECONDS);
		const cpu = cpuPerRequest(before, await snapshot(app), result.requests.total);
		const code = await sampled;
		if (code !== 0) throw new Error(`${app} ${path}: sampler exited with ${code}`);

		const bad = result.errors + result.timeouts + result.non2xx;
		process.stdout.write(
			`${path} ${app}: ${result.requests.total} requests, ${bad} errors, CPU ${cpu?.toFixed(3)} ms/request -> ${file}\n`,
		);
	}
}

await cleanup(seeded);
await redis.quit();
process.exit(0);
