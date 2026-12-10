import type * as z from "zod";
import { loadConfigSync } from "zod-config";
import { dotEnvAdapter } from "zod-config/dotenv-adapter";
import { envAdapter } from "zod-config/env-adapter";
import { jsonAdapter } from "zod-config/json-adapter";
import {
	type ProviderOptions,
	type ProviderSettings,
	type ProviderVariants,
	providerSchemas,
} from "./provider.js";

type Shape = z.ZodObject;
type EmptyShape = z.ZodObject<Record<string, never>>;

function loadEnvObject<Env extends Shape>(schema: Env): z.infer<Env> {
	return loadConfigSync({
		schema,
		adapters: [
			dotEnvAdapter({
				path: ".env",
				silent: true,
				keyMatching: "lenient",
				nestingSeparator: "__",
			}),
			envAdapter({ keyMatching: "lenient", nestingSeparator: "__" }),
		],
	}) as z.infer<Env>;
}

function loadJsonObject<Config extends Shape>(
	schema: Config,
	configFile: string,
): z.infer<Config> {
	return loadConfigSync({
		schema,
		adapters: [
			jsonAdapter({
				path: configFile,
				silent: true,
			}),
		],
	}) as z.infer<Config>;
}

export function loadSettings<
	Env extends Shape,
	Config extends Shape = EmptyShape,
>(opts: {
	env: Env;
	config?: Config;
	configFile?: string;
	provider?: undefined;
}): z.infer<Env> & z.infer<Config>;

export function loadSettings<
	Env extends Shape,
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
	Config extends Shape = EmptyShape,
>(opts: {
	env: Env;
	config?: Config;
	configFile?: string;
	provider: ProviderOptions<Key, Nest, Variants>;
}): z.infer<Env> & z.infer<Config> & ProviderSettings<Key, Nest, Variants>;

/**
 * Load settings once at boot from two disjoint sources, merged into one object.
 * `env` comes only from process.env/.env; `config` only from a json file. A
 * missing/invalid value throws here, dead on start, fails the deploy.
 *
 * Pass `provider` to flip between vendor configs without requiring the inactive
 * variant's fields. Active config is nested under `provider.nest`.
 */
export function loadSettings(opts: {
	env: Shape;
	config?: Shape;
	configFile?: string;
	provider?: ProviderOptions<string, string, ProviderVariants>;
}): Record<string, unknown> {
	const fileConfig = opts.config
		? loadJsonObject(opts.config, opts.configFile ?? "config/default.json")
		: {};

	if (opts.provider === undefined) {
		const env = loadEnvObject(opts.env);
		return { ...env, ...fileConfig };
	}

	const { wire, parse } = providerSchemas(opts.env, opts.provider);
	const env = loadEnvObject(wire);
	return parse({ ...env, ...fileConfig }) as Record<string, unknown>;
}
