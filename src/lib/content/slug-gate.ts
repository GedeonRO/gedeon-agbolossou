// The addresses of the projects online, kept in memory for the proxy, which
// decides on every request for a project page whether that page exists. It
// cannot use the site's cached content (a proxy has no cache scope), and it
// must not make a visitor wait for the database.

export type SlugGate = {
  // `defer` receives work that goes on after the answer (the proxy hands it to
  // waitUntil).
  has(slug: string, defer?: (work: Promise<unknown>) => void): Promise<boolean>;
};

type Options = {
  // The addresses online, or null when the database holds no project yet.
  load: () => Promise<string[] | null>;
  // The addresses written in the code: the list to start from and to fall back on.
  fallback: readonly string[];
  now?: () => number;
  // How long a list is used before it is refreshed in the background.
  ttlMs?: number;
  // Least time between two refreshes caused by unknown addresses.
  missMs?: number;
  // Longest wait for the database when an address is unknown.
  timeoutMs?: number;
  // What a project's address looks like; anything else is missing outright.
  pattern?: RegExp;
};

export function createSlugGate({ load, fallback, now = Date.now, ttlMs = 60_000, missMs = 5_000, timeoutMs = 1_500, pattern }: Options): SlugGate {
  let known = new Set(fallback);
  let attemptedAt = Number.NEGATIVE_INFINITY;
  let pending: Promise<void> | null = null;
  // Whether the list ever came from the database on this server (or the
  // database said it holds nothing). Until then the gate knows the code's
  // projects only, and cannot call another address missing.
  let answered = false;

  // One refresh at a time, shared by everyone who asks meanwhile. It never
  // rejects: a database that fails leaves the current list in place.
  const refresh = (): Promise<void> => {
    if (pending) return pending;
    attemptedAt = now();
    pending = (async () => {
      try {
        known = new Set((await load()) ?? fallback);
        answered = true;
      } catch {
        // Keep what we have.
      } finally {
        pending = null;
      }
    })();
    return pending;
  };

  const atMost = (work: Promise<void>, ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      void work.then(() => {
        clearTimeout(timer);
        resolve();
      });
    });

  return {
    async has(slug, defer) {
      if (known.has(slug)) {
        // A page that exists is served at once; an old list is renewed behind it.
        if (now() - attemptedAt > ttlMs) {
          const work = refresh();
          defer?.(work);
        }
        return true;
      }
      if (pattern && !pattern.test(slug)) return false;
      // Unknown: it may have been published a moment ago, so ask, but not on
      // every request (anyone can request addresses that do not exist).
      if (now() - attemptedAt > missMs || pending) await atMost(refresh(), timeoutMs);
      // A database slow to wake, or down, on a server that just started: the
      // page is served and answers "missing" itself if it is.
      return known.has(slug) || !answered;
    },
  };
}
