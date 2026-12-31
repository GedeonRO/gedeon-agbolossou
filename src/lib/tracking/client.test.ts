import { expect, test } from "vitest";
import { createActiveTimer, eventFromDataset, readArrival } from "./client";
import { parseMessage, type TrackMessage } from "./protocol";

test("readArrival", () => {
  expect(
    readArrival(
      "https://gedeon.example/fr?ref=Acme&utm_source=newsletter&utm_medium=email",
      "https://www.linkedin.com/feed/",
    ),
  ).toEqual({
    referrer: "https://www.linkedin.com/feed/",
    ref: "acme",
    utm: { source: "newsletter", medium: "email", campaign: null },
  });
  expect(readArrival("https://gedeon.example/fr", "")).toEqual({
    referrer: null,
    ref: null,
    utm: { source: null, medium: null, campaign: null },
  });
  expect(readArrival("https://gedeon.example/fr?ref=a%20b!", "").ref).toBeNull();
});

test("the timer only counts while resumed", () => {
  let clock = 0;
  const timer = createActiveTimer(() => clock);
  timer.resume();
  clock = 5_000;
  timer.pause();
  clock = 60_000;
  timer.resume();
  timer.resume();
  clock = 62_000;
  expect(timer.elapsed()).toBe(7_000);
  timer.pause();
  clock = 90_000;
  expect(timer.elapsed()).toBe(7_000);
});

test("eventFromDataset", () => {
  expect(eventFromDataset({ track: "cv_download", trackLang: "fr", trackPlace: "about", other: "x" })).toEqual({
    name: "cv_download",
    props: { lang: "fr", place: "about" },
  });
  expect(eventFromDataset({ track: "email_copy" })).toEqual({ name: "email_copy", props: {} });
  expect(eventFromDataset({ track: "nope" })).toBeNull();
  expect(eventFromDataset({})).toBeNull();
});

test("what the client sends is what the server accepts", () => {
  const message: TrackMessage = {
    load: "11111111-1111-4111-8111-111111111111",
    page: { id: "22222222-2222-4222-8222-222222222222", path: "/fr" },
    arrival: readArrival("https://gedeon.example/fr?ref=acme", ""),
    durationMs: 0,
    events: [{ ...eventFromDataset({ track: "social_click", trackNetwork: "linkedin" })!, offsetMs: 10 }],
  };
  expect(parseMessage(JSON.stringify(message))).toEqual(message);
});
