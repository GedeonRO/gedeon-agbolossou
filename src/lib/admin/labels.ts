// French labels and formats for what the admin shows.

import { getProject } from "@/content/projects";
import type { PageKind } from "@/lib/tracking/page";
import type { EventName } from "@/lib/tracking/protocol";
import type { Device } from "@/lib/tracking/user-agent";

// Maps, not plain objects: the keys looked up come from the browser, and a
// plain object would answer "constructor" or "toString" with a function.
const SECTION_LABELS = new Map([
  ["work", "Projets"],
  ["about", "À propos"],
  ["expertise", "Expertise"],
  ["stack", "Stack"],
  ["contact", "Contact"],
]);

const NETWORK_LABELS = new Map([
  ["linkedin", "LinkedIn"],
  ["github", "GitHub"],
  ["x", "X"],
]);

// Address -> name of the projects the database knows, hidden ones included.
export type ProjectNames = ReadonlyMap<string, string>;

// The database's name first (a project may exist only there), then the code's,
// then the address itself.
const projectName = (slug: string | null | undefined, names?: ProjectNames) =>
  slug ? (names?.get(slug) ?? getProject(slug)?.name ?? slug) : null;

export function pageLabel(kind: PageKind, projectSlug: string | null, names?: ProjectNames): string {
  if (kind === "home") return "Accueil";
  if (kind === "project") return projectName(projectSlug, names) ?? "Projet";
  return "Autre page";
}

export function sectionLabel(section: string): string {
  return SECTION_LABELS.get(section) ?? section;
}

export function eventLabel(name: EventName, props: Record<string, string>, names?: ProjectNames): string {
  const withDetail = (label: string, detail: string | null | undefined) => (detail ? `${label} ${detail}` : label);
  switch (name) {
    case "cv_download":
      return withDetail("CV", props.lang?.toUpperCase());
    case "email_copy":
      return "E-mail copié";
    case "email_open":
      return "E-mail ouvert";
    case "social_click":
      return props.network ? (NETWORK_LABELS.get(props.network) ?? props.network) : "Réseau social";
    case "project_open":
      return withDetail("Projet", projectName(props.slug, names));
    case "project_link": {
      const label = withDetail("Lien", projectName(props.slug, names));
      return props.label ? `${label} : ${props.label}` : label;
    }
    case "lang_switch":
      return withDetail("Langue", props.to?.toUpperCase());
    case "section_view":
      return withDetail("Section", props.section ? sectionLabel(props.section) : null);
  }
}

export function deviceLabel(device: Device, os: string | null): string {
  if (os === "iOS") return device === "tablet" ? "iPad" : "iPhone";
  if (os === "macOS") return "Mac";
  if (os === "Android" && device === "tablet") return "Tablette Android";
  if (os) return os;
  return { desktop: "Ordinateur", mobile: "Mobile", tablet: "Tablette" }[device];
}

const regionNames = new Intl.DisplayNames(["fr"], { type: "region" });

export function countryName(code: string | null): string {
  if (!code) return "Inconnu";
  try {
    return regionNames.of(code) ?? code;
  } catch {
    // Not a country code: show it as it came.
    return code;
  }
}

const languageNames = new Intl.DisplayNames(["fr"], { type: "language" });

// "fr" -> "Français". Anything that is not a language code is shown as it came.
export function languageName(code: string): string {
  try {
    const name = languageNames.of(code);
    return name ? name[0].toUpperCase() + name.slice(1) : code;
  } catch {
    return code;
  }
}

const countFormat = new Intl.NumberFormat("fr-FR");

// "1 284"
export function formatCount(value: number): string {
  return countFormat.format(value);
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

// "45 s", "3 min", "2 min 10", "1 h 05".
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return seconds % 60 ? `${minutes} min ${twoDigits(seconds % 60)}` : `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${twoDigits(minutes % 60)}`;
}

const timeFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" });
const dayWithYearFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const clockFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// In UTC: "30 déc. 2026".
export function formatDay(date: Date): string {
  return dayWithYearFormat.format(date);
}

// In UTC: "09:10:05".
export function formatClock(date: Date): string {
  return clockFormat.format(date);
}

// In UTC: "14:02" for the same day as `now`, otherwise "29 déc. 09:05".
export function formatWhen(date: Date, now: Date): string {
  const time = timeFormat.format(date);
  if (date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) return time;
  const day = date.getUTCFullYear() === now.getUTCFullYear() ? dayFormat : dayWithYearFormat;
  return `${day.format(date)} ${time}`;
}
