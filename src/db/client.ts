import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Every query function takes this type, so the same code runs on Neon in
// production and on the in-memory Postgres the tests use.
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

// Kept on globalThis so hot reloads in development reuse one connection pool.
const store = globalThis as { portfolioDb?: Db };

// Null when no database is configured: the public site has to work without one.
// A pool (WebSocket) rather than Neon's HTTP driver, because recording a visit
// needs an interactive transaction.
export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  store.portfolioDb ??= drizzle(new Pool({ connectionString: url }), { schema });
  return store.portfolioDb;
}
