import type * as z from "zod";

/**
 * Validate the browser-visible env (PUBLIC_* via import.meta.env) at build.
 * Node-free by design: this module must never pull in the server loader, so the
 * server config + secrets can't reach the bundle.
 */
export function loadClientSettings<Schema extends z.ZodObject>(
	schema: Schema,
	runtimeEnv: Record<string, unknown>,
): z.infer<Schema> {
	return schema.parse(runtimeEnv);
}
