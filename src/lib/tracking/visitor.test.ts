import { expect, test } from "vitest";
import { utcDay, visitorHash } from "./visitor";

const base = {
  secret: "test-secret-0123456789abcdef0123456789abcdef",
  day: "2026-12-30",
  ip: "203.0.113.7",
  userAgent: "UA",
};

test("is a stable 64-char hex that hides its inputs", () => {
  const hash = visitorHash(base);
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(visitorHash(base)).toBe(hash);
  expect(hash).not.toContain("203");
});

test("changes with the day, the ip, the browser and the secret", () => {
  const hash = visitorHash(base);
  for (const change of [{ day: "2026-12-31" }, { ip: "203.0.113.8" }, { userAgent: "UB" }, { secret: "x".repeat(40) }])
    expect(visitorHash({ ...base, ...change })).not.toBe(hash);
});

test("utcDay", () => expect(utcDay(new Date("2026-12-30T23:59:59Z"))).toBe("2026-12-30"));
