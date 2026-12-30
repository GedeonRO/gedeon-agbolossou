// What the server reads from an incoming request's headers.

const MAX_PLACE = 100;

// The public host of the site, as the visitor typed it.
export function readHost(headers: Headers): string | null {
  return headers.get("x-forwarded-host") ?? headers.get("host");
}

// A browser on another site cannot hide where it posts from. A script can fake
// these headers, so this filters honest mistakes and drive-by pages, not attackers.
export function isSameOrigin(headers: Headers): boolean {
  const fetchSite = headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;

  const origin = headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === readHost(headers);
  } catch {
    return false;
  }
}

// Vercel URL-encodes place names ("Lom%C3%A9"). A badly encoded value is kept as is.
function place(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, MAX_PLACE);
  } catch {
    return value.slice(0, MAX_PLACE);
  }
}

// Filled in by Vercel in production; all null in local development.
export function readGeo(headers: Headers): { country: string | null; region: string | null; city: string | null } {
  return {
    country: place(headers.get("x-vercel-ip-country")),
    region: place(headers.get("x-vercel-ip-country-region")),
    city: place(headers.get("x-vercel-ip-city")),
  };
}

// Used only to compute the anonymous visitor fingerprint; never stored.
export function readIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
}
