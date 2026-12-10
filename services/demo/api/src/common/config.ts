import { databaseSchema, serverSchema } from "@org/settings";
import { loadSettings } from "@org/settings/server";
import * as z from "zod";

export const settings = loadSettings({
	env: z.object({
		...serverSchema.shape,
		...databaseSchema.shape,
		mountPrefix: z.string(),
	}),
});

export type Settings = typeof settings;

/** Alias kept so existing call sites reading `config` don't churn. */
export const config = settings;
export type Config = Settings;
