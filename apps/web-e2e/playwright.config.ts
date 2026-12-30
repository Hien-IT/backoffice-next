import { defineConfig, devices, type Project } from '@playwright/test';
import { e2eConfig, isCors, webUrl } from './src/helpers/config.js';

// Feature 012 (contracts/e2e.md §2, FR-071, FR-090). E2E_CONFIG picks the configuration of the parity profile `web`:
// proxy-directus (8161), proxy-api (8162), cors (localhost:8181 -> 127.0.0.1:8163); unset = the Vite dev server.
// BASE_URL overrides the web URL of the configuration. The three runs share one database: one worker.
const VIEWPORTS = { 768: { width: 768, height: 1024 }, 1280: { width: 1280, height: 800 } };
const BROWSERS = {
	chromium: devices['Desktop Chrome'],
	firefox: devices['Desktop Firefox'],
	webkit: devices['Desktop Safari'],
};

// Feature 014 (SC-001): outside chromium, the Content specs (content-*.spec.ts) run only when tagged @core; feature 015
// (contracts/tests.md) does the same for files-*.spec.ts and users-*.spec.ts. Feature 016 (SC-001, T116): of the
// settings-*.spec.ts, the three core specs (data model, field drawer, roles and policies) run on every browser, the
// others on chromium only; feature 017 adds the flow canvas (pointer drag, T051), the owner the Flows list (045,
// 2026-12-31). Feature 018 (SC-001): of the
// insights-*, activity and notifications specs only insights-edit (tile drag and resize) runs on every browser.
// Playwright tests grep against "<project> <file> <describe> <title> <tags>".
const CONTENT_NOT_CORE =
	/(?:content|files|users)-[\w-]+\.spec\.ts(?!.*@core)|settings-(?!data-model|field-detail|roles-policies|flows-editor|flows-overview)[\w-]+\.spec\.ts|insights-(?!edit)[\w-]+\.spec\.ts|(?:activity|notifications)\.spec\.ts|extensions-app\.spec\.ts/;
// Feature 014 (US7): the specs that also drive the Directus app (payload suite, parity UI) compare one browser and one
// width, chromium-1280; on the other projects they only add run time (the e2e-web job has a timeout). Feature 015
// adds the image editor spec (pixel comparison with the Directus app, SC-006); feature 016 the Settings parity UI and
// cross-use specs (the payload suite is under payload/); feature 017 the Flows cross-use spec; feature 018 the Insights
// parity UI and cross-use specs.
const DIRECTUS_APP_SPECS =
	/payload\/[\w-]+\.spec\.ts|content-parity-ui\.spec\.ts|files-image-editor\.spec\.ts|files-users-parity-ui\.spec\.ts|settings-parity-ui\.spec\.ts|settings-cross-use\.spec\.ts|settings-flows-cross-use\.spec\.ts|insights-parity-ui\.spec\.ts|insights-cross-use\.spec\.ts/;

let projects: Project[] = Object.entries(BROWSERS).flatMap(([browser, device]) =>
	Object.entries(VIEWPORTS).map(([width, viewport]) => ({
		name: `${browser}-${width}`,
		use: { ...device, viewport },
		...(browser === 'chromium'
			? width === '1280'
				? {}
				: { grepInvert: DIRECTUS_APP_SPECS }
			: { grepInvert: [CONTENT_NOT_CORE, DIRECTUS_APP_SPECS] }),
	})),
);

// D-243: the smallest supported width with touch. One spec in one browser and one configuration (the app is the same in
// all three), so CI grows by minutes, not by a third width of every spec.
const RESPONSIVE = /\/responsive\.spec\.ts$/;
projects = projects.map((project) => ({ ...project, testIgnore: RESPONSIVE }));
if (e2eConfig === 'proxy-api' || e2eConfig === 'dev') {
	projects.push({
		name: 'chromium-360',
		testMatch: RESPONSIVE,
		use: { ...BROWSERS.chromium, viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
	});
}

// Cross-site and dev: chromium only (FR-090); msedge only on runners that have it.
if (isCors) projects = projects.filter((p) => p.name === 'chromium-1280');
else if (e2eConfig === 'dev') projects = projects.filter((p) => p.name?.startsWith('chromium-'));
else if (process.env['PLAYWRIGHT_MSEDGE'] === '1') {
	projects.push({
		name: 'msedge-1280',
		use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: VIEWPORTS[1280] },
	});
}

// Spec 033 (FR-034, FR-035, research R10): DOCS_SHOTS=1 runs only the screenshot scripts of the documentation area
// (src/docs-shots/*.shots.ts, never matched by the projects above), by hand on a machine with chromium: one width, one
// pixel ratio, light theme. Each picture is a screenshot assertion against the committed file, rewritten only when it
// differs (`updateSnapshots: 'changed'`), so anti-aliasing noise does not rewrite a picture whose screen did not change
// (SC-010).
const docsShots = process.env['DOCS_SHOTS'] === '1';
if (docsShots) {
	projects = [
		{
			name: 'docs-shots',
			testMatch: /docs-shots\/.*\.shots\.ts$/,
			// English pictures (DOCS_LANG=en, lang.ts) go to images/en/ under the same names.
			snapshotPathTemplate: `../web/src/docs/content/images/${process.env['DOCS_LANG'] === 'en' ? 'en/' : ''}{arg}{ext}`,
			use: { ...devices['Desktop Chrome'], viewport: VIEWPORTS[1280], deviceScaleFactor: 1, colorScheme: 'light' },
		},
	];
}

export default defineConfig({
	testDir: './src',
	forbidOnly: !!process.env['CI'],
	retries: process.env['CI'] ? 1 : 0,
	workers: 1,
	reporter: process.env['CI'] ? 'line' : 'list',
	timeout: 120_000,
	use: { baseURL: webUrl, trace: 'retain-on-failure' },
	projects,
	...(docsShots ? { updateSnapshots: 'changed' as const } : {}),
	...(e2eConfig === 'dev' && !process.env['BASE_URL']
		? {
				webServer: {
					command: 'pnpm --filter @backoffice/web exec vite --host 127.0.0.1 --port 4200 --strictPort',
					url: `${webUrl}/admin/`,
					reuseExistingServer: true,
				},
			}
		: {}),
});
