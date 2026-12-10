import { connect, createRepository, type Repository } from "@org/dal";
import type { Account, AccountRepo } from "demo-core";
import type { Kysely } from "kysely";
import type { Database } from "./schema.js";

export type { AccountRow, Database, NewAccount } from "./schema.js";

export type DbClient = Kysely<Database>;

export const connectDemo = (connectionString: string): Kysely<Database> =>
	connect<Database>(connectionString);

export const migrationsFolder = new URL("./migrations/", import.meta.url);

/** The account repository: generic CRUD from @org/dal, soft-deleting on `deletedAt`. */
export function accounts(
	db: Kysely<Database>,
): Repository<Database, "account"> {
	return createRepository(db, "account", { softDelete: "deletedAt" });
}

/** The port core defined, backed by Postgres. */
export function accountRepo(db: Kysely<Database>): AccountRepo {
	const repo = accounts(db);
	return {
		async get(id): Promise<Account | undefined> {
			const row = await repo.findById(id);
			return row && { id: row.id, name: row.name };
		},
	};
}
