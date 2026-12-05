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

await send('Profiler.enable');
await send('Profiler.setSamplingInterval', { interval: 200 });
await send('Profiler.start');
await new Promise((resolve) => setTimeout(resolve, Number(seconds) * 1000));
const { result } = await send('Profiler.stop');
await send('Profiler.disable');
ws.close();

process.stdout.write(JSON.stringify(result.profile));
