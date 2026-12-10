import { describe, expect, it } from "vitest";
import * as z from "zod";
import { loadSettings } from "./server.js";

describe("loadSettings", () => {
	it("throws when a required env var is missing", () => {
		expect(() =>
			loadSettings({ env: z.object({ mustExist: z.string() }) }),
		).toThrow();
	});

	it("reads + coerces from process.env and merges config", () => {
		process.env.WIDGET_COUNT = "7";
		const settings = loadSettings({
			env: z.object({ widgetCount: z.coerce.number() }),
			config: z.object({}),
		});
		expect(settings.widgetCount).toBe(7);
	});

	it("provider flip uses vendor-prefixed env and nests active config", () => {
		process.env.PORT = "7200";
		process.env.STORE_PROVIDER = "alpha";
		process.env.ALPHA_APP_ID = "app_test";
		process.env.ALPHA_API_KEY = "alpha_key";
		delete process.env.BETA_PRIVATE_API_KEY;
		delete process.env.BETA_PROXY_URL;
		delete process.env.BETA_ENVIRONMENT;

		const settings = loadSettings({
			env: z.object({
				port: z.coerce.number(),
			}),
			provider: {
				key: "storeProvider",
				nest: "store",
				variants: {
					alpha: {
						schema: z.object({
							appId: z.string().min(1),
							apiKey: z.string().min(1),
						}),
						envPrefix: "alpha",
					},
					beta: {
						schema: z.object({
							privateApiKey: z.string().min(1),
							environment: z.enum(["test", "us", "eu"]),
							proxyUrl: z.string().min(1),
						}),
						envPrefix: "beta",
					},
				},
			},
		});

		expect(settings.storeProvider).toBe("alpha");
		if (settings.storeProvider !== "alpha") {
			throw new Error("expected alpha");
		}
		expect(settings.store.appId).toBe("app_test");
		expect(settings.store.apiKey).toBe("alpha_key");
	});

	it("provider flip maps BETA_PRIVATE_API_KEY to store.privateApiKey", () => {
		process.env.STORE_PROVIDER = "beta";
		process.env.BETA_PRIVATE_API_KEY = "key_test_private";
		process.env.BETA_ENVIRONMENT = "test";
		process.env.BETA_PROXY_URL = "https://api.beta.example/proxy";
		delete process.env.ALPHA_APP_ID;
		delete process.env.ALPHA_API_KEY;

		const settings = loadSettings({
			env: z.object({}),
			provider: {
				key: "storeProvider",
				nest: "store",
				variants: {
					alpha: {
						schema: z.object({
							appId: z.string().min(1),
							apiKey: z.string().min(1),
						}),
						envPrefix: "alpha",
					},
					beta: {
						schema: z.object({
							privateApiKey: z.string().min(1),
							environment: z.enum(["test", "us", "eu"]),
							proxyUrl: z.string().min(1),
						}),
						envPrefix: "beta",
					},
				},
			},
		});

		expect(settings.storeProvider).toBe("beta");
		if (settings.storeProvider !== "beta") {
			throw new Error("expected beta");
		}
		expect(settings.store.privateApiKey).toBe("key_test_private");
	});
});
