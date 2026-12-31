import { expect, test } from "vitest";
import { createSessionToken, sessionKey, verifySessionToken } from "./session";

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const now = new Date("2026-12-30T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);

test("no key without both settings or with a short secret", () => {
  expect(sessionKey({})).toBeNull();
  expect(sessionKey({ APP_SECRET: env.APP_SECRET })).toBeNull();
  expect(sessionKey({ ...env, APP_SECRET: "short" })).toBeNull();
  expect(sessionKey(env)).toEqual(expect.any(String));
});

test("a token is valid for 30 days", () => {
  const key = sessionKey(env)!;
  const token = createSessionToken(key, now);
  expect(verifySessionToken(token, key, days(29))).toBe(true);
  expect(verifySessionToken(token, key, days(31))).toBe(false);
});

test("rejects missing, tampered or foreign tokens", () => {
  const key = sessionKey(env)!;
  const token = createSessionToken(key, now);
  const [expiry, signature] = token.split(".");
  expect(verifySessionToken(undefined, key, now)).toBe(false);
  expect(verifySessionToken("garbage", key, now)).toBe(false);
  expect(verifySessionToken(`${Number(expiry) + 999}.${signature}`, key, now)).toBe(false);
  expect(verifySessionToken(token, null, now)).toBe(false);
  expect(verifySessionToken(token, sessionKey({ ...env, ADMIN_PASSWORD: "changed" }), now)).toBe(false);
});
