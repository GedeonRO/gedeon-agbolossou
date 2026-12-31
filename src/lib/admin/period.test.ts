import { expect, test } from "vitest";
import { parsePeriod, type Period, periodRange } from "./period";

const now = new Date("2026-12-30T15:20:00Z");

test.each([
  ["today", "2026-12-30T00:00:00.000Z", "hour"],
  ["7d", "2026-12-24T00:00:00.000Z", "day"],
  ["30d", "2026-12-01T00:00:00.000Z", "day"],
])("%s starts at %s", (period, from, bucket) =>
  expect(periodRange(period as Period, now)).toEqual({ from: new Date(from), to: now, bucket }),
);

test("all has no start", () => expect(periodRange("all", now)).toEqual({ from: null, to: now, bucket: "day" }));

test("parsePeriod", () => {
  expect(parsePeriod("30d")).toBe("30d");
  for (const value of [undefined, "nope", ["today", "all"]]) expect(parsePeriod(value)).toBe("7d");
});
