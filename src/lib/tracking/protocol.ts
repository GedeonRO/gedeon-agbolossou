// The message the browser sends to /api/journal, and its validation. The
// browser module and the server both import this file, so they agree on one shape.

export const EVENT_NAMES = [
  "cv_download",
  "email_copy",
  "email_open",
  "social_click",
  "project_open",
  "project_link",
  "lang_switch",
  "section_view",
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

// Sections of the home page, named after their element ids.
export const SECTIONS = ["work", "about", "expertise", "stack", "contact"] as const;
export type SectionName = (typeof SECTIONS)[number];

// Code of a personalized link, as written in ?ref=...
export const REF_PATTERN = /^[a-z0-9-]{1,40}$/;

export const LIMITS = {
  bodyBytes: 4096,
  eventsPerMessage: 20,
  propsPerEvent: 6,
  text: 200,
  path: 300,
  referrer: 2000,
  // Three hours: longer than any real reading of one page.
  durationMs: 10_800_000,
} as const;

// How the visitor arrived. Sent once, with the first page view of a page load.
export type Arrival = {
  referrer: string | null;
  ref: string | null;
  utm: { source: string | null; medium: string | null; campaign: string | null };
};

export type TrackEvent = {
  name: EventName;
  props: Record<string, string>;
  // Milliseconds since the page view started.
  offsetMs: number;
};

export type TrackMessage = {
  // One id per page load, kept in memory by the browser.
  load: string;
  page: { id: string; path: string };
  arrival: Arrival | null;
  // Time the tab has been visible on this page view so far.
  durationMs: number;
  events: TrackEvent[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Trimmed text cut to `max`; null for anything empty or not a string.
function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function duration(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(LIMITS.durationMs, Math.max(0, Math.floor(value)));
}

export function normalizeRef(value: unknown): string | null {
  const ref = text(value, LIMITS.text)?.toLowerCase();
  return ref && REF_PATTERN.test(ref) ? ref : null;
}

function parseArrival(value: unknown): Arrival | null {
  if (!isRecord(value)) return null;
  const utm = isRecord(value.utm) ? value.utm : {};
  return {
    referrer: text(value.referrer, LIMITS.referrer),
    ref: normalizeRef(value.ref),
    utm: {
      source: text(utm.source, LIMITS.text),
      medium: text(utm.medium, LIMITS.text),
      campaign: text(utm.campaign, LIMITS.text),
    },
  };
}

function parseEvent(value: unknown): TrackEvent | null {
  if (!isRecord(value)) return null;
  const name = EVENT_NAMES.find((known) => known === value.name);
  if (!name) return null;

  const props: Record<string, string> = {};
  if (isRecord(value.props)) {
    for (const [key, raw] of Object.entries(value.props).slice(0, LIMITS.propsPerEvent)) {
      const cleaned = text(raw, LIMITS.text);
      if (cleaned && /^[a-z][a-zA-Z0-9]{0,30}$/.test(key)) props[key] = cleaned;
    }
  }
  if (name === "section_view" && !SECTIONS.some((section) => section === props.section)) return null;

  return { name, props, offsetMs: duration(value.offsetMs) };
}

// Null for anything that is not a usable message. Inside a usable one, bad
// parts are cleaned or dropped rather than rejecting the whole message.
export function parseMessage(body: string): TrackMessage | null {
  if (new TextEncoder().encode(body).length > LIMITS.bodyBytes) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !isRecord(raw.page)) return null;

  const { load, page } = raw;
  if (typeof load !== "string" || !UUID.test(load)) return null;
  if (typeof page.id !== "string" || !UUID.test(page.id)) return null;
  if (typeof page.path !== "string" || !page.path.startsWith("/") || page.path.length > LIMITS.path) return null;

  const events = (Array.isArray(raw.events) ? raw.events : [])
    .map(parseEvent)
    .filter((event) => event !== null)
    .slice(0, LIMITS.eventsPerMessage);

  return {
    load: load.toLowerCase(),
    page: { id: page.id.toLowerCase(), path: page.path },
    arrival: parseArrival(raw.arrival),
    durationMs: duration(raw.durationMs),
    events,
  };
}
