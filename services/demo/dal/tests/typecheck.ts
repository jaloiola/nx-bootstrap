import { createRepository } from "@org/dal";
import type { Kysely } from "kysely";
import { accounts, type Database } from "../src/index.js";

declare const db: Kysely<Database>;
const repo = accounts(db);

// Each line below must be a type error.
// @ts-expect-error unknown column in where
repo.findMany({ where: (eb) => eb("nope", "=", "x") });
// @ts-expect-error wrong value type in where
repo.findMany({ where: (eb) => eb("name", "=", 5) });
// @ts-expect-error unknown column in orderBy
repo.findMany({ orderBy: [["nope"]] });
// @ts-expect-error missing required column on insert
repo.insert({ id: "a" });
// @ts-expect-error unknown column on update
repo.updateById("a", { nope: 1 });
// @ts-expect-error unknown upsert target
repo.upsert({ id: "a", name: "x" }, { target: "nope" });
// @ts-expect-error a table that is not in Database
createRepository(db, "nope");
const row = await repo.findById("a");
// @ts-expect-error a column the row does not have
row?.nope;
