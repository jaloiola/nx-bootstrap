import type { FastifyBaseLogger } from "fastify";
import type { Config } from "#common/config.js";
import type { DbClient } from "#common/db.js";

export type { DbClient };

declare module "fastify" {
	interface FastifyInstance {
		settings: Config;
		db: DbClient;
	}
}

/**
 * oRPC handler context, built per request by @org/fastify's orpcPlugin
 * from the decorated app (settingsPlugin + kyselyPlugin run first).
 */
export interface AppContext {
	db: DbClient;
	log: FastifyBaseLogger;
}
