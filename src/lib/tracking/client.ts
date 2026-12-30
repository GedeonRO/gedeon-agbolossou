// The browser side of visit tracking. It keeps everything in memory: no
// cookie, no localStorage, no sessionStorage. Nothing here may throw or block
// the page, so every entry point is wrapped in a try.

import { locales } from "@/lib/i18n";
import {
  type Arrival,
  EVENT_NAMES,
  type EventName,
  LIMITS,
  normalizeRef,
  SECTIONS,
  type TrackEvent,
  type TrackMessage,
} from "./protocol";

// How the visitor arrived, read from the address the page was loaded with.
export function readArrival(href: string, referrer: string): Arrival {
  let params = new URLSearchParams();
  try {
    params = new URL(href).searchParams;
  } catch {
    // An unreadable address simply carries no parameters.
  }
  const param = (name: string) => params.get(name)?.trim() || null;
  return {
    referrer: referrer || null,
    ref: normalizeRef(params.get("ref")),
    utm: { source: param("utm_source"), medium: param("utm_medium"), campaign: param("utm_campaign") },
  };
}

// Counts time only between resume() and pause(): the time the tab is visible.
export function createActiveTimer(now: () => number) {
  let total = 0;
  let since: number | null = null;
  return {
    resume() {
      since ??= now();
    },
    pause() {
      if (since === null) return;
      total += now() - since;
      since = null;
    },
    elapsed() {
      return total + (since === null ? 0 : now() - since);
    },
  };
}

// Reads data-track="name" and its data-track-* details from an element.
export function eventFromDataset(
  dataset: Record<string, string | undefined>,
): { name: EventName; props: Record<string, string> } | null {
  const name = EVENT_NAMES.find((known) => known === dataset.track);
  if (!name) return null;

  const props: Record<string, string> = {};
  for (const [key, value] of Object.entries(dataset)) {
    // "trackLang" -> "lang"
    if (value && key.length > 5 && key.startsWith("track")) props[key[5].toLowerCase() + key.slice(6)] = value;
  }
  return { name, props };
}

export type Tracker = { pageview(path: string): void; stop(): void };

const IDLE: Tracker = { pageview() {}, stop() {} };
const HOME = new RegExp(`^/(${locales.join("|")})/?$`);
// Sections scrolled past in quick succession go out in one message.
const SECTION_BATCH_MS = 2000;

type OpenPage = {
  id: string;
  path: string;
  startedAt: number;
  timer: ReturnType<typeof createActiveTimer>;
  seen: Set<string>;
};

// crypto.randomUUID only exists on secure origins; this also works over plain http.
function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function createTracker(endpoint: string, href: string): Tracker {
  // One id for the life of this page load, so the server can tie in-site navigations together.
  const load = uuid();
  // Sent once, with the first page view.
  let arrival: Arrival | null = readArrival(href, document.referrer);
  let page: OpenPage | null = null;
  const pending: TrackEvent[] = [];
  let batch: ReturnType<typeof setTimeout> | undefined;
  let observer: IntersectionObserver | undefined;
  let lastSent = "";

  const flush = () => {
    if (!page) return;
    clearTimeout(batch);
    batch = undefined;

    const durationMs = Math.round(page.timer.elapsed());
    const events = pending.splice(0, LIMITS.eventsPerMessage);
    // Leaving the tab fires several signals in a row: do not repeat an identical message.
    const signature = `${page.id}:${durationMs}`;
    if (events.length === 0 && arrival === null && signature === lastSent) return;
    lastSent = signature;

    const message: TrackMessage = { load, page: { id: page.id, path: page.path }, arrival, durationMs, events };
    arrival = null;
    const body = JSON.stringify(message);
    try {
      if (navigator.sendBeacon?.(endpoint, body)) return;
    } catch {
      // Fall through to fetch.
    }
    fetch(endpoint, { method: "POST", body, keepalive: true }).catch(() => {});
  };

  const guarded =
    <Args extends unknown[]>(work: (...args: Args) => void) =>
    (...args: Args) => {
      try {
        work(...args);
      } catch {
        // Tracking must never break the page.
      }
    };

  const watchSections = () => {
    observer?.disconnect();
    observer = undefined;
    const current = page;
    if (!current || !HOME.test(current.path) || typeof IntersectionObserver === "undefined") return;

    // A section counts as seen once its top is a quarter of the way up the screen.
    observer = new IntersectionObserver(
      guarded((entries: IntersectionObserverEntry[]) => {
        for (const entry of entries) {
          const section = entry.target.id;
          if (!entry.isIntersecting || page !== current || current.seen.has(section)) continue;
          current.seen.add(section);
          pending.push({ name: "section_view", props: { section }, offsetMs: Date.now() - current.startedAt });
          batch ??= setTimeout(guarded(flush), SECTION_BATCH_MS);
        }
      }),
      { rootMargin: "0px 0px -25% 0px" },
    );
    for (const id of SECTIONS) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
  };

  const onClick = guarded((event: Event) => {
    if (!page) return;
    // auxclick also fires for the right button; only the middle one opens a link.
    if (event.type === "auxclick" && (event as MouseEvent).button !== 1) return;
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-track]") : null;
    const found = element && eventFromDataset(element.dataset);
    if (!found) return;
    pending.push({ ...found, offsetMs: Date.now() - page.startedAt });
    // Sent at once: the click may be about to leave the page.
    flush();
  });

  const onVisibility = guarded(() => {
    if (!page) return;
    if (document.visibilityState === "hidden") {
      page.timer.pause();
      flush();
    } else {
      page.timer.resume();
    }
  });

  const onPageHide = guarded(() => {
    page?.timer.pause();
    flush();
  });

  // A page restored from the back/forward cache is visible again without a new load.
  const onPageShow = guarded(() => {
    if (document.visibilityState === "visible") page?.timer.resume();
  });

  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);

  return {
    pageview: guarded((path: string) => {
      if (page?.path === path) return;
      if (page) {
        // Close the page being left with its final duration.
        page.timer.pause();
        flush();
      }
      page = {
        id: uuid(),
        path,
        startedAt: Date.now(),
        timer: createActiveTimer(() => performance.now()),
        seen: new Set(),
      };
      if (document.visibilityState === "visible") page.timer.resume();
      flush();
      watchSections();
    }),
    stop: guarded(() => {
      clearTimeout(batch);
      observer?.disconnect();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    }),
  };
}

export function startTracker(options: {
  endpoint: string;
  // In production, automated browsers (tests, audits, some robots) are not tracked.
  respectAutomation: boolean;
  // The address the page was loaded with; defaults to the current one.
  href?: string;
}): Tracker {
  try {
    if (options.respectAutomation && navigator.webdriver) return IDLE;
    return createTracker(options.endpoint, options.href ?? location.href);
  } catch {
    return IDLE;
  }
}
