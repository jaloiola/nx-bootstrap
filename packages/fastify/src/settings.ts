import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

/**
 * Decorates `app.settings` with the service's settings (loaded via
 * @org/settings). The service augments FastifyInstance.settings with its own
 * Settings type, which is where `app.settings` gets its shape.
 */
export function settingsPlugin(settings: unknown): FastifyPluginAsync {
	return fp(
		async (app) => {
			app.decorate("settings", settings);
		},
		{ name: "fastify-settings" },
	);
}
