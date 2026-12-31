import type { Db } from "@/db/client";
import { events, links, pageviews, visits } from "@/db/schema";
import { createTestDb, visitFixture } from "@/db/testing";

// Test helpers only: nothing in the app imports this file.

const at = (day: number, time: string) => new Date(`2026-12-${day}T${time}Z`);
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const VISITOR = { A: "a".repeat(64), B: "b".repeat(64), C: "c".repeat(64) };

// Four visits over two days, all times in UTC:
//   V0  29 Dec 09:00  visitor C  Google                  home 20 s
//   V1  30 Dec 09:10  visitor A  LinkedIn                home 60 s (two sections, CV download), then Boble 120 s
//   V2  30 Dec 11:30  visitor B  personalized link acme  home 30 s (one section, LinkedIn click)
//   V3  30 Dec 14:00  visitor A  Direct                  Boble 10 s
// plus the personalized link "acme".
export async function seed(db: Db): Promise<void> {
  const iphone = { device: "mobile", os: "iOS", browser: "Safari", browserLang: "fr-FR" } as const;
  const paris = { country: "FR", region: "IDF", city: "Paris" };
  const lome = { country: "TG", region: "M", city: "Lomé" };

  const [v0, v1, v2, v3] = await db
    .insert(visits)
    .values([
      visitFixture({
        visitorHash: VISITOR.C,
        startedAt: at(29, "09:00:00"),
        lastSeenAt: at(29, "09:00:20"),
        source: "Google",
        referrerHost: "google.com",
        ...lome,
        device: "desktop",
        os: "Windows",
        browser: "Edge",
        browserLang: "fr-FR",
      }),
      visitFixture({
        visitorHash: VISITOR.A,
        startedAt: at(30, "09:10:00"),
        lastSeenAt: at(30, "09:13:00"),
        source: "LinkedIn",
        referrerHost: "linkedin.com",
        ...paris,
        ...iphone,
      }),
      visitFixture({
        visitorHash: VISITOR.B,
        startedAt: at(30, "11:30:00"),
        lastSeenAt: at(30, "11:30:30"),
        source: "Lien personnalisé",
        ref: "acme",
        ...lome,
        device: "desktop",
        os: "macOS",
        browser: "Chrome",
        browserLang: "en-US",
      }),
      visitFixture({
        visitorHash: VISITOR.A,
        startedAt: at(30, "14:00:00"),
        lastSeenAt: at(30, "14:00:10"),
        landingPath: "/fr/work/boble",
        source: "Direct",
        ...paris,
        ...iphone,
      }),
    ])
    .returning({ id: visits.id });

  const home = { path: "/fr", kind: "home" } as const;
  const boble = { path: "/fr/work/boble", kind: "project", projectSlug: "boble" } as const;
  await db.insert(pageviews).values([
    { id: uuid(1), visitId: v0.id, loadId: uuid(100), ...home, startedAt: at(29, "09:00:00"), durationMs: 20_000 },
    { id: uuid(2), visitId: v1.id, loadId: uuid(101), ...home, startedAt: at(30, "09:10:00"), durationMs: 60_000 },
    { id: uuid(3), visitId: v1.id, loadId: uuid(101), ...boble, startedAt: at(30, "09:11:00"), durationMs: 120_000 },
    { id: uuid(4), visitId: v2.id, loadId: uuid(102), ...home, startedAt: at(30, "11:30:00"), durationMs: 30_000 },
    { id: uuid(5), visitId: v3.id, loadId: uuid(103), ...boble, startedAt: at(30, "14:00:00"), durationMs: 10_000 },
  ]);

  await db.insert(events).values([
    { visitId: v1.id, pageviewId: uuid(2), name: "section_view", props: { section: "work" }, at: at(30, "09:10:05") },
    { visitId: v1.id, pageviewId: uuid(2), name: "section_view", props: { section: "about" }, at: at(30, "09:10:20") },
    {
      visitId: v1.id,
      pageviewId: uuid(2),
      name: "cv_download",
      props: { lang: "fr", place: "about" },
      at: at(30, "09:10:40"),
    },
    { visitId: v2.id, pageviewId: uuid(4), name: "section_view", props: { section: "work" }, at: at(30, "11:30:05") },
    {
      visitId: v2.id,
      pageviewId: uuid(4),
      name: "social_click",
      props: { network: "linkedin" },
      at: at(30, "11:30:20"),
    },
  ]);

  await db.insert(links).values({ slug: "acme", label: "Acme", createdAt: at(28, "08:00:00") });
}

export async function seeded(): Promise<Db> {
  const db = await createTestDb();
  await seed(db);
  return db;
}
