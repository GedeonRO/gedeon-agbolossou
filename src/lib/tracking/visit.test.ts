import { expect, test } from "vitest";
import { decideVisit, type VisitRef } from "./visit";

const now = new Date("2026-12-30T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const v = (id: string, minutes: number, ref: string | null = null): VisitRef => ({ id, ref, lastSeenAt: ago(minutes) });
const decide = (input: Partial<Parameters<typeof decideVisit>[0]>) =>
  decideVisit({ now, isArrival: false, arrivalRef: null, latest: null, loadVisit: null, ...input });

test("first message of a visitor creates a visit", () =>
  expect(decide({ isArrival: true })).toEqual({ kind: "create", inheritFrom: null }));

test("the same page load stays in its visit", () =>
  expect(decide({ loadVisit: v("A", 5), latest: v("B", 1) })).toEqual({ kind: "reuse", visitId: "A" }));

test("30 minutes exactly is still the same visit, 31 is not", () => {
  expect(decide({ loadVisit: v("A", 30) })).toEqual({ kind: "reuse", visitId: "A" });
  expect(decide({ loadVisit: v("A", 31, "acme") })).toEqual({ kind: "create", inheritFrom: "A" });
});

test("a new page load without a code joins the open visit", () =>
  expect(decide({ isArrival: true, latest: v("A", 10, "acme") })).toEqual({ kind: "reuse", visitId: "A" }));

test("a new page load with a different code opens a visit", () => {
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10) })).toEqual({
    kind: "create",
    inheritFrom: null,
  });
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10, "other") })).toEqual({
    kind: "create",
    inheritFrom: null,
  });
});

test("reloading the same personalized link stays in the visit", () =>
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10, "acme") })).toEqual({
    kind: "reuse",
    visitId: "A",
  }));

test("a stale latest visit is not reused", () =>
  expect(decide({ isArrival: true, latest: v("A", 45) })).toEqual({ kind: "create", inheritFrom: null }));

test("a lost first message still attaches to the open visit", () =>
  expect(decide({ latest: v("A", 2) })).toEqual({ kind: "reuse", visitId: "A" }));
