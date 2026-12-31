import { and, asc, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { events, links, pageviews, visits } from "@/db/schema";
import { EVENT_NAMES } from "@/lib/tracking/protocol";
import type { Device } from "@/lib/tracking/user-agent";
import { projectNames } from "@/lib/content/store";
import { eventLabel, pageLabel, type ProjectNames } from "./labels";
import type { PeriodRange } from "./period";

export type VisitSummary = {
  id: string;
  startedAt: Date;
  country: string | null;
  city: string | null;
  device: Device;
  os: string | null;
  source: string;
  // Code of the personalized link, and its label when the link is registered.
  ref: string | null;
  refLabel: string | null;
  durationMs: number;
  // The journey in a few words: pages and clicks in order.
  steps: string[];
};

export type TimelineItem =
  | { kind: "page"; at: Date; label: string; path: string; durationMs: number }
  | { kind: "event"; at: Date; label: string };

export type VisitDetail = VisitSummary & {
  lastSeenAt: Date;
  landingPath: string;
  lang: string | null;
  region: string | null;
  browser: string | null;
  browserLang: string | null;
  referrerHost: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  timeline: TimelineItem[];
};

const MAX_STEPS = 6;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Journey = { durationMs: number; timeline: TimelineItem[]; steps: string[] };

// The names of the projects for the labels. The visits are still shown when
// the projects cannot be read: their addresses stand in for the names.
export function knownProjectNames(db: Db): Promise<ProjectNames> {
  return projectNames(db).catch(() => new Map<string, string>());
}

// Everything that happened in the given visits, in order.
async function loadJourneys(db: Db, visitIds: string[]): Promise<Map<string, Journey>> {
  const journeys = new Map<string, Journey>(
    visitIds.map((id) => [id, { durationMs: 0, timeline: [], steps: [] }]),
  );
  if (visitIds.length === 0) return journeys;

  const [pages, clicks, names] = await Promise.all([
    db.select().from(pageviews).where(inArray(pageviews.visitId, visitIds)).orderBy(asc(pageviews.startedAt)),
    db.select().from(events).where(inArray(events.visitId, visitIds)).orderBy(asc(events.at)),
    knownProjectNames(db),
  ]);

  // Section views are kept apart from the journey's steps: they are scrolling, not decisions.
  const stepItems = new Map<string, TimelineItem[]>(visitIds.map((id) => [id, []]));

  for (const page of pages) {
    const journey = journeys.get(page.visitId);
    if (!journey) continue;
    const item: TimelineItem = {
      kind: "page",
      at: page.startedAt,
      label: pageLabel(page.kind, page.projectSlug, names),
      path: page.path,
      durationMs: page.durationMs,
    };
    journey.durationMs += page.durationMs;
    journey.timeline.push(item);
    stepItems.get(page.visitId)?.push(item);
  }

  for (const click of clicks) {
    const journey = journeys.get(click.visitId);
    const name = EVENT_NAMES.find((known) => known === click.name);
    if (!journey || !name) continue;
    const item: TimelineItem = { kind: "event", at: click.at, label: eventLabel(name, click.props, names) };
    journey.timeline.push(item);
    if (name !== "section_view") stepItems.get(click.visitId)?.push(item);
  }

  // Pages were added before events: a stable sort keeps a page ahead of what happened on it at the same instant.
  const byTime = (a: TimelineItem, b: TimelineItem) => a.at.getTime() - b.at.getTime();
  for (const [id, journey] of journeys) {
    journey.timeline.sort(byTime);
    const labels = (stepItems.get(id) ?? []).sort(byTime).map((item) => item.label);
    const distinct = labels.filter((label, index) => label !== labels[index - 1]);
    journey.steps = distinct.length > MAX_STEPS ? [...distinct.slice(0, MAX_STEPS), "…"] : distinct;
  }
  return journeys;
}

const summaryColumns = {
  id: visits.id,
  startedAt: visits.startedAt,
  country: visits.country,
  city: visits.city,
  device: visits.device,
  os: visits.os,
  source: visits.source,
  ref: visits.ref,
  // Archived links keep their label; an unregistered code has none.
  refLabel: links.label,
};

// Visits that started in the period, newest first.
export async function listVisits(
  db: Db,
  options: { range: PeriodRange; ref?: string; limit: number; offset: number },
): Promise<{ visits: VisitSummary[]; total: number }> {
  const { range, ref, limit, offset } = options;
  const where = and(
    range.from ? gte(visits.startedAt, range.from) : undefined,
    lte(visits.startedAt, range.to),
    ref ? eq(visits.ref, ref) : undefined,
  );

  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(visits).where(where),
    db
      .select(summaryColumns)
      .from(visits)
      .leftJoin(links, eq(links.slug, visits.ref))
      .where(where)
      .orderBy(desc(visits.startedAt), visits.id)
      .limit(limit)
      .offset(offset),
  ]);

  const journeys = await loadJourneys(
    db,
    rows.map((row) => row.id),
  );
  return {
    total,
    visits: rows.map((row) => {
      const journey = journeys.get(row.id);
      return { ...row, durationMs: journey?.durationMs ?? 0, steps: journey?.steps ?? [] };
    }),
  };
}

export async function getVisit(db: Db, id: string): Promise<VisitDetail | null> {
  // The id comes from the address bar: anything that is not a UUID would make the database raise an error.
  if (!UUID.test(id)) return null;

  const [row] = await db
    .select({
      ...summaryColumns,
      lastSeenAt: visits.lastSeenAt,
      landingPath: visits.landingPath,
      lang: visits.lang,
      region: visits.region,
      browser: visits.browser,
      browserLang: visits.browserLang,
      referrerHost: visits.referrerHost,
      utmSource: visits.utmSource,
      utmMedium: visits.utmMedium,
      utmCampaign: visits.utmCampaign,
    })
    .from(visits)
    .leftJoin(links, eq(links.slug, visits.ref))
    .where(eq(visits.id, id));
  if (!row) return null;

  const journey = (await loadJourneys(db, [id])).get(id);
  return {
    ...row,
    durationMs: journey?.durationMs ?? 0,
    steps: journey?.steps ?? [],
    timeline: journey?.timeline ?? [],
  };
}
