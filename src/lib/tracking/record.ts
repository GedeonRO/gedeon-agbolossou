import { and, asc, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { events, type NewVisit, pageviews, visits } from "@/db/schema";
import { projects as codeProjects } from "@/content/projects";
import { onlineSlugs } from "@/lib/content/store";
import { classifyPath, projectSlugOf } from "./page";
import type { TrackMessage } from "./protocol";
import { classifySource, DIRECT_SOURCE } from "./source";
import type { Device } from "./user-agent";
import { decideVisit } from "./visit";

// The journal route is public, so anyone can post to it. These caps bound what
// one visitor, or one bad day, can write.
export const CAPS = { pageviewsPerVisitor: 300, eventsPerVisitor: 1500, visitsPerDay: 5000 } as const;

export type RecordInput = {
  now: Date;
  visitorHash: string;
  message: TrackMessage;
  siteHost: string;
  geo: { country: string | null; region: string | null; city: string | null };
  agent: { device: Device; os: string | null; browser: string | null };
  browserLang: string | null;
};

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Provenance = Pick<NewVisit, "source" | "referrerHost" | "utmSource" | "utmMedium" | "utmCampaign" | "ref">;

const visitRef = { id: visits.id, ref: visits.ref, lastSeenAt: visits.lastSeenAt };

async function isOverCaps(tx: Tx, visitorHash: string): Promise<boolean> {
  const ofVisitor = eq(visits.visitorHash, visitorHash);
  const [pages] = await tx
    .select({ total: count() })
    .from(pageviews)
    .innerJoin(visits, eq(pageviews.visitId, visits.id))
    .where(ofVisitor);
  const [clicks] = await tx
    .select({ total: count() })
    .from(events)
    .innerJoin(visits, eq(events.visitId, visits.id))
    .where(ofVisitor);
  return pages.total >= CAPS.pageviewsPerVisitor || clicks.total >= CAPS.eventsPerVisitor;
}

// Where a new visit comes from: copied from the visit it continues, read from
// the arrival, or unknown when the first message of the page load was lost.
async function provenanceOf(tx: Tx, inheritFrom: string | null, input: RecordInput): Promise<Provenance> {
  if (inheritFrom) {
    const [previous] = await tx
      .select({
        source: visits.source,
        referrerHost: visits.referrerHost,
        utmSource: visits.utmSource,
        utmMedium: visits.utmMedium,
        utmCampaign: visits.utmCampaign,
        ref: visits.ref,
      })
      .from(visits)
      .where(eq(visits.id, inheritFrom));
    if (previous) return previous;
  }

  const { arrival } = input.message;
  if (!arrival) {
    return { source: DIRECT_SOURCE, referrerHost: null, utmSource: null, utmMedium: null, utmCampaign: null, ref: null };
  }
  const { source, referrerHost } = classifySource({
    ref: arrival.ref,
    utmSource: arrival.utm.source,
    referrer: arrival.referrer,
    siteHost: input.siteHost,
  });
  return {
    source,
    referrerHost,
    utmSource: arrival.utm.source,
    utmMedium: arrival.utm.medium,
    utmCampaign: arrival.utm.campaign,
    ref: arrival.ref,
  };
}

// Finds the visit a new page view belongs to, creating it when needed. Null
// when the daily cap on new visits is reached.
async function visitForNewPage(tx: Tx, input: RecordInput): Promise<string | null> {
  const { now, visitorHash, message } = input;
  const ofVisitor = eq(visits.visitorHash, visitorHash);

  const [loadVisit] = await tx
    .select(visitRef)
    .from(pageviews)
    .innerJoin(visits, eq(pageviews.visitId, visits.id))
    .where(and(eq(pageviews.loadId, message.load), ofVisitor))
    .orderBy(desc(pageviews.startedAt))
    .limit(1);
  const [latest] = await tx.select(visitRef).from(visits).where(ofVisitor).orderBy(desc(visits.lastSeenAt)).limit(1);

  const decision = decideVisit({
    now,
    isArrival: message.arrival !== null,
    arrivalRef: message.arrival?.ref ?? null,
    latest: latest ?? null,
    loadVisit: loadVisit ?? null,
  });
  if (decision.kind === "reuse") return decision.visitId;

  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [today] = await tx.select({ total: count() }).from(visits).where(gte(visits.startedAt, dayStart));
  if (today.total >= CAPS.visitsPerDay) return null;

  const [created] = await tx
    .insert(visits)
    .values({
      visitorHash,
      startedAt: now,
      lastSeenAt: now,
      landingPath: message.page.path,
      lang: classifyPath(message.page.path, () => false).lang,
      ...(await provenanceOf(tx, decision.inheritFrom, input)),
      ...input.geo,
      ...input.agent,
      browserLang: input.browserLang,
    })
    .returning({ id: visits.id });
  return created.id;
}

// The first message of a page load says where the visitor comes from. When a
// later message of the same page was written before it, the visit was created
// without that knowledge: fill it in now. Only for the page that opened the
// visit, and only while nothing is known, so a provenance is never rewritten.
async function adoptLateArrival(tx: Tx, visitId: string, input: RecordInput): Promise<void> {
  const [opening] = await tx
    .select({ id: pageviews.id })
    .from(pageviews)
    .where(eq(pageviews.visitId, visitId))
    .orderBy(asc(pageviews.startedAt), asc(pageviews.id))
    .limit(1);
  if (opening?.id !== input.message.page.id) return;

  await tx
    .update(visits)
    .set(await provenanceOf(tx, null, input))
    .where(
      and(
        eq(visits.id, visitId),
        eq(visits.source, DIRECT_SOURCE),
        isNull(visits.ref),
        isNull(visits.referrerHost),
        isNull(visits.utmSource),
        isNull(visits.utmMedium),
        isNull(visits.utmCampaign),
      ),
    );
}

// Writes one message from the browser: its page view, its events, and the
// visit they belong to.
// The addresses of the projects online: the database's once projects were
// imported, the code's before. Read inside a savepoint, so that a database
// that cannot answer (the table missing, say) does not undo the visit being
// recorded around it.
async function onlineProjectSlugs(tx: Tx): Promise<string[]> {
  const fromCode = () => codeProjects.map((project) => project.slug);
  try {
    return (await tx.transaction((inner) => onlineSlugs(inner))) ?? fromCode();
  } catch {
    return fromCode();
  }
}

export async function recordMessage(db: Db, input: RecordInput): Promise<void> {
  const { now, visitorHash, message } = input;

  await db.transaction(async (tx) => {
    // One message at a time per visitor, so two arriving together cannot both
    // decide to create the visit.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${visitorHash}, 0))`);
    if (await isOverCaps(tx, visitorHash)) return;

    const [known] = await tx
      .select({ visitId: pageviews.visitId, startedAt: pageviews.startedAt, owner: visits.visitorHash })
      .from(pageviews)
      .innerJoin(visits, eq(pageviews.visitId, visits.id))
      .where(eq(pageviews.id, message.page.id));

    let visitId: string;
    let pageStartedAt: Date;

    if (known) {
      // Page view ids come from the browser: never let one visitor write into another's.
      if (known.owner !== visitorHash) return;
      visitId = known.visitId;
      pageStartedAt = known.startedAt;
      await tx
        .update(pageviews)
        .set({ durationMs: sql`greatest(${pageviews.durationMs}, ${message.durationMs})` })
        .where(eq(pageviews.id, message.page.id));
      if (message.arrival) await adoptLateArrival(tx, visitId, input);
    } else {
      const found = await visitForNewPage(tx, input);
      if (!found) return;
      visitId = found;
      pageStartedAt = now;
      const online = projectSlugOf(message.page.path) ? await onlineProjectSlugs(tx) : [];
      const { kind, projectSlug } = classifyPath(message.page.path, (slug) => online.includes(slug));
      await tx.insert(pageviews).values({
        id: message.page.id,
        visitId,
        loadId: message.load,
        path: message.page.path,
        kind,
        projectSlug,
        startedAt: now,
        durationMs: message.durationMs,
      });
    }

    await tx.update(visits).set({ lastSeenAt: now }).where(eq(visits.id, visitId));

    if (message.events.length > 0) {
      await tx.insert(events).values(
        message.events.map((event) => ({
          visitId,
          pageviewId: message.page.id,
          name: event.name,
          props: event.props,
          at: new Date(Math.min(now.getTime(), pageStartedAt.getTime() + event.offsetMs)),
        })),
      );
    }
  });
}
