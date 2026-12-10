import { connectDemo, type DbClient } from "demo-dal";
import { config } from "./config.js";

export type { DbClient };
export const db: DbClient = connectDemo(config.databaseUrl);
