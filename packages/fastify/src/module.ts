import { glob } from "node:fs/promises";
import type { AnyRouter } from "@orpc/server";
import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

const pluginName = "fastify-module";

declare module "fastify" {
	interface FastifyInstance {
		appRouter: AnyRouter;
	}
}

export interface ModulePluginOptions {
	dir: string;
	mountPrefix?: string;
}

/** A module file's export: `(app) => router`. */
export type RouterFactory = (
	app: FastifyInstance,
) => AnyRouter | Promise<AnyRouter>;

function routerFactories(module: Record<string, unknown>) {
	return Object.entries(module)
		.filter(
			(entry): entry is [string, RouterFactory] =>
				entry[0].endsWith("Router") && typeof entry[1] === "function",
		)
		.map(([, factory]) => factory);
}

/**
 * Discovers every `*.router.{js,mjs,ts}` under `dir`, invokes each `*Router`
 * factory it exports as `(app) => router`, and merges them into one oRPC router
 * decorated as `app.appRouter`. The orpc + open-api plugins read it there.
 */
export const modulePlugin = fp(
	async (app: FastifyInstance, opts: ModulePluginOptions) => {
		const { dir, mountPrefix } = opts;
		app.log.info(
			`loading modules from '${dir}' with prefix '${mountPrefix ?? ""}'`,
		);

		let appRouter = {} as AnyRouter;
		for await (const entry of glob(`${dir}/**/*.router.{js,mjs,ts}`)) {
			const factories = routerFactories(await import(entry));
			if (factories.length === 0) {
				throw new Error(`${entry} exports no *Router factory`);
			}
			for (const factory of factories) {
				appRouter = { ...appRouter, ...(await factory(app)) };
			}
		}
		app.decorate<AnyRouter>("appRouter", appRouter);
	},
	{ name: pluginName },
);
