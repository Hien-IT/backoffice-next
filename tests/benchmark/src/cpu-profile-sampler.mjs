// Copied into an app container and run there by profile.ts: opens the inspector of the app's node process (SIGUSR1,
// 127.0.0.1:9229 inside the container), samples its CPU through the DevTools protocol for `seconds` and writes the
// .cpuprofile JSON to stdout. Usage: node cpu-profile-sampler.mjs <command line regex> <seconds>
import { readdirSync, readFileSync } from 'node:fs';

const [match, seconds] = process.argv.slice(2);

const nodes = readdirSync('/proc')
	.filter((entry) => /^\d+$/.test(entry) && Number(entry) !== process.pid)
	.map((entry) => {
		try {
			return [entry, readFileSync(`/proc/${entry}/cmdline`, 'utf8').replaceAll('\0', ' ').trim()];
		} catch {
			return [entry, ''];
		}
	})
	.filter(([, command]) => /^(\/usr\/local\/bin\/)?node /.test(command));

const pid = nodes.find(([, command]) => new RegExp(match).test(command))?.[0];

if (!pid) throw new Error(`no node process matches /${match}/; node processes: ${JSON.stringify(nodes)}`);

process.kill(Number(pid), 'SIGUSR1');

let target;

for (let i = 0; i < 50 && !target; i++) {
	await new Promise((resolve) => setTimeout(resolve, 100));
	// The inspector only listens on the container's loopback and speaks plain HTTP.
	// nosemgrep: typescript.react.security.react-insecure-request.react-insecure-request
	target = await fetch('http://127.0.0.1:9229/json/list')
		.then((res) => res.json())
		.then((list) => list[0])
		.catch(() => undefined);
}

if (!target) throw new Error(`the inspector of process ${pid} did not open`);

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
	ws.onopen = resolve;
	ws.onerror = reject;
});

let id = 0;
const pending = new Map();
ws.onmessage = (event) => {
	const message = JSON.parse(event.data);
	pending.get(message.id)?.(message);
};

const send = (method, params = {}) =>
	new Promise((resolve) => {
		pending.set(++id, resolve);
		ws.send(JSON.stringify({ id, method, params }));
	});

// CPU clock ticks (utime + stime) of every thread in the container, keyed "<process>/<thread id> <name>": the profile only
// sees the app's main thread, the gate the whole container (GC helpers, libuv pool, worker threads, other processes).
const ticks = () => {
	const out = {};
	for (const proc of readdirSync('/proc').filter((entry) => /^\d+$/.test(entry))) {
		let tasks;
		let name;
		try {
			tasks = readdirSync(`/proc/${proc}/task`);
			name =
				proc === pid
					? 'app'
					: proc === String(process.pid)
						? 'sampler'
						: `${proc} ${nodes.find(([p]) => p === proc)?.[1] ?? readFileSync(`/proc/${proc}/comm`, 'utf8').trim()}`;
		} catch {
			continue; // process ended
		}
		for (const task of tasks) {
			try {
				const stat = readFileSync(`/proc/${proc}/task/${task}/stat`, 'utf8');
				const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
				// The V8 platform threads and worker threads are all named "node": the thread id (creation order) tells them apart.
				const thread = task === proc ? 'main' : `${task} ${stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')'))}`;
				const key = `${name}/${thread}`;
				out[key] = (out[key] ?? 0) + Number(fields[11]) + Number(fields[12]);
			} catch {
				// thread ended
			}
		}
	}
	return out;
};

await send('Profiler.enable');
await send('Profiler.setSamplingInterval', { interval: 200 });
const before = ticks();
await send('Profiler.start');
await new Promise((resolve) => setTimeout(resolve, Number(seconds) * 1000));
const { result } = await send('Profiler.stop');
const after = ticks();
const memory = await send('Runtime.evaluate', { expression: 'JSON.stringify(process.memoryUsage())' });
await send('Profiler.disable');
ws.close();

const threads = Object.fromEntries(
	Object.entries(after)
		.map(([key, value]) => [key, value - (before[key] ?? 0)])
		.filter(([, value]) => value > 0)
		.sort((a, b) => b[1] - a[1]),
);
// `threadTicks` (USER_HZ, 100 per second) and `memory` (process.memoryUsage() at the end) ride along in the profile;
// DevTools and speedscope ignore the extra keys.
process.stdout.write(
	JSON.stringify({ ...result.profile, threadTicks: threads, memory: JSON.parse(memory.result?.result?.value ?? 'null') }),
);
