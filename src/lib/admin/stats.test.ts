import { expect, test } from "vitest";
import { createTestDb } from "@/db/testing";
import { periodRange } from "./period";
import { detailKey, getOverview } from "./stats";
import { seeded } from "./testing";

const now = new Date("2026-12-30T15:20:00Z");
const today = periodRange("today", now);

test("totals", async () => {
  const { totals } = await getOverview(await seeded(), today);
  expect(totals).toEqual({ visitors: 2, visits: 3, pageviews: 4, avgDurationMs: 73_333, cvDownloads: 1 });
});

test("hourly series is zero-filled up to now", async () => {
  const { series } = await getOverview(await seeded(), today);
  expect(series).toHaveLength(16);
  expect(series[0].start).toEqual(new Date("2026-12-30T00:00:00Z"));
  expect(series.map((point) => point.visits)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0]);
});

test("breakdowns", async () => {
  const overview = await getOverview(await seeded(), today);
  expect(overview.sources).toEqual([
    { label: "Direct", count: 1 },
    { label: "Lien personnalisé", count: 1 },
    { label: "LinkedIn", count: 1 },
  ]);
  expect(overview.projects).toEqual([{ slug: "boble", visits: 2 }]);
  expect(overview.sections).toEqual([
    { section: "work", rate: 1 },
    { section: "about", rate: 0.5 },
    { section: "expertise", rate: 0 },
    { section: "stack", rate: 0 },
    { section: "contact", rate: 0 },
  ]);
  expect(overview.clicks).toEqual([
    { name: "cv_download", detail: "fr", count: 1 },
    { name: "social_click", detail: "linkedin", count: 1 },
  ]);
  expect(overview.countries).toEqual([
    { country: "FR", count: 2, cities: [{ label: "Paris", count: 2 }] },
    { country: "TG", count: 1, cities: [{ label: "Lomé", count: 1 }] },
  ]);
  expect(overview.devices.types).toEqual([
    { label: "mobile", count: 2 },
    { label: "desktop", count: 1 },
  ]);
  expect(overview.devices.languages).toEqual([
    { label: "fr", count: 2 },
    { label: "en", count: 1 },
  ]);
});

test("seven days include yesterday, by day", async () => {
  const overview = await getOverview(await seeded(), periodRange("7d", now));
  expect(overview.totals.visits).toBe(4);
  expect(overview.series.map((point) => point.visits)).toEqual([0, 0, 0, 0, 0, 1, 3]);
});

test("all time starts at the first visit", async () => {
  const overview = await getOverview(await seeded(), periodRange("all", now));
  expect(overview.series.map((point) => point.visits)).toEqual([1, 3]);
});

test("an empty database gives zeros, not errors", async () => {
  const overview = await getOverview(await createTestDb(), today);
  expect(overview.totals).toEqual({ visitors: 0, visits: 0, pageviews: 0, avgDurationMs: 0, cvDownloads: 0 });
  expect(overview.sources).toEqual([]);
  expect(overview.sections.every((item) => item.rate === 0)).toBe(true);
  expect((await getOverview(await createTestDb(), periodRange("all", now))).series).toEqual([]);
});

test("detailKey", () => {
  expect(detailKey("cv_download")).toBe("lang");
  expect(detailKey("social_click")).toBe("network");
  expect(detailKey("lang_switch")).toBe("to");
  expect(detailKey("project_open")).toBe("slug");
  expect(detailKey("project_link")).toBe("slug");
  expect(detailKey("email_copy")).toBeNull();
});
