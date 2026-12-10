import { PGlite } from "@electric-sql/pglite";
import { migrateToLatest } from "@org/dal";
import {
	healthPlugin,
	kyselyPlugin,
	modulePlugin,
	openApiPlugin,
	orpcPlugin,
	settingsPlugin,
} from "@org/fastify";
import { createApiClient } from "demo-contract";
import { accounts, type Database, migrationsFolder } from "demo-dal";
import Fastify from "fastify";
import { CamelCasePlugin, Kysely } from "kysely";
import { PGliteDialect } from "kysely-pglite-dialect";
import { afterAll, beforeAll, expect, test } from "vitest";

const db = new Kysely<Database>({
	dialect: new PGliteDialect(new PGlite()),
	plugins: [new CamelCasePlugin()],
});
const app = Fastify();
let origin: string;

beforeAll(async () => {
	await migrateToLatest(db, migrationsFolder);
	await accounts(db).insert({ id: "a1", name: "Ann" });
	await app.register(settingsPlugin({ databaseUrl: "unused" }));
	await app.register(healthPlugin);
	await app.register(kyselyPlugin(() => db));
	await app.register(modulePlugin, {
		dir: `${import.meta.dirname}/../src/modules`,
	});
	await app.register(orpcPlugin, {
		context: (instance) => ({ db: instance.db, log: instance.log }),
	});
	await app.register(openApiPlugin, { title: "demo API", port: 0 });
	origin = await app.listen({ port: 0, host: "127.0.0.1" });
});

afterAll(async () => {
	await app.close();
});

test("readyz sees the database", async () => {
	const res = await fetch(`${origin}/readyz`);
	expect(res.status).toBe(200);
});

test("the typed OpenAPI client reads an account", async () => {
	const client = createApiClient({ url: `${origin}/api` });
	expect(await client.account.get({ id: "a1" })).toEqual({
		id: "a1",
		name: "Ann",
	});
	expect(await client.account.get({ id: "nope" })).toBeNull();
});

test("the contract is served as OpenAPI", async () => {
	const spec = (await (await fetch(`${origin}/openapi.json`)).json()) as {
		paths: Record<string, unknown>;
	};
	expect(Object.keys(spec.paths)).toContain("/accounts/{id}");
});
