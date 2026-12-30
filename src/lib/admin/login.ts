import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { desc, eq, lt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { loginAttempts } from "@/db/schema";
import { type AdminEnv, createSessionToken, sessionKey } from "./session";

// Five wrong passwords within 15 minutes block that origin for 15 minutes.
export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_MS = 15 * 60 * 1000;

const KEEP_FAILURES_MS = 24 * 60 * 60 * 1000;

const digest = (value: string) => createHash("sha256").update(value).digest();

// Compares fixed-length digests, so the time taken says nothing about the password.
export function checkPassword(candidate: string, expected: string): boolean {
  return timingSafeEqual(digest(candidate), digest(expected));
}

// Where a login attempt comes from, as a keyed hash: the IP address itself is never stored.
export function originHash(secret: string, ip: string | null): string {
  return createHmac("sha256", secret).update(`login:${ip ?? "unknown"}`).digest("hex");
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function isBlocked(db: Tx, origin: string, now: Date): Promise<boolean> {
  const recent = await db
    .select({ at: loginAttempts.at })
    .from(loginAttempts)
    .where(eq(loginAttempts.originHash, origin))
    .orderBy(desc(loginAttempts.at))
    .limit(MAX_FAILURES);
  if (recent.length < MAX_FAILURES) return false;

  const newest = recent[0].at.getTime();
  const oldest = recent[recent.length - 1].at.getTime();
  return newest - oldest <= FAILURE_WINDOW_MS && now.getTime() - newest < FAILURE_WINDOW_MS;
}

export type LoginResult = { ok: true; token: string } | { ok: false; reason: "unconfigured" | "blocked" | "invalid" };

export async function attemptLogin(
  db: Db | null,
  input: { password: string; ip: string | null; now: Date; env: AdminEnv },
): Promise<LoginResult> {
  const { password, ip, now, env } = input;
  const key = sessionKey(env);
  if (!db || !key || !env.APP_SECRET || !env.ADMIN_PASSWORD) return { ok: false, reason: "unconfigured" };

  const expected = env.ADMIN_PASSWORD;
  const origin = originHash(env.APP_SECRET, ip);

  return db.transaction(async (tx): Promise<LoginResult> => {
    // One attempt at a time per origin: attempts sent together would otherwise
    // all count the failures before any of them is recorded, and all get a try.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`login:${origin}`}, 0))`);

    // While blocked, nothing is checked or recorded: hammering cannot extend the
    // block, and a lucky guess does not get through.
    if (await isBlocked(tx, origin, now)) return { ok: false, reason: "blocked" };

    if (!checkPassword(password, expected)) {
      await tx.insert(loginAttempts).values({ originHash: origin, at: now });
      await tx.delete(loginAttempts).where(lt(loginAttempts.at, new Date(now.getTime() - KEEP_FAILURES_MS)));
      return { ok: false, reason: "invalid" };
    }

    await tx.delete(loginAttempts).where(eq(loginAttempts.originHash, origin));
    return { ok: true, token: createSessionToken(key, now) };
  });
}
