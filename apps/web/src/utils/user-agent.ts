// Backoffice (spec 036, contracts/web.md): the browser and system names of a session's user agent, for the Sessions
// card. Order matters: Edge and Opera strings also say "Chrome", Chrome's says "Safari"; iOS strings say "Mac OS X",
// Android's say "Linux". The iOS shells of Chrome, Edge and Firefox name themselves CriOS, EdgiOS, FxiOS.
const BROWSERS: [RegExp, string][] = [
	[/\bEdg(e|A|iOS)?\//, 'Edge'],
	[/\bOPR\/|\bOpera\b/, 'Opera'],
	[/\bChrome\/|\bCriOS\//, 'Chrome'],
	[/\bFirefox\/|\bFxiOS\//, 'Firefox'],
	[/\bSafari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
	[/\biPhone\b|\biPad\b|\biPod\b/, 'iOS'],
	[/\bAndroid\b/, 'Android'],
	[/\bWindows\b/, 'Windows'],
	[/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
	[/\bLinux\b|\bX11\b/, 'Linux'],
];

const first = (ua: string, list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1] ?? null;

export function describeUserAgent(ua: string | null | undefined): { browser: string | null; os: string | null } {
	if (!ua) return { browser: null, os: null };
	return { browser: first(ua, BROWSERS), os: first(ua, SYSTEMS) };
}
