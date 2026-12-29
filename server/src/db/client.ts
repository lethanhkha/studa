import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

const { Pool } = pg;

export type StudaDb = NodePgDatabase<typeof schema>;

export interface DbConnection {
  db: StudaDb;
  checkHealth: () => Promise<boolean>;
  close: () => Promise<void>;
}

export function createPgDb(databaseUrl: string): DbConnection {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  const db = drizzle(pool, { schema });

  async function checkHealth(): Promise<boolean> {
    try {
      await pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async function close(): Promise<void> {
    await pool.end();
  }

  return { db, checkHealth, close };
}
