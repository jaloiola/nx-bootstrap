import { PGlite } from "@electric-sql/pglite";
import { migrateToLatest } from "@org/dal";
import { CamelCasePlugin, Kysely } from "kysely";
import { PGliteDialect } from "kysely-pglite-dialect";
import { expect, test } from "vitest";
import { accountRepo, accounts, type Database } from "../src/index.js";

const migrations = new URL("../src/migrations/", import.meta.url);

async function freshDb(): Promise<Kysely<Database>> {
	const db = new Kysely<Database>({
		dialect: new PGliteDialect(new PGlite()),
		plugins: [new CamelCasePlugin()],
	});
	await migrateToLatest(db, migrations);
	return db;
}

test("insert, find, soft delete and restore", async () => {
	const db = await freshDb();
	const repo = accounts(db);
	await repo.insert({ id: "a1", name: "Ann" });
	expect((await repo.findByIdOrThrow("a1")).name).toBe("Ann");
	expect(await accountRepo(db).get("a1")).toEqual({ id: "a1", name: "Ann" });

	await repo.deleteById("a1");
	expect(await repo.findById("a1")).toBeUndefined();
	expect(await repo.findById("a1", { withDeleted: true })).toBeDefined();

	await repo.restoreById("a1");
	expect(await repo.count()).toBe(1);
});

test("page walks the table by id", async () => {
	const db = await freshDb();
	const repo = accounts(db);
	for (const id of ["a", "b", "c"]) {
		await repo.insert({ id, name: id });
	}
	const first = await repo.page({ limit: 2 });
	expect(first.items.map((r) => r.id)).toEqual(["a", "b"]);
	const second = await repo.page({ limit: 2, cursor: first.cursor });
	expect(second.items.map((r) => r.id)).toEqual(["c"]);
	expect(second.cursor).toBeUndefined();
});

test("where, orderBy, findOne and count", async () => {
	const db = await freshDb();
	const repo = accounts(db);
	await repo.insertMany([
		{ id: "a", name: "Zed" },
		{ id: "b", name: "Amy" },
		{ id: "c", name: "Amy" },
	]);
	const amys = await repo.findMany({
		where: (eb) => eb("name", "=", "Amy"),
		orderBy: [["id", "desc"]],
	});
	expect(amys.map((r) => r.id)).toEqual(["c", "b"]);
	expect(
		(await repo.findOne({ where: (eb) => eb("name", "=", "Zed") }))?.id,
	).toBe("a");
	expect(await repo.count((eb) => eb("name", "=", "Amy"))).toBe(2);
	const page = await repo.page({
		limit: 5,
		where: (eb) => eb("name", "=", "Amy"),
	});
	expect(page.items).toHaveLength(2);
});

test("upsert writes once and updates on conflict", async () => {
	const db = await freshDb();
	const repo = accounts(db);
	await repo.upsert({ id: "a", name: "One" }, { target: "id" });
	const again = await repo.upsert({ id: "a", name: "Two" }, { target: "id" });
	expect(again.name).toBe("Two");
	expect(await repo.count()).toBe(1);
});
