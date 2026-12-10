import cors from "@fastify/cors";
import {
	healthPlugin,
	kyselyPlugin,
	modulePlugin,
	openApiPlugin,
	orpcPlugin,
	settingsPlugin,
} from "@org/fastify";
import { loggerOptions } from "@org/observability";
import { connectDemo } from "demo-dal";
import Fastify from "fastify";
import { config } from "./common/config.js";

const app = Fastify({ logger: loggerOptions, disableRequestLogging: true });

await app.register(settingsPlugin(config));
await app.register(healthPlugin);
await app.register(kyselyPlugin(connectDemo));
await app.register(cors, { origin: true, credentials: true });
await app.register(modulePlugin, {
	dir: `${import.meta.dirname}/modules`,
	mountPrefix: config.mountPrefix,
});
await app.register(orpcPlugin, {
	context: (instance) => ({ db: instance.db, log: instance.log }),
});
await app.register(openApiPlugin, {
	title: "demo API",
	port: config.port,
});

try {
	await app.listen({ host: "0.0.0.0", port: config.port });
} catch (err) {
	app.log.error(err);
	process.exit(1);
}

const shutdown = async () => {
	await app.close();
	process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
