import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { pageviews, visits } from "@/db/schema";
import { visitFixture } from "@/db/testing";
import { archiveLink } from "./links";
import { periodRange } from "./period";
import { seeded } from "./testing";
import { getVisit, listVisits } from "./visits";

const now = new Date("2026-12-30T15:20:00Z");
const all = periodRange("all", now);

test("lists newest first with a journey", async () => {
  const { visits: rows, total } = await listVisits(await seeded(), { range: all, limit: 50, offset: 0 });
  expect(total).toBe(4);
  expect(rows.map((row) => row.steps)).toEqual([
    ["Boble"],
    ["Accueil", "LinkedIn"],
    ["Accueil", "CV FR", "Boble"],
    ["Accueil"],
  ]);
  expect(rows[2]).toMatchObject({
    source: "LinkedIn",
    country: "FR",
    city: "Paris",
    durationMs: 180_000,
    refLabel: null,
  });
  expect(rows[1]).toMatchObject({ ref: "acme", refLabel: "Acme" });
});

test("pagination, period and link filter", async () => {
  const db = await seeded();
  const page = await listVisits(db, { range: all, limit: 2, offset: 2 });
  expect(page.total).toBe(4);
  expect(page.visits).toHaveLength(2);
  const today = periodRange("today", now);
  expect((await listVisits(db, { range: today, limit: 50, offset: 0 })).total).toBe(3);
  expect((await listVisits(db, { range: all, ref: "acme", limit: 50, offset: 0 })).total).toBe(1);
});

test("a long journey is cut after six steps", async () => {
  const db = await seeded();
  const [latest] = (await listVisits(db, { range: all, limit: 1, offset: 0 })).visits;
  await db.insert(pageviews).values(
    Array.from({ length: 8 }, (_, index) => ({
      id: randomUUID(),
      visitId: latest.id,
      loadId: randomUUID(),
      path: index % 2 ? "/fr/work/boble" : "/fr",
      kind: index % 2 ? ("project" as const) : ("home" as const),
      projectSlug: index % 2 ? "boble" : null,
      startedAt: new Date(Date.UTC(2026, 11, 30, 14, 1 + index)),
    })),
  );
  const { visits: rows } = await listVisits(db, { range: all, limit: 1, offset: 0 });
  expect(rows[0].steps).toHaveLength(7);
  expect(rows[0].steps[6]).toBe("…");
});

test("an archived or unregistered link keeps its visits", async () => {
  const db = await seeded();
  await archiveLink(db, "acme");
  await db.insert(visits).values(visitFixture({ ref: "inconnu", startedAt: new Date("2026-12-30T15:00:00Z") }));
  const { visits: rows } = await listVisits(db, { range: all, limit: 50, offset: 0 });
  expect(rows.find((row) => row.ref === "acme")?.refLabel).toBe("Acme");
  expect(rows.find((row) => row.ref === "inconnu")?.refLabel).toBeNull();
});

test("getVisit returns the full timeline in order", async () => {
  const db = await seeded();
  const { visits: rows } = await listVisits(db, { range: all, limit: 50, offset: 0 });
  const detail = await getVisit(db, rows[2].id);
  expect(detail?.timeline.map((item) => [item.kind, item.label])).toEqual([
    ["page", "Accueil"],
    ["event", "Section Projets"],
    ["event", "Section À propos"],
    ["event", "CV FR"],
    ["page", "Boble"],
  ]);
  expect(detail).toMatchObject({ browser: "Safari", browserLang: "fr-FR", landingPath: "/fr", durationMs: 180_000 });
});

test("getVisit returns null for an unknown or malformed id", async () => {
  const db = await seeded();
  expect(await getVisit(db, "00000000-0000-4000-8000-000000000000")).toBeNull();
  expect(await getVisit(db, "not-a-uuid")).toBeNull();
});
