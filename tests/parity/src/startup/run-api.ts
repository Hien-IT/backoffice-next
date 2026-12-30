import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { knexConfig } from '../config.js';
import type { Vendor } from '../get-dbs-to-test.js';

/** Built API entry point (pnpm nx run api:build). */
export const API_MAIN = fileURLToPath(new URL('../../../../apps/api/dist/main.js', import.meta.url));

/** DB settings to reach the parity database from the host: the DB_* lines of env/<vendor>.env with the host ports. */
export function hostDbEnv(vendor: Vendor): Record<string, string> {
	const connection = knexConfig[vendor].connection as Record<string, unknown>;
	if (vendor === 'sqlite3') return { DB_CLIENT: 'sqlite3', DB_FILENAME: String(connection['filename']) };

	const lines = readFileSync(new URL(`../../env/${vendor}.env`, import.meta.url), 'utf8').matchAll(/^(DB_\w+)=(.*)$/gm);
	const env = Object.fromEntries([...lines].map(([, key, value]) => [key!, value!]));

	return vendor === 'oracle'
		? { ...env, DB_CONNECT_STRING: String(connection['connectString']) }
		: { ...env, DB_HOST: String(connection['host']), DB_PORT: String(connection['port']) };
}

export interface RunningApi {
	child: ChildProcess;
	/** Raw stdout + stderr. */
	output: () => string;
	/** stdout + stderr with each JSON log line (LOG_STYLE=raw) replaced by its `msg`. */
	text: () => string;
	exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

/** Starts `node dist/main.js` with exactly `env` (plus PATH) in `cwd` (a fresh temp dir by default). */
export function runApi(env: Record<string, string>, cwd = mkdtempSync(join(tmpdir(), 'api-run-'))): RunningApi {
	const child = spawn(process.execPath, [API_MAIN], {
		cwd,
		env: { PATH: process.env['PATH'] ?? '', LOG_STYLE: 'raw', NODE_ENV: 'production', ...env },
		stdio: ['ignore', 'pipe', 'pipe'],
	});

	let output = '';
	child.stdout!.on('data', (chunk) => (output += chunk));
	child.stderr!.on('data', (chunk) => (output += chunk));

	const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) =>
		child.on('exit', (code, signal) => resolve({ code, signal })),
	);

	const text = () =>
		output
			.split('\n')
			.map((line) => {
				try {
					return String(JSON.parse(line).msg ?? line);
				} catch {
					return line;
				}
			})
			.join('\n');

	return { child, output: () => output, text, exited };
}

/** Waits until GET /server/ping answers pong on `port`, or the process exits. */
export async function waitForPing(api: RunningApi, port: number, timeoutMs = 20_000): Promise<boolean> {
	const deadline = Date.now() + timeoutMs;

	while (Date.now() < deadline) {
		if (api.child.exitCode !== null || api.child.signalCode !== null) return false;

		try {
			const res = await fetch(`http://127.0.0.1:${port}/server/ping`);
			if ((await res.text()) === 'pong') return true;
		} catch {
			// not listening yet
		}

		await sleep(200);
	}

	return false;
}

export async function stopApi(api: RunningApi): Promise<void> {
	if (api.child.exitCode === null && api.child.signalCode === null) api.child.kill('SIGTERM');
	await api.exited;
}
