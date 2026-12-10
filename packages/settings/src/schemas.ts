import * as z from "zod";

/** Reusable env-schema fragments. All required - no defaults (missing => throw at boot). */

export const databaseSchema = z.object({
	databaseUrl: z.string(),
});

export const serverSchema = z.object({
	port: z.coerce.number(),
});
