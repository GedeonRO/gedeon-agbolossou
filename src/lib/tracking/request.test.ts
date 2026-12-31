import { expect, test } from "vitest";
import { isSameOrigin, readGeo, readIp } from "./request";

const h = (init: Record<string, string>) => new Headers(init);

test("same origin", () => {
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://a.dev", "sec-fetch-site": "same-origin" }))).toBe(true);
  expect(isSameOrigin(h({ host: "a.dev" }))).toBe(true);
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://evil.dev" }))).toBe(false);
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://a.dev", "sec-fetch-site": "cross-site" }))).toBe(false);
  expect(isSameOrigin(h({ host: "internal", "x-forwarded-host": "a.dev", origin: "https://a.dev" }))).toBe(true);
});

test("geo comes from Vercel headers, decoded", () => {
  expect(
    readGeo(h({ "x-vercel-ip-country": "TG", "x-vercel-ip-country-region": "M", "x-vercel-ip-city": "Lom%C3%A9" })),
  ).toEqual({ country: "TG", region: "M", city: "Lomé" });
  expect(readGeo(h({ "x-vercel-ip-city": "S%C3%A3o%20Paulo" })).city).toBe("São Paulo");
  expect(readGeo(h({ "x-vercel-ip-city": "%E0%A4%A" })).city).toBe("%E0%A4%A");
  expect(readGeo(h({}))).toEqual({ country: null, region: null, city: null });
});

test("ip", () => {
  expect(readIp(h({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
  expect(readIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  expect(readIp(h({}))).toBeNull();
});
