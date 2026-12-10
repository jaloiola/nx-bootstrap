/** Shared tsup fields for Node ESM builds. Spread into a config: `...nodeTsup(options)`. */
export const nodeTsup = (options) => ({
	format: ["esm"],
	target: "es2022",
	platform: "node",
	keepNames: true,
	sourcemap: !options.watch,
});

// The four build shapes in this workspace. Each returns the function tsup's
// defineConfig expects, so a project's config is one line plus any override:
//
//   export default defineConfig(libModules());
//
// Specs are excluded everywhere: they belong to vitest, never to dist.
const NOT_SPECS = "!src/**/*.spec.ts";

/**
 * A library consumed module-by-module. bundle:false emits one file per source
 * module, so every module is an entry - an index-only entry would leave its
 * re-exports dangling. Declarations are tsc's, from dx:compile, and land in
 * this same dist - hence no dts here and clean:false.
 */
export function libModules(overrides = {}) {
	return (options) => ({
		...nodeTsup(options),
		entry: ["src/**/*.ts", NOT_SPECS],
		clean: false,
		bundle: false,
		minify: !options.watch,
		treeshake: true,
		...overrides,
	});
}

/** A library with a fixed set of public entry points (its exports map). */
export function libEntries(entry, overrides = {}) {
	return (options) => ({
		...nodeTsup(options),
		entry,
		// tsc's declarations share this dist; a clean would delete them.
		clean: false,
		bundle: false,
		...overrides,
	});
}

/**
 * A Fastify app: every module emitted under dist/app, no declarations. The
 * nested outDir is what makes cleaning safe here - tsc's declarations sit in
 * dist, untouched.
 */
export function appModules(overrides = {}) {
	return (options) => ({
		...nodeTsup(options),
		entry: ["src/**/*", NOT_SPECS],
		outDir: "dist/app",
		bundle: false,
		clean: true,
		...overrides,
	});
}

/**
 * A standalone process (worker / query service) started from one entry.
 * Shares dist with tsc's declarations, so it cannot clean either - use the
 * `clean` task to wipe dist.
 */
export function serviceEntry(entry, overrides = {}) {
	return (options) => ({
		...nodeTsup(options),
		entry,
		outDir: "dist",
		clean: false,
		...overrides,
	});
}
