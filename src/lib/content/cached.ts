import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Dictionary } from "@/content/dictionary";
import type { Project } from "@/content/projects";
import { getDb } from "@/db/client";
import type { Locale } from "@/lib/i18n";
import { resolveContent, type SiteContent } from "./load";

// One tag for everything the admin can change: saving in the admin expires it.
export const CONTENT_TAG = "site-content";

// What every public page reads. The database is queried when this entry is
// filled: at build time, after a change in the admin, and when a page is
// renewed (a server that keeps its memory fills it at most every thirty days;
// on serverless hosting each renewal of a page may fill it again, about once a
// day per page). A visit to a page already made never waits for the database.
export async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheTag(CONTENT_TAG);
  const { content, fresh } = await resolveContent(getDb());
  // When the database did not answer, the code's content is kept for about a
  // minute, then the next visit tries again in the background.
  if (fresh) cacheLife("max");
  else cacheLife("minutes");
  return content;
}

export async function getProjects(): Promise<Project[]> {
  return (await getSiteContent()).projects;
}

export async function getProject(slug: string): Promise<Project | undefined> {
  return (await getProjects()).find((project) => project.slug === slug);
}

export async function getDictionary(lang: Locale): Promise<Dictionary> {
  return (await getSiteContent()).dictionary[lang];
}
