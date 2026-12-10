import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

type ReadyCheck = () => Promise<void>;

declare module "fastify" {
	interface FastifyInstance {
		addReadyCheck(name: string, check: ReadyCheck): void;
	}
}

/**
 * Adds `/livez` (process is up) and `/readyz` (every registered dependency
 * check passes) routes, and decorates `app.addReadyCheck` so resource plugins
 * register their own readiness checks.
 */
export const healthPlugin: FastifyPluginAsync = fp(
	async (app) => {
		const checks: { name: string; check: ReadyCheck }[] = [];
		app.decorate("addReadyCheck", (name, check) => {
			checks.push({ name, check });
		});
		app.get("/livez", async () => ({ status: "ok" }));
		app.get("/readyz", async (_req, reply) => {
			const results = await Promise.all(
				checks.map(async ({ name, check }) => {
					try {
						await check();
						return { name, ok: true as const };
					} catch (err) {
						return { name, ok: false as const, error: (err as Error).message };
					}
				}),
			);
			const ready = results.every((r) => r.ok);
			return reply
				.status(ready ? 200 : 503)
				.send({ status: ready ? "ready" : "not_ready", checks: results });
		});
	},
	{ name: "fastify-health" },
);
