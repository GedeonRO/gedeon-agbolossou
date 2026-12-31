// Reads a browser's user-agent by hand: enough for "phone or computer, which
// system, which browser", without a dependency.

export type Device = "mobile" | "tablet" | "desktop";

// Programs that run JavaScript but are not people. App names (LinkedIn,
// Instagram, Facebook...) are left out on purpose: their built-in browsers
// carry real visitors. "(?<!cu)" keeps Cubot phones from reading as "bot".
const BOT =
  /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|phantomjs|puppeteer|playwright|selenium|curl|wget|python|axios|node-fetch|go-http-client|okhttp/i;

export function isBot(userAgent: string | null): boolean {
  return !userAgent?.trim() || BOT.test(userAgent);
}

export function parseUserAgent(userAgent: string): { device: Device; os: string | null; browser: string | null } {
  const has = (pattern: RegExp) => pattern.test(userAgent);

  const os = has(/iPhone|iPad|iPod/)
    ? "iOS"
    : has(/Android/)
      ? "Android"
      : has(/Windows/)
        ? "Windows"
        : has(/Macintosh|Mac OS X/)
          ? "macOS"
          : has(/CrOS/)
            ? "ChromeOS"
            : has(/Linux/)
              ? "Linux"
              : null;

  // Android phones say "Mobile"; Android tablets do not.
  const device: Device =
    has(/iPad|Tablet/) || (has(/Android/) && !has(/Mobile/))
      ? "tablet"
      : has(/Mobi|iPhone|iPod|Android/)
        ? "mobile"
        : "desktop";

  // Order matters: Edge, Opera and Samsung Internet also say "Chrome", and Chrome also says "Safari".
  const browser = has(/Edg(e|A|iOS)?\//)
    ? "Edge"
    : has(/OPR\/|Opera/)
      ? "Opera"
      : has(/SamsungBrowser\//)
        ? "Samsung Internet"
        : has(/Firefox\/|FxiOS\//)
          ? "Firefox"
          : has(/Chrome\/|CriOS\//)
            ? "Chrome"
            : has(/Version\/.*Safari\//)
              ? "Safari"
              : null;

  return { device, os, browser };
}
