import { afterEach, expect, test, vi } from "vitest";
import { createPool, POOL_LIMITS } from "./client";

afterEach(() => vi.restoreAllMocks());

// Nothing connects here: a pool opens its first connection on its first query.
const pool = () => createPool("postgres://user:secret@db.invalid:5432/portfolio");

// An idle connection that drops (the database restarts, a paused function
// wakes up) is reported as an "error" event. Without a listener, Node treats
// that event as an uncaught exception and stops the process.
test("a dropped idle connection is logged, not fatal", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = Object.assign(new Error("connect to db.invalid as user with secret failed"), { code: "ECONNRESET" });

  expect(() => pool().emit("error", failure)).not.toThrow();
  expect(logged).toHaveBeenCalledTimes(1);
  // The log says that it happened, not where the database is or how to sign in to it.
  expect(JSON.stringify(logged.mock.calls)).not.toMatch(/db\.invalid|secret/);
  expect(JSON.stringify(logged.mock.calls)).toContain("ECONNRESET");
});

test("the pool gives up on a database that does not answer, and stays small", () => {
  const { options } = pool();
  expect(options.connectionTimeoutMillis).toBe(POOL_LIMITS.connectionTimeoutMillis);
  expect(POOL_LIMITS.connectionTimeoutMillis).toBeGreaterThan(0);
  expect(POOL_LIMITS.connectionTimeoutMillis).toBeLessThanOrEqual(10_000);
  expect(options.max).toBe(POOL_LIMITS.max);
  expect(POOL_LIMITS.max).toBeLessThanOrEqual(5);
});
