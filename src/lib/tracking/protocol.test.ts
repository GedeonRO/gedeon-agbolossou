import { expect, test } from "vitest";
import { parseMessage } from "./protocol";

const LOAD = "11111111-1111-4111-8111-111111111111";
const PAGE = "22222222-2222-4222-8222-222222222222";
const valid = { load: LOAD, page: { id: PAGE, path: "/fr" }, arrival: null, durationMs: 1200, events: [] };
const parse = (value: unknown) => parseMessage(JSON.stringify(value));

test("accepts a well-formed message", () => expect(parse(valid)).toEqual(valid));

test("rejects garbage", () => {
  expect(parseMessage("not json")).toBeNull();
  expect(parse([])).toBeNull();
  expect(parse({ ...valid, load: "nope" })).toBeNull();
  expect(parse({ ...valid, page: { id: PAGE, path: "fr" } })).toBeNull();
  expect(parse({ ...valid, page: { id: PAGE, path: "/" + "a".repeat(300) } })).toBeNull();
  expect(parseMessage(JSON.stringify(valid) + " ".repeat(4096))).toBeNull();
});

test("clamps the duration", () => {
  expect(parse({ ...valid, durationMs: 99_999_999 })?.durationMs).toBe(10_800_000);
  expect(parse({ ...valid, durationMs: -5 })?.durationMs).toBe(0);
  expect(parse({ ...valid, durationMs: 12.7 })?.durationMs).toBe(12);
});

test("drops unknown events and keeps the rest", () => {
  const events = [
    { name: "nope", props: {}, offsetMs: 1 },
    { name: "section_view", props: { section: "moon" }, offsetMs: 2 },
    { name: "cv_download", props: { lang: "fr", place: "about", n: 3 }, offsetMs: 3 },
  ];
  expect(parse({ ...valid, events })?.events).toEqual([
    { name: "cv_download", props: { lang: "fr", place: "about" }, offsetMs: 3 },
  ]);
});

test("keeps at most 20 events", () => {
  const events = Array.from({ length: 25 }, () => ({ name: "email_copy", props: {}, offsetMs: 0 }));
  expect(parse({ ...valid, events })?.events).toHaveLength(20);
});

test("truncates texts to 200 characters", () => {
  const events = [{ name: "project_link", props: { label: "y".repeat(500) }, offsetMs: 0 }];
  expect(parse({ ...valid, events })?.events[0].props.label).toHaveLength(200);
});

test("normalizes the arrival", () => {
  const arrival = { referrer: "", ref: "Acme", utm: { source: " news ", medium: "", campaign: null } };
  expect(parse({ ...valid, arrival })?.arrival).toEqual({
    referrer: null,
    ref: "acme",
    utm: { source: "news", medium: null, campaign: null },
  });
  expect(parse({ ...valid, arrival: { ...arrival, ref: "a b!" } })?.arrival?.ref).toBeNull();
});
