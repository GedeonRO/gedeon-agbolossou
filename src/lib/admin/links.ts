import { and, count, desc, eq, isNull, max } from "drizzle-orm";
import type { Db } from "@/db/client";
import { links, visits } from "@/db/schema";
import { REF_PATTERN } from "@/lib/tracking/protocol";

// Personalized links: an address of the site carrying ?ref=<code>, given to
// one person or one application, so their visits can be told apart.

const MAX_SLUG_LENGTH = 40;
const MAX_LABEL_LENGTH = 80;

// "Société Générale — Été 2027" -> "societe-generale-ete-2027"
export function slugify(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, "");
}

export function linkUrl(siteUrl: string, slug: string): string {
  return `${siteUrl}/?ref=${slug}`;
}

export type LinkRow = { slug: string; label: string; createdAt: Date; visits: number; lastOpenedAt: Date | null };

// Links in use, newest first, with how often each was opened.
export function listLinks(db: Db): Promise<LinkRow[]> {
  return db
    .select({
      slug: links.slug,
      label: links.label,
      createdAt: links.createdAt,
      visits: count(visits.id),
      lastOpenedAt: max(visits.startedAt),
    })
    .from(links)
    .leftJoin(visits, eq(visits.ref, links.slug))
    .where(isNull(links.archivedAt))
    .groupBy(links.slug)
    .orderBy(desc(links.createdAt), links.slug);
}

export async function createLink(
  db: Db,
  input: { label: string; slug: string },
): Promise<{ ok: true } | { ok: false; error: "label" | "slug" | "taken" }> {
  const label = input.label.trim();
  if (label.length < 1 || label.length > MAX_LABEL_LENGTH) return { ok: false, error: "label" };
  if (!REF_PATTERN.test(input.slug)) return { ok: false, error: "slug" };

  // A code is never reused, even archived: its past visits must keep their meaning.
  const created = await db
    .insert(links)
    .values({ slug: input.slug, label })
    .onConflictDoNothing()
    .returning({ slug: links.slug });
  return created.length > 0 ? { ok: true } : { ok: false, error: "taken" };
}

// Hides the link from the list. Its visits stay, and still show its label.
export async function archiveLink(db: Db, slug: string): Promise<void> {
  await db
    .update(links)
    .set({ archivedAt: new Date() })
    .where(and(eq(links.slug, slug), isNull(links.archivedAt)));
}
