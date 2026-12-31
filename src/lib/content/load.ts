// The content of the public site: the projects online and the texts of both
// languages. The database is the reference once it holds something; what is
// written in the code is the starting content and the fallback.

import { dictionary, type Dictionary } from "@/content/dictionary";
import { projects as codeProjects, type Project } from "@/content/projects";
import type { Db } from "@/db/client";
import type { Locale } from "@/lib/i18n";
import { buildDictionary, type SectionKey, type SectionOverrides } from "./sections";
import { onlineProjects, readSections } from "./store";

export type SiteContent = { projects: Project[]; dictionary: Record<Locale, Dictionary> };

function assemble(projects: Project[], overrides: SectionOverrides, onInvalid?: (key: SectionKey) => void): SiteContent {
  const slugs = projects.map((project) => project.slug);
  return {
    projects,
    dictionary: {
      fr: buildDictionary("fr", overrides, slugs, onInvalid),
      // Reported once, for the first language.
      en: buildDictionary("en", overrides, slugs),
    },
  };
}

// The site as it is written in the code.
export function codeContent(): SiteContent {
  return { projects: codeProjects, dictionary };
}

export async function loadContent(db: Db): Promise<SiteContent> {
  const [online, overrides] = await Promise.all([onlineProjects(db), readSections(db)]);
  // An empty table means nothing was imported yet: the code's projects apply.
  return assemble(online ?? codeProjects, overrides, (key) => console.error("content", "section", key));
}

// What went wrong, for the log: the error's code (the database's own, such as
// 42P01 for a missing table, is on the cause) or its name. Never the message:
// it can carry the database address.
function failureCode(error: unknown): string {
  for (const each of [error, error instanceof Error ? error.cause : null]) {
    const code = each instanceof Error ? (each as Error & { code?: unknown }).code : null;
    if (typeof code === "string" && /^[\w-]{1,40}$/.test(code)) return code;
  }
  return error instanceof Error ? error.name : "unknown";
}

// Never throws. `fresh` is false when the database did not answer and the
// code's content stands in: the caller keeps that result for a short time only.
export async function resolveContent(db: Db | null): Promise<{ content: SiteContent; fresh: boolean }> {
  if (!db) return { content: codeContent(), fresh: true };
  try {
    return { content: await loadContent(db), fresh: true };
  } catch (error) {
    console.error("content", failureCode(error));
    return { content: codeContent(), fresh: false };
  }
}
