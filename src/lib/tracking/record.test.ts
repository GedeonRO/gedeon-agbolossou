import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { projects as siteProjects } from "@/content/projects";
import { createProject, importProjects, publishProject, saveDraft, setHidden } from "@/lib/content/store";
import { toForm } from "@/lib/content/project";
import type { Db } from "@/db/client";
import { events, pageviews, visits } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import type { Arrival, TrackMessage } from "./protocol";
import { CAPS, recordMessage, type RecordInput } from "./record";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 30, 12, 0) + minutes * 60_000);

const NO_UTM = { source: null, medium: null, campaign: null };
const LINKEDIN: Arrival = { referrer: "https://www.linkedin.com/feed/", ref: null, utm: NO_UTM };
const arrive = (ref: string | null): Arrival => ({ referrer: null, ref, utm: NO_UTM });

type Overrides = Partial<Omit<RecordInput, "message">> & { message?: Partial<TrackMessage> };

// A LinkedIn visitor from Paris opening the French home page, unless told otherwise.
function send(db: Db, { message, ...rest }: Overrides = {}) {
  return recordMessage(db, {
    now: at(0),
    visitorHash: HASH_A,
    siteHost: "gedeon.example",
    geo: { country: "FR", region: "IDF", city: "Paris" },
    agent: { device: "mobile", os: "iOS", browser: "Safari" },
    browserLang: "fr-FR",
    ...rest,
    message: {
      load: id(1),
      page: { id: id(10), path: "/fr" },
      arrival: LINKEDIN,
      durationMs: 0,
      events: [],
      ...message,
    },
  });
}

test("the first message creates a visit and a page view", async () => {
  const db = await createTestDb();
  await send(db);
  const [visit] = await db.select().from(visits);
  expect(visit).toMatchObject({
    visitorHash: HASH_A,
    landingPath: "/fr",
    lang: "fr",
    source: "LinkedIn",
    referrerHost: "linkedin.com",
    ref: null,
    country: "FR",
    city: "Paris",
    device: "mobile",
    browserLang: "fr-FR",
  });
  expect(visit.startedAt).toEqual(at(0));
  expect(await db.select().from(pageviews)).toMatchObject([
    { id: id(10), visitId: visit.id, loadId: id(1), kind: "home" },
  ]);
});

test("the same message delivered twice changes nothing", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db);
  expect(await db.select().from(visits)).toHaveLength(1);
  expect(await db.select().from(pageviews)).toHaveLength(1);
});

test("the duration only grows", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(1), message: { durationMs: 40_000, arrival: null } });
  await send(db, { now: at(2), message: { durationMs: 9_000, arrival: null } });
  expect((await db.select().from(pageviews))[0].durationMs).toBe(40_000);
  expect((await db.select().from(visits))[0].lastSeenAt).toEqual(at(2));
});

test("an in-site navigation adds a page view to the visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(3), message: { page: { id: id(11), path: "/fr/work/boble" }, arrival: null } });
  expect(await db.select().from(visits)).toHaveLength(1);
  expect((await db.select().from(pageviews)).find((page) => page.id === id(11))).toMatchObject({
    kind: "project",
    projectSlug: "boble",
  });
});

test("a reload or a new tab without a code joins the visit", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: arrive("acme") } });
  await send(db, { now: at(5), message: { load: id(2), page: { id: id(12), path: "/fr" }, arrival: arrive(null) } });
  expect(await db.select().from(visits)).toMatchObject([{ ref: "acme", source: "Lien personnalisé" }]);
});

test("opening a personalized link starts a new visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(5), message: { load: id(2), page: { id: id(12), path: "/fr" }, arrival: arrive("acme") } });
  const all = await db.select().from(visits).orderBy(visits.startedAt);
  expect(all.map((visit) => [visit.source, visit.ref])).toEqual([
    ["LinkedIn", null],
    ["Lien personnalisé", "acme"],
  ]);
});

test("a page opened after 31 idle minutes starts a visit that inherits the provenance", async () => {
  const db = await createTestDb();
  await send(db, {
    message: { arrival: { ...LINKEDIN, ref: "acme", utm: { source: "cv", medium: null, campaign: null } } },
  });
  await send(db, { now: at(31), message: { page: { id: id(11), path: "/fr/work/kory" }, arrival: null } });
  const all = await db.select().from(visits).orderBy(visits.startedAt);
  expect(all).toHaveLength(2);
  expect(all[1]).toMatchObject({
    ref: "acme",
    source: "Lien personnalisé",
    referrerHost: "linkedin.com",
    utmSource: "cv",
    landingPath: "/fr/work/kory",
  });
});

test("a late message for a known page stays with its visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(45), message: { durationMs: 5_000, arrival: null } });
  expect(await db.select().from(visits)).toHaveLength(1);
});

// The browser's first message says where the visitor comes from. Two messages
// sent close together (a cold start is enough) can be written in either order.
test("an arrival written after a later message of its page still gives the visit its provenance", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: null, durationMs: 2_000 } });
  await send(db, { message: { arrival: { referrer: null, ref: "acme", utm: { ...NO_UTM, source: "cv" } } } });

  const all = await db.select().from(visits);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ ref: "acme", source: "Lien personnalisé", utmSource: "cv" });
  const pages = await db.select().from(pageviews);
  expect(pages).toHaveLength(1);
  expect(pages[0].durationMs).toBe(2_000);
});

test("a late arrival never rewrites a provenance that is already known", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { message: { arrival: arrive("acme") } });
  expect(await db.select().from(visits)).toMatchObject([{ source: "LinkedIn", ref: null }]);
});

test("a late arrival only speaks for the page that opened the visit", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: arrive(null) } });
  await send(db, { now: at(1), message: { page: { id: id(11), path: "/fr/work/boble" }, arrival: null } });
  await send(db, { now: at(1), message: { page: { id: id(11), path: "/fr/work/boble" }, arrival: arrive("acme") } });
  expect(await db.select().from(visits)).toMatchObject([{ source: "Direct", ref: null }]);
});

test("a lost first message still records, as Direct", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: null, page: { id: id(10), path: "/en/work/boble" } } });
  expect(await db.select().from(visits)).toMatchObject([
    { source: "Direct", landingPath: "/en/work/boble", lang: "en" },
  ]);
});

test("events are stored against their page view", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, {
    now: new Date(at(0).getTime() + 8_000),
    message: {
      arrival: null,
      durationMs: 8_000,
      events: [
        { name: "section_view", props: { section: "work" }, offsetMs: 2_000 },
        { name: "cv_download", props: { lang: "fr", place: "about" }, offsetMs: 7_000 },
      ],
    },
  });
  const stored = await db.select().from(events).orderBy(events.at);
  expect(stored.map((event) => [event.name, event.props, event.pageviewId])).toEqual([
    ["section_view", { section: "work" }, id(10)],
    ["cv_download", { lang: "fr", place: "about" }, id(10)],
  ]);
  expect(stored[1].at).toEqual(new Date(at(0).getTime() + 7_000));
});

test("another visitor cannot write into someone's page view or visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, {
    visitorHash: HASH_B,
    now: at(1),
    message: { arrival: null, durationMs: 99_000, events: [{ name: "email_copy", props: {}, offsetMs: 0 }] },
  });
  expect((await db.select().from(pageviews))[0].durationMs).toBe(0);
  expect(await db.select().from(events)).toHaveLength(0);
  expect(await db.select().from(visits)).toHaveLength(1);
});

test("a visitor over the page view cap is ignored", async () => {
  const db = await createTestDb();
  await send(db);
  const [visit] = await db.select().from(visits);
  await db.insert(pageviews).values(
    Array.from({ length: CAPS.pageviewsPerVisitor }, () => ({
      id: randomUUID(),
      visitId: visit.id,
      loadId: id(1),
      path: "/fr",
      kind: "home" as const,
      startedAt: at(0),
    })),
  );
  await send(db, { now: at(1), message: { page: { id: id(99), path: "/fr" }, arrival: null } });
  expect((await db.select().from(pageviews)).some((page) => page.id === id(99))).toBe(false);
});

const pageKind = async (db: Db) => {
  const [page] = await db.select({ kind: pageviews.kind, projectSlug: pageviews.projectSlug }).from(pageviews);
  return page;
};

test("a visit to a project created in the admin is recorded as a project page", async () => {
  const db = await createTestDb();
  await importProjects(db, siteProjects);
  await createProject(db, { name: "Nouveau", slug: "nouveau" });
  await saveDraft(db, "nouveau", toForm(siteProjects[0]));
  await publishProject(db, "nouveau", at(0));

  await send(db, { message: { page: { id: id(10), path: "/fr/work/nouveau" } } });

  expect(await pageKind(db)).toEqual({ kind: "project", projectSlug: "nouveau" });
});

test("a hidden project's address is not a project page", async () => {
  const db = await createTestDb();
  await importProjects(db, siteProjects);
  await setHidden(db, "kory", true);

  await send(db, { message: { page: { id: id(10), path: "/fr/work/kory" } } });

  expect(await pageKind(db)).toEqual({ kind: "other", projectSlug: null });
});

test("before the import the code's projects count", async () => {
  const db = await createTestDb();
  await send(db, { message: { page: { id: id(10), path: "/en/work/kory" } } });
  expect(await pageKind(db)).toEqual({ kind: "project", projectSlug: "kory" });
});

test("a visit is still recorded when the projects table cannot be read", async () => {
  const db = await createTestDb();
  await db.execute(sql`drop table projects`);

  await send(db, { message: { page: { id: id(10), path: "/fr/work/boble" } } });

  expect(await pageKind(db)).toEqual({ kind: "project", projectSlug: "boble" });
  expect(await db.select().from(visits)).toHaveLength(1);
});
