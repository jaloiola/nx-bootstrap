import { promises as fs } from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { FileMigrationProvider, type Kysely, Migrator } from "kysely";

/**
 * Applies the migration files in `folder` the database has not seen, in file-name order.
 * Each file exports `up(db)` and `down(db)`. Leaves the client open.
 */
export async function migrateToLatest<DB>(
	db: Kysely<DB>,
	folder: URL,
): Promise<void> {
	const migrator = new Migrator({
		db,
		provider: new FileMigrationProvider({
			fs,
			path,
			migrationFolder: fileURLToPath(folder),
		}),
	});
	const { error, results = [] } = await migrator.migrateToLatest();
	for (const r of results) {
		if (r.status === "Error") {
			throw new Error(`migration ${r.migrationName} failed`, { cause: error });
		}
	}
	if (error) {
		throw error instanceof Error ? error : new Error(String(error));
	}
}

/** Same, then closes the client: for a one-shot migrate script. */
export async function runMigrations<DB>(
	db: Kysely<DB>,
	folder: URL,
): Promise<void> {
	try {
		await migrateToLatest(db, folder);
	} finally {
		await db.destroy();
	}
}
