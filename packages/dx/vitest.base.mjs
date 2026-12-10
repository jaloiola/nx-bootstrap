import tsconfigPaths from "vite-tsconfig-paths";

// Resolve `#*` subpath-import aliases to ./src via each package's tsconfig
// paths, so specs test source (not the built dist the `imports` field targets).
const paths = () =>
	tsconfigPaths({ root: process.cwd(), ignoreConfigErrors: true });

/** Unit project: fast, isolated specs beside the source. */
export const unitProject = {
	plugins: [paths()],
	test: { name: "unit", include: ["src/**/*.spec.ts"] },
};

/** Integration project: shares a real DB, so files run serially with long timeouts. */
export const integrationProject = {
	plugins: [paths()],
	test: {
		name: "integration",
		include: ["tests/**/*.test.ts"],
		fileParallelism: false,
		testTimeout: 30_000,
		hookTimeout: 30_000,
	},
};
