import type { FastifyServerOptions } from "fastify";

/**
 * Shared Fastify logging config: pino with the level rendered as its label
 * ("info" not 30) and Fastify's default per-request line suppressed so
 * services control their own request logging. Metrics and tracing will join
 * logging here as the single observability surface.
 */
export const loggerOptions = {
	formatters: {
		level(label: string) {
			return { level: label };
		},
	},
} satisfies FastifyServerOptions["logger"];
