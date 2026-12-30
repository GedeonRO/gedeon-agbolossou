import { and, count, countDistinct, eq, gte, isNotNull, lte, ne, type SQL, sql, sum } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { events, pageviews, visits } from "@/db/schema";
import { EVENT_NAMES, type EventName, SECTIONS } from "@/lib/tracking/protocol";
import type { PeriodRange } from "./period";

export type Count = { label: string; count: number };

export type Overview = {
  totals: { visitors: number; visits: number; pageviews: number; avgDurationMs: number; cvDownloads: number };
  // Visits per hour or per day, empty slots included.
  series: { start: Date; visits: number }[];
  sources: Count[];
  // Visits that opened each project.
  projects: { slug: string; visits: number }[];
  // Share of home page views that reached each section, from 0 to 1.
  sections: { section: (typeof SECTIONS)[number]; rate: number }[];
  clicks: { name: EventName; detail: string | null; count: number }[];
  countries: { country: string | null; count: number; cities: Count[] }[];
  devices: { types: Count[]; os: Count[]; browsers: Count[]; languages: Count[] };
};

const UNKNOWN = "Inconnu";
const LIMITS = { sources: 8, countries: 8, cities: 3, devices: 5, clicks: 24 } as const;

// The one detail worth showing beside each kind of click.
export function detailKey(name: EventName): "lang" | "network" | "to" | "slug" | null {
  switch (name) {
    case "cv_download":
      return "lang";
    case "social_click":
      return "network";
    case "lang_switch":
      return "to";
    case "project_open":
    case "project_link":
      return "slug";
    default:
      return null;
  }
}

// Most frequent first. Ties go in alphabetical order, sorted here so the
// result does not depend on the database's collation.
function ranked<T>(rows: T[], amount: (row: T) => number, label: (row: T) => string, limit?: number): T[] {
  return [...rows].sort((a, b) => amount(b) - amount(a) || label(a).localeCompare(label(b), "fr")).slice(0, limit);
}

const rankedCounts = (rows: { label: string | null; count: number }[], limit?: number): Count[] =>
  ranked(
    rows.map((row) => ({ label: row.label ?? UNKNOWN, count: row.count })),
    (row) => row.count,
    (row) => row.label,
    limit,
  );

export async function getOverview(db: Db, range: PeriodRange): Promise<Overview> {
  // A visit belongs to the period it started in.
  const inPeriod = and(range.from ? gte(visits.startedAt, range.from) : undefined, lte(visits.startedAt, range.to));

  const bucketSeconds = range.bucket === "hour" ? 3600 : 86_400;
  // Slot number since 1970, counted in UTC whatever the database's time zone.
  const bucket = sql<number>`floor(extract(epoch from ${visits.startedAt}) / ${sql.raw(String(bucketSeconds))})`.mapWith(
    Number,
  );
  const language = sql<string | null>`lower(split_part(${visits.browserLang}, '-', 1))`;
  const section = sql<string | null>`${events.props}->>'section'`;
  const detail = sql<string | null>`case ${events.name} ${sql.join(
    EVENT_NAMES.flatMap((name) => {
      const key = detailKey(name);
      return key ? [sql`when ${sql.raw(`'${name}'`)} then ${events.props}->>${sql.raw(`'${key}'`)}`] : [];
    }),
    sql` `,
  )} end`;

  const text = (column: AnyPgColumn) => sql<string | null>`${column}`;
  const countVisitsBy = (label: SQL<string | null>) =>
    db.select({ label, count: count() }).from(visits).where(inPeriod).groupBy(label);

  const [
    [visitTotals],
    [pageTotals],
    [cvTotals],
    buckets,
    sources,
    projectRows,
    sectionRows,
    clickRows,
    placeRows,
    types,
    os,
    browsers,
    languages,
  ] = await Promise.all([
    db.select({ visits: count(), visitors: countDistinct(visits.visitorHash) }).from(visits).where(inPeriod),
    db
      .select({
        pageviews: count(),
        home: sql<number>`count(*) filter (where ${pageviews.kind} = 'home')`.mapWith(Number),
        durationMs: sum(pageviews.durationMs).mapWith(Number),
      })
      .from(pageviews)
      .innerJoin(visits, eq(pageviews.visitId, visits.id))
      .where(inPeriod),
    db
      .select({ count: count() })
      .from(events)
      .innerJoin(visits, eq(events.visitId, visits.id))
      .where(and(inPeriod, eq(events.name, "cv_download"))),
    db.select({ bucket, visits: count() }).from(visits).where(inPeriod).groupBy(bucket),
    countVisitsBy(text(visits.source)),
    db
      .select({ slug: pageviews.projectSlug, visits: countDistinct(pageviews.visitId) })
      .from(pageviews)
      .innerJoin(visits, eq(pageviews.visitId, visits.id))
      .where(and(inPeriod, isNotNull(pageviews.projectSlug)))
      .groupBy(pageviews.projectSlug),
    db
      .select({ section, pages: countDistinct(events.pageviewId) })
      .from(events)
      .innerJoin(pageviews, eq(events.pageviewId, pageviews.id))
      .innerJoin(visits, eq(events.visitId, visits.id))
      .where(and(inPeriod, eq(events.name, "section_view"), eq(pageviews.kind, "home")))
      .groupBy(section),
    db
      .select({ name: events.name, detail, count: count() })
      .from(events)
      .innerJoin(visits, eq(events.visitId, visits.id))
      .where(and(inPeriod, ne(events.name, "section_view")))
      .groupBy(events.name, detail),
    db
      .select({ country: visits.country, city: visits.city, count: count() })
      .from(visits)
      .where(inPeriod)
      .groupBy(visits.country, visits.city),
    countVisitsBy(text(visits.device)),
    countVisitsBy(text(visits.os)),
    countVisitsBy(text(visits.browser)),
    countVisitsBy(language),
  ]);

  // Every slot from the first to the one holding `to`. "All time" starts at the first visit.
  const perBucket = new Map(buckets.map((row) => [row.bucket, row.visits]));
  const lastBucket = Math.floor(range.to.getTime() / 1000 / bucketSeconds);
  const firstBucket = range.from
    ? Math.floor(range.from.getTime() / 1000 / bucketSeconds)
    : Math.min(lastBucket + 1, ...perBucket.keys());
  const series = [];
  for (let slot = firstBucket; slot <= lastBucket; slot++) {
    series.push({ start: new Date(slot * bucketSeconds * 1000), visits: perBucket.get(slot) ?? 0 });
  }

  const byCountry = new Map<string | null, { count: number; cities: Count[] }>();
  for (const row of placeRows) {
    const entry = byCountry.get(row.country) ?? { count: 0, cities: [] };
    entry.count += row.count;
    if (row.city) entry.cities.push({ label: row.city, count: row.count });
    byCountry.set(row.country, entry);
  }

  const sectionPages = new Map(sectionRows.map((row) => [row.section, row.pages]));

  return {
    totals: {
      visitors: visitTotals.visitors,
      visits: visitTotals.visits,
      pageviews: pageTotals.pageviews,
      // Average, per visit, of the time spent on all its pages.
      avgDurationMs: visitTotals.visits ? Math.round((pageTotals.durationMs ?? 0) / visitTotals.visits) : 0,
      cvDownloads: cvTotals.count,
    },
    series,
    sources: rankedCounts(sources, LIMITS.sources),
    projects: ranked(
      projectRows.flatMap((row) => (row.slug ? [{ slug: row.slug, visits: row.visits }] : [])),
      (row) => row.visits,
      (row) => row.slug,
    ),
    sections: SECTIONS.map((name) => ({
      section: name,
      rate: pageTotals.home ? (sectionPages.get(name) ?? 0) / pageTotals.home : 0,
    })),
    clicks: ranked(
      clickRows.flatMap((row) => {
        const name = EVENT_NAMES.find((known) => known === row.name);
        return name ? [{ name, detail: row.detail, count: row.count }] : [];
      }),
      (row) => row.count,
      (row) => `${row.name} ${row.detail ?? ""}`,
      LIMITS.clicks,
    ),
    countries: ranked(
      [...byCountry].map(([country, entry]) => ({
        country,
        count: entry.count,
        cities: rankedCounts(entry.cities, LIMITS.cities),
      })),
      (row) => row.count,
      (row) => row.country ?? "",
      LIMITS.countries,
    ),
    devices: {
      types: rankedCounts(types),
      os: rankedCounts(os, LIMITS.devices),
      browsers: rankedCounts(browsers, LIMITS.devices),
      languages: rankedCounts(languages, LIMITS.devices),
    },
  };
}
