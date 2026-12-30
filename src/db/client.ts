import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Every query function takes this type, so the same code runs on Neon in
// production and on the in-memory Postgres the tests use.
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

// Kept on globalThis so hot reloads in development reuse one connection pool.
const store = globalThis as { portfolioDb?: Db };

// Few connections: one page of the admin runs a dozen queries, which can wait
// their turn. And a limit on how long to wait for a database that does not
// answer, so a request fails with a message instead of hanging.
export const POOL_LIMITS = { max: 5, connectionTimeoutMillis: 5_000 } as const;

export function createPool(url: string): Pool {
  const pool = new Pool({ connectionString: url, ...POOL_LIMITS });
  // An idle connection that drops is reported here. Without a listener Node
  // would treat it as an uncaught exception; the pool simply opens another.
  // Only the error code is logged: the message can carry the database address.
  pool.on("error", (error: Error & { code?: string }) => {
    console.error("database connection lost", error.code ?? error.name);
  });
  return pool;
}

// Null when no database is configured: the public site has to work without one.
// A pool (WebSocket) rather than Neon's HTTP driver, because recording a visit
// needs an interactive transaction. The WebSocket it uses is Node's own, which
// exists from Node 22.
export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  store.portfolioDb ??= drizzle(createPool(url), { schema });
  return store.portfolioDb;
}
