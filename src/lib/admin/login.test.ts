import { expect, test } from "vitest";
import type { Db } from "@/db/client";
import { loginAttempts } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import { attemptLogin, checkPassword } from "./login";
import { sessionKey, verifySessionToken } from "./session";

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const now = new Date("2026-12-30T12:00:00Z");
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const tryLogin = (db: Db | null, password: string, minutes = 0, ip = "203.0.113.7") =>
  attemptLogin(db, { password, ip, now: at(minutes), env });

test("checkPassword", () => {
  expect(checkPassword("correct horse", "correct horse")).toBe(true);
  expect(checkPassword("correct horsf", "correct horse")).toBe(false);
  expect(checkPassword("", "correct horse")).toBe(false);
});

test("the right password returns a valid token", async () => {
  const result = await tryLogin(await createTestDb(), "correct horse");
  expect(result.ok && verifySessionToken(result.token, sessionKey(env), now)).toBe(true);
});

test("unconfigured without database or settings", async () => {
  expect(await tryLogin(null, "correct horse")).toEqual({ ok: false, reason: "unconfigured" });
  expect(await attemptLogin(await createTestDb(), { password: "x", ip: null, now, env: {} })).toEqual({
    ok: false,
    reason: "unconfigured",
  });
});

test("five failures block for 15 minutes, even the right password", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 5; i++) expect(await tryLogin(db, "wrong", i)).toEqual({ ok: false, reason: "invalid" });
  expect(await tryLogin(db, "correct horse", 5)).toEqual({ ok: false, reason: "blocked" });
  expect(await tryLogin(db, "correct horse", 18)).toEqual({ ok: false, reason: "blocked" });
  expect((await tryLogin(db, "correct horse", 20)).ok).toBe(true);
});

test("attempts while blocked do not extend the block, and other origins are unaffected", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 5; i++) await tryLogin(db, "wrong", 0);
  await tryLogin(db, "wrong", 10);
  expect((await tryLogin(db, "correct horse", 16)).ok).toBe(true);
  for (let i = 0; i < 5; i++) await tryLogin(db, "wrong", 30);
  expect((await tryLogin(db, "correct horse", 31, "198.51.100.9")).ok).toBe(true);
});

test("a success clears earlier failures", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 4; i++) await tryLogin(db, "wrong", 0);
  await tryLogin(db, "correct horse", 1);
  for (let i = 0; i < 4; i++) expect(await tryLogin(db, "wrong", 2)).toEqual({ ok: false, reason: "invalid" });
  expect(await db.select().from(loginAttempts)).toHaveLength(4);
});

test("the stored origin is not the ip", async () => {
  const db = await createTestDb();
  await tryLogin(db, "wrong");
  expect(JSON.stringify(await db.select().from(loginAttempts))).not.toContain("203.0.113.7");
});

// Requests that arrive together must not each see "fewer than five failures"
// before any of them is recorded.
test("a burst of wrong passwords gets five tries, however many arrive at once", async () => {
  const db = await createTestDb();
  const results = await Promise.all(Array.from({ length: 20 }, () => tryLogin(db, "wrong")));
  const reasons = results.map((result) => (result.ok ? "ok" : result.reason));
  expect(reasons.filter((reason) => reason === "invalid")).toHaveLength(5);
  expect(reasons.filter((reason) => reason === "blocked")).toHaveLength(15);
  expect(await db.select().from(loginAttempts)).toHaveLength(5);
  expect(await tryLogin(db, "correct horse", 1)).toEqual({ ok: false, reason: "blocked" });
});
