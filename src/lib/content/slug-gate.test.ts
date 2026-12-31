import { expect, test, vi } from "vitest";
import { createSlugGate } from "./slug-gate";

const FALLBACK = ["boble", "kory"];
const never = () => new Promise<string[] | null>(() => {});

// A clock the test moves by hand.
function clock(start = 1_000_000) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

test("a known address never waits for the database", async () => {
  const load = vi.fn(never);
  const deferred: Promise<unknown>[] = [];
  const gate = createSlugGate({ load, fallback: FALLBACK });

  expect(await gate.has("boble", (work) => deferred.push(work))).toBe(true);

  // The list had never been loaded: a refresh was started, but not awaited.
  expect(load).toHaveBeenCalledTimes(1);
  expect(deferred).toHaveLength(1);
});

test("a just-published project is found by refreshing on a miss", async () => {
  const load = vi.fn(async () => ["boble", "kory", "nouveau"]);
  const gate = createSlugGate({ load, fallback: FALLBACK });

  expect(await gate.has("nouveau")).toBe(true);
  expect(load).toHaveBeenCalledTimes(1);
});

test("misses do not query more than once per interval", async () => {
  const time = clock();
  const load = vi.fn(async () => ["boble"]);
  const gate = createSlugGate({ load, fallback: FALLBACK, now: time.now });

  expect(await gate.has("zzz")).toBe(false);
  expect(await gate.has("yyy")).toBe(false);
  expect(load).toHaveBeenCalledTimes(1);

  time.advance(5_001);
  expect(await gate.has("xxx")).toBe(false);
  expect(load).toHaveBeenCalledTimes(2);
});

test("a stale list is refreshed in the background", async () => {
  const time = clock();
  let online = ["boble", "kory"];
  const load = vi.fn(async () => online);
  const deferred: Promise<unknown>[] = [];
  const defer = (work: Promise<unknown>) => void deferred.push(work);
  const gate = createSlugGate({ load, fallback: FALLBACK, now: time.now });

  expect(await gate.has("kory", defer)).toBe(true);
  await Promise.all(deferred);
  expect(load).toHaveBeenCalledTimes(1);

  // Fresh for a minute: no query at all.
  time.advance(59_000);
  expect(await gate.has("kory", defer)).toBe(true);
  expect(load).toHaveBeenCalledTimes(1);

  // Kory is hidden. The next visit still passes, and starts the refresh…
  online = ["boble"];
  time.advance(2_000);
  expect(await gate.has("kory", defer)).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
  await Promise.all(deferred);

  // …after which the address is gone.
  time.advance(6_000);
  expect(await gate.has("kory", defer)).toBe(false);
});

test("a failing database keeps the last list", async () => {
  const time = clock();
  const load = vi
    .fn<() => Promise<string[] | null>>()
    .mockResolvedValueOnce(["boble", "nouveau"])
    .mockRejectedValue(new Error("down"));
  const gate = createSlugGate({ load, fallback: FALLBACK, now: time.now });

  expect(await gate.has("nouveau")).toBe(true);
  time.advance(120_000);
  expect(await gate.has("inconnu")).toBe(false);
  expect(await gate.has("nouveau")).toBe(true);
});

test("a slow database is not waited for longer than the limit", async () => {
  const gate = createSlugGate({ load: never, fallback: FALLBACK, timeoutMs: 20 });
  const started = Date.now();

  expect(await gate.has("inconnu")).toBe(false);
  expect(Date.now() - started).toBeLessThan(1_000);
  expect(await gate.has("boble")).toBe(true);
});

test("simultaneous misses share one query", async () => {
  let release: (slugs: string[]) => void = () => {};
  const load = vi.fn(() => new Promise<string[]>((resolve) => (release = resolve)));
  const gate = createSlugGate({ load, fallback: FALLBACK });

  const both = Promise.all([gate.has("nouveau"), gate.has("autre")]);
  release(["nouveau"]);

  expect(await both).toEqual([true, false]);
  expect(load).toHaveBeenCalledTimes(1);
});

test("nothing imported keeps the code's addresses", async () => {
  const gate = createSlugGate({ load: async () => null, fallback: FALLBACK });
  expect(await gate.has("inconnu")).toBe(false);
  expect(await gate.has("kory")).toBe(true);
});
