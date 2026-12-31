import { createHmac, timingSafeEqual } from "node:crypto";

// The admin session is a signed cookie: "<expiry in epoch seconds>.<signature>".
// Nothing is stored on the server.

export const SESSION_COOKIE = "ga_admin";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

export const MIN_SECRET_LENGTH = 32;

export type AdminEnv = { APP_SECRET?: string; ADMIN_PASSWORD?: string };

// Signing key, derived from the secret and the password: changing the password
// signs every open session out. Null while the admin is not fully configured.
export function sessionKey(env: AdminEnv): string | null {
  const { APP_SECRET, ADMIN_PASSWORD } = env;
  if (!APP_SECRET || APP_SECRET.length < MIN_SECRET_LENGTH || !ADMIN_PASSWORD) return null;
  return createHmac("sha256", APP_SECRET).update(`session:${ADMIN_PASSWORD}`).digest("hex");
}

const sign = (key: string, expiry: string) => createHmac("sha256", key).update(expiry).digest("hex");

export function createSessionToken(key: string, now: Date): string {
  const expiry = String(Math.floor(now.getTime() / 1000) + SESSION_MAX_AGE_S);
  return `${expiry}.${sign(key, expiry)}`;
}

export function verifySessionToken(token: string | undefined, key: string | null, now: Date): boolean {
  if (!token || !key) return false;
  const [expiry, signature, ...rest] = token.split(".");
  if (rest.length > 0 || !signature || !/^\d+$/.test(expiry)) return false;

  const expected = Buffer.from(sign(key, expiry));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;

  return Number(expiry) > Math.floor(now.getTime() / 1000);
}
