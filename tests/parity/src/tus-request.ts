// Raw TUS requests shared by the 007 TUS parity file and the 019 deploy suite (moved from files/tus.test.ts).
import http from 'node:http';

export const b64 = (value: string) => Buffer.from(value).toString('base64');
export const metadata = (values: Record<string, string>) =>
	Object.entries(values)
		.map(([k, v]) => `${k} ${b64(v)}`)
		.join(',');

export interface TusResponse {
	status: number;
	headers: Record<string, string>;
	body: string;
}

// Above the 30 s a request may wait for the upload lock, below the 120 s of a deploy test: a request nobody answers
// (the lb passed on only a part of the body, CI 51759052343) fails with its URL, and the test's `finally` still runs.
const IDLE_TIMEOUT = 60_000;

/** A raw TUS request (node:http: HEAD and PATCH bodies the way tus-js-client sends them). */
export function tus(base: string, method: string, path: string, headers: Record<string, string>, body?: Buffer) {
	return new Promise<TusResponse>((resolve, reject) => {
		const url = new URL(path, base);
		const req = http.request(
			url,
			{
				method,
				timeout: IDLE_TIMEOUT,
				headers: { 'tus-resumable': '1.0.0', ...headers, ...(body ? { 'content-length': String(body.length) } : {}) },
			},
			(res) => {
				const chunks: Buffer[] = [];
				res.on('data', (c: Buffer) => chunks.push(c));
				res.on('end', () =>
					resolve({
						status: res.statusCode ?? 0,
						headers: Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, String(v)])),
						body: Buffer.concat(chunks).toString('utf8'),
					}),
				);
			},
		);

		req.on('error', reject);
		req.on('timeout', () => req.destroy(new Error(`${method} ${url.href}: no answer for ${IDLE_TIMEOUT / 1000} s`)));
		if (body) req.write(body);
		req.end();
	});
}
