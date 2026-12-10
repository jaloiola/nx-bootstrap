import type { ColumnType, Generated, Insertable, Selectable } from "kysely";

// Table types, camelCase because the client runs CamelCasePlugin. Keep in step with
// src/migrations (or generate with kysely-codegen against a migrated database).
export interface AccountTable {
	id: string;
	name: string;
	createdAt: Generated<ColumnType<Date, string | undefined, never>>;
	deletedAt: ColumnType<Date | null, string | null | undefined, string | null>;
}

export interface Database {
	account: AccountTable;
}

export type AccountRow = Selectable<AccountTable>;
export type NewAccount = Insertable<AccountTable>;
