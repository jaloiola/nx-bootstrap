import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { type Kysely, sql } from "kysely";
import "./health.js";

/**
 * Builds the service's Kysely client from `app.settings.databaseUrl`, decorates
 * `app.db`, and closes its pool on shutdown. The service augments
 * FastifyInstance.db with its own DbClient type, which is where `app.db` gets
 * its shape.
 */
export function kyselyPlugin<DB>(
	connect: (connectionString: string) => Kysely<DB>,
): FastifyPluginAsync {
	return fp(
		async (app) => {
			const { databaseUrl } = (
				app as unknown as {
					settings: { databaseUrl: string };
				}
			).settings;
			const db = connect(databaseUrl);
			app.decorate("db", db as never);
			app.addReadyCheck("db", async () => {
				await sql`select 1`.execute(db);
			});
			app.addHook("onClose", async () => {
				await db.destroy();
			});
		},
		{
			name: "fastify-kysely",
			dependencies: ["fastify-settings", "fastify-health"],
		},
	);
}
