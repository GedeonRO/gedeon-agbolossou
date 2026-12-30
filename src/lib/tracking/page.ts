import { getProject } from "@/content/projects";
import { hasLocale, type Locale } from "@/lib/i18n";

export type PageKind = "home" | "project" | "other";
export type PageInfo = { kind: PageKind; lang: Locale | null; projectSlug: string | null };

// What a public path shows: the home page, a known project, or anything else.
export function classifyPath(path: string): PageInfo {
  const [first, second, third, ...rest] = path.split("/").filter(Boolean);
  const lang = first && hasLocale(first) ? first : null;

  if (!lang) return { kind: "other", lang: null, projectSlug: null };
  if (second === undefined) return { kind: "home", lang, projectSlug: null };
  if (second === "work" && third && rest.length === 0 && getProject(third)) {
    return { kind: "project", lang, projectSlug: third };
  }
  return { kind: "other", lang, projectSlug: null };
}
