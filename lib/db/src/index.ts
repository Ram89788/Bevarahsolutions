import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

export const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

export const db: NodePgDatabase<typeof schema> = pool
  ? drizzle(pool, { schema })
  : (new Proxy({} as NodePgDatabase<typeof schema>, {
      get(_target, prop) {
        if (prop === "then") return undefined;
        throw new Error(
          "DATABASE_URL is not configured. Please add your Supabase PostgreSQL connection string to your environment variables.",
        );
      },
    }));

export * from "./schema";
