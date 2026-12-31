import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { events, links, pageviews, visits } from "./schema";
import { createTestDb, visitFixture } from "./testing";

test("deleting a visit removes its page views and events", async () => {
  const db = await createTestDb();
  const [visit] = await db.insert(visits).values(visitFixture()).returning();
  const [page] = await db
    .insert(pageviews)
    .values({
      id: randomUUID(),
      visitId: visit.id,
      loadId: randomUUID(),
      path: "/fr",
      kind: "home",
      startedAt: new Date("2026-12-30T10:00:00Z"),
    })
    .returning();
  await db.insert(events).values({
    visitId: visit.id,
    pageviewId: page.id,
    name: "email_copy",
    at: new Date("2026-12-30T10:00:05Z"),
  });
  expect(page.durationMs).toBe(0);

  await db.delete(visits).where(eq(visits.id, visit.id));

  expect(await db.select().from(pageviews)).toHaveLength(0);
  expect(await db.select().from(events)).toHaveLength(0);
});

test("a link code is unique", async () => {
  const db = await createTestDb();
  await db.insert(links).values({ slug: "acme", label: "Acme" });
  await expect(db.insert(links).values({ slug: "acme", label: "Autre" })).rejects.toThrow();
});
