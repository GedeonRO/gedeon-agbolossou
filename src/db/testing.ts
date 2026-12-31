import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./client";
import * as schema from "./schema";
import type { NewVisit } from "./schema";

// Test helpers only: nothing in the app imports this file.

// A fresh in-memory Postgres with the real migrations applied.
export async function createTestDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

export function visitFixture(overrides: Partial<NewVisit> = {}): NewVisit {
  return {
    visitorHash: "a".repeat(64),
    startedAt: new Date("2026-12-30T10:00:00Z"),
    lastSeenAt: new Date("2026-12-30T10:00:00Z"),
    landingPath: "/fr",
    lang: "fr",
    source: "Direct",
    device: "desktop",
    ...overrides,
  };
}
