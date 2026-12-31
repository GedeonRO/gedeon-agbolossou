import { hasLocale, type Locale } from "@/lib/i18n";

export type PageKind = "home" | "project" | "other";
export type PageInfo = { kind: PageKind; lang: Locale | null; projectSlug: string | null };

// The address named by a path of the form /fr/work/<address>, whether or not
// a project lives there.
export function projectSlugOf(path: string): string | null {
  const [first, second, third, ...rest] = path.split("/").filter(Boolean);
  return first && hasLocale(first) && second === "work" && third && rest.length === 0 ? third : null;
}

// What a public path shows: the home page, a project that is online, or
// anything else. `isProject` says whether an address is a project online.
export function classifyPath(path: string, isProject: (slug: string) => boolean): PageInfo {
  const [first, second] = path.split("/").filter(Boolean);
  const lang = first && hasLocale(first) ? first : null;

  if (!lang) return { kind: "other", lang: null, projectSlug: null };
  if (second === undefined) return { kind: "home", lang, projectSlug: null };
  const slug = projectSlugOf(path);
  if (slug && isProject(slug)) return { kind: "project", lang, projectSlug: slug };
  return { kind: "other", lang, projectSlug: null };
}
