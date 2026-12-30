import type { Db } from "@/db/client";
import { MIN_SECRET_LENGTH, SESSION_COOKIE, sessionKey, verifySessionToken } from "@/lib/admin/session";
import { LIMITS, parseMessage } from "./protocol";
import { recordMessage, type RecordInput } from "./record";
import { isSameOrigin, readGeo, readHost, readIp } from "./request";
import { isBot, parseUserAgent } from "./user-agent";
import { utcDay, visitorHash } from "./visitor";

export type JournalEnv = {
  DATABASE_URL?: string;
  VERCEL_ENV?: string;
  APP_SECRET?: string;
  ADMIN_PASSWORD?: string;
};

// Visits are recorded in production and in local development (which points at
// its own database), never on Vercel preview deployments.
export function trackingEnabled(env: JournalEnv): boolean {
  return Boolean(env.DATABASE_URL) && (!env.VERCEL_ENV || env.VERCEL_ENV === "production");
}

function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return undefined;
}

// Decides whether a request to the journal is worth recording. Returns the
// work to run once the response is sent, or null when there is nothing to do.
// The returned work never rejects: a database failure must not reach the visitor.
export async function prepareJournal(
  request: Pick<Request, "headers" | "text">,
  deps: { db: Db | null; now: Date; env: JournalEnv },
): Promise<(() => Promise<void>) | null> {
  const { db, now, env } = deps;
  const { headers } = request;
  // The secret keys the visitor fingerprint: too short, it would not hide the IP address.
  if (!trackingEnabled(env) || !db || !env.APP_SECRET || env.APP_SECRET.length < MIN_SECRET_LENGTH) return null;
  if (!isSameOrigin(headers)) return null;

  const userAgent = headers.get("user-agent");
  if (!userAgent || isBot(userAgent)) return null;

  // The site owner is not a visitor: anything carrying a valid admin session is skipped.
  if (verifySessionToken(readCookie(headers.get("cookie"), SESSION_COOKIE), sessionKey(env), now)) return null;

  if (Number(headers.get("content-length") ?? 0) > LIMITS.bodyBytes) return null;
  const message = parseMessage(await request.text());
  if (!message) return null;

  const input: RecordInput = {
    now,
    message,
    // The only use of the IP address: it goes into a keyed hash and is dropped.
    visitorHash: visitorHash({
      secret: env.APP_SECRET,
      day: utcDay(now),
      ip: readIp(headers) ?? "unknown",
      userAgent,
    }),
    siteHost: readHost(headers) ?? "",
    geo: readGeo(headers),
    agent: parseUserAgent(userAgent),
    browserLang: headers.get("accept-language")?.split(",")[0]?.split(";")[0]?.trim().slice(0, 35) || null,
  };

  return async () => {
    try {
      await recordMessage(db, input);
    } catch (error) {
      console.error("journal", error);
    }
  };
}
