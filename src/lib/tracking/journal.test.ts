import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "@/db/client";
import { events, pageviews, visits } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import { createSessionToken, SESSION_COOKIE, sessionKey } from "@/lib/admin/session";
import { prepareJournal, trackingEnabled } from "./journal";

const env = {
  DATABASE_URL: "postgres://test",
  APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
  ADMIN_PASSWORD: "correct horse",
};
const now = new Date("2026-12-30T12:00:00Z");
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const message = {
  load: "00000000-0000-4000-8000-000000000001",
  page: { id: "00000000-0000-4000-8000-000000000010", path: "/fr" },
  arrival: {
    referrer: "https://www.linkedin.com/feed/",
    ref: null,
    utm: { source: null, medium: null, campaign: null },
  },
  durationMs: 0,
  events: [],
};

// Not a real Request: that one silently drops headers such as host, origin and cookie.
function request(overrides: { headers?: Record<string, string>; body?: string } = {}) {
  const headers = new Headers({
    host: "gedeon.example",
    origin: "https://gedeon.example",
    "user-agent": IPHONE,
    "x-real-ip": "203.0.113.7",
    "accept-language": "fr-FR,fr;q=0.9",
    "x-vercel-ip-country": "TG",
    "x-vercel-ip-city": "Lom%C3%A9",
    ...overrides.headers,
  });
  const body = overrides.body ?? JSON.stringify(message);
  return { headers, text: async () => body };
}

afterEach(() => vi.restoreAllMocks());

test("trackingEnabled", () => {
  expect(trackingEnabled(env)).toBe(true);
  expect(trackingEnabled({ ...env, VERCEL_ENV: "production" })).toBe(true);
  expect(trackingEnabled({ ...env, VERCEL_ENV: "preview" })).toBe(false);
  expect(trackingEnabled({ ...env, DATABASE_URL: undefined })).toBe(false);
});

test("a valid message is recorded with what the request tells", async () => {
  const db = await createTestDb();
  const work = await prepareJournal(request(), { db, now, env });
  await work!();
  const [visit] = await db.select().from(visits);
  expect(visit).toMatchObject({
    country: "TG",
    city: "Lomé",
    device: "mobile",
    os: "iOS",
    browser: "Safari",
    browserLang: "fr-FR",
    source: "LinkedIn",
  });
  expect(visit.visitorHash).toMatch(/^[0-9a-f]{64}$/);
});

test("the ip address is stored nowhere", async () => {
  const db = await createTestDb();
  await (await prepareJournal(request(), { db, now, env }))!();
  const everything = JSON.stringify([
    await db.select().from(visits),
    await db.select().from(pageviews),
    await db.select().from(events),
  ]);
  expect(everything).toContain("Lomé");
  expect(everything).not.toContain("203.0.113.7");
});

test.each([
  ["a robot", { headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" } }],
  ["no user-agent", { headers: { "user-agent": "" } }],
  ["another site", { headers: { origin: "https://evil.example" } }],
  ["an oversized body", { body: "x".repeat(5000) }],
  ["garbage", { body: "{" }],
])("%s is ignored", async (_label, overrides) => {
  const db = await createTestDb();
  expect(await prepareJournal(request(overrides), { db, now, env })).toBeNull();
});

test("the admin's own visits are ignored", async () => {
  const db = await createTestDb();
  const cookie = `other=1; ${SESSION_COOKIE}=${createSessionToken(sessionKey(env)!, now)}`;
  expect(await prepareJournal(request({ headers: { cookie } }), { db, now, env })).toBeNull();
  const forged = `${SESSION_COOKIE}=9999999999.deadbeef`;
  expect(await prepareJournal(request({ headers: { cookie: forged } }), { db, now, env })).not.toBeNull();
});

test("nothing is recorded outside production or without settings", async () => {
  const db = await createTestDb();
  expect(await prepareJournal(request(), { db, now, env: { ...env, VERCEL_ENV: "preview" } })).toBeNull();
  expect(await prepareJournal(request(), { db, now, env: { ...env, APP_SECRET: undefined } })).toBeNull();
  expect(await prepareJournal(request(), { db: null, now, env })).toBeNull();
});

test("a failing database never surfaces", async () => {
  const broken = { transaction: () => Promise.reject(new Error("down")) } as unknown as Db;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const work = await prepareJournal(request(), { db: broken, now, env });
  await expect(work!()).resolves.toBeUndefined();
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).not.toContain("203.0.113.7");
});

// The fingerprint is only as anonymous as its key is hard to guess: with a
// short secret, the stored value could be worked back to an IP address.
test("nothing is recorded with a secret too short to protect the fingerprint", async () => {
  const db = await createTestDb();
  expect(await prepareJournal(request(), { db, now, env: { ...env, APP_SECRET: "trop-court" } })).toBeNull();
  expect(await prepareJournal(request(), { db, now, env: { ...env, APP_SECRET: "x".repeat(31) } })).toBeNull();
  expect(await prepareJournal(request(), { db, now, env: { ...env, APP_SECRET: "x".repeat(32) } })).not.toBeNull();
});
