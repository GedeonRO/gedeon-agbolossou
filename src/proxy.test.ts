import { NextRequest } from "next/server";
import {
  getRedirectUrl,
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { config, proxy } from "./proxy";

const run = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`https://gedeon.example${path}`, { headers }));

beforeEach(() => vi.stubEnv("ADMIN_PATH", "porte-test-123"));
afterEach(() => vi.unstubAllEnvs());

test("the secret path reaches the admin", () => {
  const response = run("/porte-test-123/visites?p=7d")!;
  expect(isRewrite(response)).toBe(true);
  expect(getRewrittenUrl(response)).toBe("https://gedeon.example/backoffice/visites?p=7d");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(getRewrittenUrl(run("/porte-test-123")!)).toBe("https://gedeon.example/backoffice");
});

test("the internal path answers like a missing page", () => {
  for (const path of ["/backoffice", "/backoffice/visites", "/backoffice/connexion"])
    expect(getRewrittenUrl(run(path)!)).toBe("https://gedeon.example/fr/not-found");
});

test("without a configured path the admin does not exist", () => {
  vi.stubEnv("ADMIN_PATH", "");
  expect(getRedirectUrl(run("/porte-test-123")!)).toBe("https://gedeon.example/fr/porte-test-123");
  expect(getRewrittenUrl(run("/backoffice")!)).toBe("https://gedeon.example/fr/not-found");
});

test("a personalized link survives the language redirect", () => {
  expect(getRedirectUrl(run("/?ref=acme", { "accept-language": "en-US,en;q=0.9" })!)).toBe(
    "https://gedeon.example/en?ref=acme",
  );
  expect(getRedirectUrl(run("/?ref=acme&utm_source=cv")!)).toBe("https://gedeon.example/fr?ref=acme&utm_source=cv");
});

test("existing behaviour is unchanged", () => {
  expect(getRewrittenUrl(run("/fr/work/inconnu")!)).toBe("https://gedeon.example/fr/not-found");
  expect(run("/fr/work/boble")).toBeUndefined();
});

test("the proxy sees admin paths and skips the journal", () => {
  expect(unstable_doesMiddlewareMatch({ config, url: "/porte-test-123/visites" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/backoffice" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/api/journal" })).toBe(false);
});
