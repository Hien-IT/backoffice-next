import swc from 'unplugin-swc';
import { defineConfig, type UserConfig } from 'vitest/config';

export interface SharedVitestOptions {
	/** Minimum % for lines, functions, branches and statements (80 for api and BE libs, 60 for web). */
	coverageThreshold: number;
	/** Compile with SWC so NestJS decorator metadata is emitted. */
	swc?: boolean;
	environment?: 'node' | 'happy-dom';
	include?: string[];
	exclude?: string[];
	/** Extra files left out of the coverage measure (each use must say why). */
	coverageExclude?: string[];
}

export function createVitestConfig(options: SharedVitestOptions): UserConfig {
	const t = options.coverageThreshold;

	return defineConfig({
		// `swcrc: false`: the build's .swcrc minifies, and mangled code breaks vi.mock; decorators and target come from
		// the tsconfig here.
		plugins: options.swc ? [swc.vite({ swcrc: false, module: { type: 'es6' } })] : [],
		test: {
			environment: options.environment ?? 'node',
			...(options.include ? { include: options.include } : {}),
			...(options.exclude ? { exclude: options.exclude } : {}),
			coverage: {
				// Always on, so the `test` target enforces thresholds without a --coverage flag.
				enabled: true,
				provider: 'v8',
				reporter: ['text', 'lcov'],
				include: ['src/**'],
				exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', ...(options.coverageExclude ?? [])],
				thresholds: { lines: t, functions: t, branches: t, statements: t },
			},
		},
	});
}
