// Turns what the browser knows about an arrival into one readable label.

export const LINK_SOURCE = "Lien personnalisé";
export const DIRECT_SOURCE = "Direct";

// Label, the domains it covers (subdomains included) and the utm_source values that mean it.
const KNOWN: { label: string; domains: string[]; aliases: string[] }[] = [
  { label: "LinkedIn", domains: ["linkedin.com", "lnkd.in"], aliases: ["linkedin"] },
  { label: "GitHub", domains: ["github.com"], aliases: ["github"] },
  { label: "X", domains: ["t.co", "x.com", "twitter.com"], aliases: ["x", "twitter"] },
  { label: "Facebook", domains: ["facebook.com", "fb.com"], aliases: ["facebook", "fb"] },
  { label: "Instagram", domains: ["instagram.com"], aliases: ["instagram", "ig"] },
  { label: "WhatsApp", domains: ["wa.me", "whatsapp.com"], aliases: ["whatsapp", "wa"] },
  { label: "Bing", domains: ["bing.com"], aliases: ["bing"] },
  { label: "DuckDuckGo", domains: ["duckduckgo.com"], aliases: ["duckduckgo", "ddg"] },
];

function labelForHost(host: string): string | null {
  // Google has one domain per country: google.fr, google.co.uk, mail.google.com...
  if (host.startsWith("google.") || host.includes(".google.")) return "Google";
  const match = KNOWN.find(({ domains }) => domains.some((domain) => host === domain || host.endsWith(`.${domain}`)));
  return match?.label ?? null;
}

function labelForUtm(value: string): string {
  const lower = value.toLowerCase();
  if (lower === "google") return "Google";
  const match = KNOWN.find(({ aliases }) => aliases.includes(lower));
  return match?.label ?? value[0].toUpperCase() + value.slice(1);
}

const bare = (host: string) => host.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");

// Host the visitor came from; null when unknown, unreadable or the site itself.
function referrerHostOf(referrer: string | null, siteHost: string): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    // Android apps send "android-app://com.linkedin.android": read the package
    // name backwards to get a domain the table above understands.
    const host = url.protocol === "android-app:" ? url.hostname.split(".").reverse().join(".") : bare(url.hostname);
    return host && host !== bare(siteHost) ? host : null;
  } catch {
    return null;
  }
}

export function classifySource(input: {
  ref: string | null;
  utmSource: string | null;
  referrer: string | null;
  siteHost: string;
}): { source: string; referrerHost: string | null } {
  const referrerHost = referrerHostOf(input.referrer, input.siteHost);
  const utm = input.utmSource?.trim();

  if (input.ref) return { source: LINK_SOURCE, referrerHost };
  if (utm) return { source: labelForUtm(utm), referrerHost };
  if (referrerHost) return { source: labelForHost(referrerHost) ?? referrerHost, referrerHost };
  return { source: DIRECT_SOURCE, referrerHost: null };
}
