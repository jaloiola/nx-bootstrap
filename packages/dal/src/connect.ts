import { CamelCasePlugin, Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";

/** A Kysely client over a pg pool; snake_case columns appear as camelCase in code. */
export function connect<DB>(connectionString: string): Kysely<DB> {
	return new Kysely<DB>({
		dialect: new PostgresDialect({ pool: new Pool({ connectionString }) }),
		plugins: [new CamelCasePlugin()],
	});
}
