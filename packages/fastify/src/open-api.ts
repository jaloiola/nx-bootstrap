import { OpenAPIGenerator } from "@orpc/openapi";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import scalarPlugin from "@scalar/fastify-api-reference";
import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

const pluginName = "fastify-open-api";

export interface OpenApiPluginOptions {
	title: string;
	port: number;
}

/** Serves `/openapi.json` (from `app.appRouter`) and a Scalar reference at `/reference`. */
export const openApiPlugin = fp(
	async (app: FastifyInstance, opts: OpenApiPluginOptions) => {
		const { title, port } = opts;
		const generator = new OpenAPIGenerator({
			schemaConverters: [new ZodToJsonSchemaConverter()],
		});

		app.get("/openapi.json", async () =>
			generator.generate(app.appRouter, {
				info: { title, version: "1.0.0" },
				servers: [{ url: `http://127.0.0.1:${port}/api` }],
			}),
		);

		await app.register(scalarPlugin, {
			routePrefix: "/reference",
			configuration: {
				pageTitle: `${title} Reference`,
				url: `http://127.0.0.1:${port}/openapi.json`,
			},
		});
	},
	{ name: pluginName, dependencies: ["fastify-module"] },
);
