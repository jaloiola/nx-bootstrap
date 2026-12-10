import { runMigrations } from "@org/dal";
import { connectDemo, migrationsFolder } from "./index.js";

const url = process.env.DATABASE_URL;
if (!url) {
	throw new Error("DATABASE_URL is not set");
}
await runMigrations(connectDemo(url), migrationsFolder);
