// Reading and writing the projects and the section texts. Everything written
// goes through the parsers first; what is read for the public site is checked
// again, so a stored value never reaches a page unverified.

import { and, asc, eq, isNotNull, isNull, max, sql } from "drizzle-orm";
import type { Project } from "@/content/projects";
import type { Db } from "@/db/client";
import { projects, siteSections } from "@/db/schema";
import { blankProject, parseProject, parseStored, sameContent, SLUG_PATTERN, toForm, type ProjectContent } from "./project";
import { isSectionKey, parseSection, type SectionKey, type SectionOverrides } from "./sections";
import { cleanText, type FieldError, type ParseResult } from "./shape";

const MAX_NAME_LENGTH = 60;

export type ProjectRow = {
  slug: string;
  position: number;
  draft: ProjectContent;
  published: ProjectContent | null;
  hidden: boolean;
  updatedAt: Date;
  publishedAt: Date | null;
};

// `changed`: the draft differs from what is published.
export type ProjectStatus = { state: "draft" | "online" | "hidden"; changed: boolean };

export function projectStatus(row: ProjectRow): ProjectStatus {
  if (row.published === null) return { state: "draft", changed: false };
  return { state: row.hidden ? "hidden" : "online", changed: !sameContent(row.draft, row.published) };
}

const columns = {
  slug: projects.slug,
  position: projects.position,
  draft: projects.draft,
  published: projects.published,
  hidden: projects.hidden,
  updatedAt: projects.updatedAt,
  publishedAt: projects.publishedAt,
};

// In the order of the site, drafts included.
export function listProjects(db: Db): Promise<ProjectRow[]> {
  return db.select(columns).from(projects).orderBy(asc(projects.position), asc(projects.slug));
}

export async function findProject(db: Db, slug: string): Promise<ProjectRow | null> {
  const [row] = await db.select(columns).from(projects).where(eq(projects.slug, slug));
  return row ?? null;
}

// Copies the projects written in the code into an empty table, all online and
// in the same order. All of them or none; returns how many were created.
export async function importProjects(db: Db, source: Project[]): Promise<number> {
  const now = new Date();
  const rows = source.map((project, position) => {
    const parsed = parseProject(toForm(project), "strict");
    if (!parsed.ok) throw new Error(`The project "${project.slug}" breaks the publishing rules`);
    return { slug: project.slug, position, draft: parsed.value, published: parsed.value, publishedAt: now };
  });

  return db.transaction(async (tx) => {
    const [existing] = await tx.select({ slug: projects.slug }).from(projects).limit(1);
    if (existing || rows.length === 0) return 0;
    await tx.insert(projects).values(rows);
    return rows.length;
  });
}

export async function createProject(
  db: Db,
  input: { name: string; slug: string },
): Promise<{ ok: true } | { ok: false; error: "name" | "slug" | "taken" }> {
  const name = cleanText(input.name);
  if (!name || [...name].length > MAX_NAME_LENGTH) return { ok: false, error: "name" };
  if (!SLUG_PATTERN.test(input.slug)) return { ok: false, error: "slug" };

  const [last] = await db.select({ position: max(projects.position) }).from(projects);
  const created = await db
    .insert(projects)
    .values({ slug: input.slug, position: (last?.position ?? -1) + 1, draft: blankProject(name) })
    .onConflictDoNothing()
    .returning({ slug: projects.slug });
  return created.length ? { ok: true } : { ok: false, error: "taken" };
}

// Stores what the form holds. It may be incomplete, not malformed. `newSlug`
// renames the project, which is only possible before its first publication.
export async function saveDraft(
  db: Db,
  slug: string,
  form: unknown,
  newSlug?: string,
): Promise<
  | { ok: true; slug: string }
  | { ok: false; errors: FieldError[] }
  | { ok: false; error: "missing" | "slug" | "taken" | "fixed" }
> {
  const row = await findProject(db, slug);
  if (!row) return { ok: false, error: "missing" };
  const parsed = parseProject(form, "draft");
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  const target = newSlug ?? slug;
  if (target !== slug) {
    if (row.published !== null) return { ok: false, error: "fixed" };
    if (!SLUG_PATTERN.test(target)) return { ok: false, error: "slug" };
    if (await findProject(db, target)) return { ok: false, error: "taken" };
  }

  await db
    .update(projects)
    .set({ slug: target, draft: parsed.value, updatedAt: sql`now()` })
    .where(eq(projects.slug, slug));
  return { ok: true, slug: target };
}

// The draft becomes the published version, if it has everything the public
// page needs. A hidden project stays hidden.
export async function publishProject(
  db: Db,
  slug: string,
  now: Date,
): Promise<{ ok: true } | { ok: false; errors: FieldError[] } | { ok: false; error: "missing" }> {
  const row = await findProject(db, slug);
  if (!row) return { ok: false, error: "missing" };
  const parsed = parseProject(toForm(row.draft), "strict");
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  await db
    .update(projects)
    .set({ draft: parsed.value, published: parsed.value, publishedAt: now, updatedAt: sql`now()` })
    .where(eq(projects.slug, slug));
  return { ok: true };
}

// The draft goes back to the published version.
export async function discardDraft(db: Db, slug: string): Promise<void> {
  await db
    .update(projects)
    .set({ draft: sql`${projects.published}`, updatedAt: sql`now()` })
    .where(and(eq(projects.slug, slug), isNotNull(projects.published)));
}

// Only a project that was published can be hidden or shown again.
export async function setHidden(db: Db, slug: string, hidden: boolean): Promise<void> {
  await db
    .update(projects)
    .set({ hidden })
    .where(and(eq(projects.slug, slug), isNotNull(projects.published)));
}

// One place up (-1) or down (1) in the order of the site.
export async function moveProject(db: Db, slug: string, delta: -1 | 1): Promise<void> {
  await db.transaction(async (tx) => {
    const order = (await tx.select({ slug: projects.slug }).from(projects).orderBy(asc(projects.position), asc(projects.slug))).map(
      (row) => row.slug,
    );
    const index = order.indexOf(slug);
    const target = index + delta;
    if (index === -1 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    // Every row is renumbered, which also repairs positions that were not unique.
    for (const [position, each] of order.entries()) {
      await tx.update(projects).set({ position }).where(eq(projects.slug, each));
    }
  });
}

// True when a row was deleted: only a project that was never published can be.
export async function deleteDraft(db: Db, slug: string): Promise<boolean> {
  const deleted = await db
    .delete(projects)
    .where(and(eq(projects.slug, slug), isNull(projects.published)))
    .returning({ slug: projects.slug });
  return deleted.length > 0;
}

// The projects the public site shows, in order. Null while the table is empty:
// nothing was imported yet and the projects written in the code apply.
export async function onlineProjects(db: Db): Promise<Project[] | null> {
  const rows = await listProjects(db);
  if (rows.length === 0) return null;

  const online: Project[] = [];
  for (const row of rows) {
    if (row.published === null || row.hidden) continue;
    const content = parseStored(row.published);
    if (content) online.push({ slug: row.slug, ...content });
    else console.error("content", "project", row.slug);
  }
  return online;
}

// The addresses of the projects online, in order; null like onlineProjects.
export async function onlineSlugs(db: Db): Promise<string[] | null> {
  const rows = await db
    .select({ slug: projects.slug, hidden: projects.hidden, live: sql<boolean>`${projects.published} is not null` })
    .from(projects)
    .orderBy(asc(projects.position), asc(projects.slug));
  if (rows.length === 0) return null;
  return rows.filter((row) => row.live && !row.hidden).map((row) => row.slug);
}

// Address -> name of every project, hidden ones and drafts included: the
// published name when there is one.
export async function projectNames(db: Db): Promise<Map<string, string>> {
  const rows = await db
    .select({
      slug: projects.slug,
      name: sql<string | null>`coalesce(${projects.published} ->> 'name', ${projects.draft} ->> 'name')`,
    })
    .from(projects);
  return new Map(rows.flatMap((row) => (row.name ? [[row.slug, row.name] as const] : [])));
}

// What was saved for each section, as stored: buildDictionary checks it.
export async function readSections(db: Db): Promise<SectionOverrides> {
  const rows = await db.select({ section: siteSections.section, content: siteSections.content }).from(siteSections);
  const overrides: SectionOverrides = {};
  for (const row of rows) {
    if (isSectionKey(row.section)) overrides[row.section] = row.content;
  }
  return overrides;
}

export async function saveSection(db: Db, key: SectionKey, input: unknown): Promise<ParseResult> {
  const parsed = parseSection(key, input);
  if (!parsed.ok) return parsed;
  await db
    .insert(siteSections)
    .values({ section: key, content: parsed.value })
    .onConflictDoUpdate({ target: siteSections.section, set: { content: parsed.value, updatedAt: sql`now()` } });
  return parsed;
}

// Back to the text written in the code.
export async function resetSection(db: Db, key: SectionKey): Promise<void> {
  await db.delete(siteSections).where(eq(siteSections.section, key));
}
