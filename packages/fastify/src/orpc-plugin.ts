import { OpenAPIHandler } from "@orpc/openapi/fastify";
import { onError } from "@orpc/server";
import type { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";

const pluginName = "fastify-orpc";

export interface OrpcPluginOptions {
	/** Per request: the app for its decorations, the request for its caller. */
	context: (
		app: FastifyInstance,
		req: FastifyRequest,
	) => Record<string, unknown> | Promise<Record<string, unknown>>;
}

/** Mounts the merged `app.appRouter` as an oRPC OpenAPI handler at `/api/*`. */
export const orpcPlugin = fp(
	async (app: FastifyInstance, opts: OrpcPluginOptions) => {
		const { context } = opts;
		const logger = app.log.child({ plugin: pluginName });
		const handler = new OpenAPIHandler(app.appRouter, {
			interceptors: [onError((error) => logger.error(error))],
		});

		app.all("/api/*", async (req, reply) => {
			const { matched } = await handler.handle(req, reply, {
				prefix: "/api",
				context: await context(app, req),
			});
			if (!matched) {
				reply.status(404).send({ error: "not found" });
			}
		});
	},
	{ name: pluginName, dependencies: ["fastify-module"] },
);
